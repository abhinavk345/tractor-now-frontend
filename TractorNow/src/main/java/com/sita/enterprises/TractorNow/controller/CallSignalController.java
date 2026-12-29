package com.sita.enterprises.TractorNow.controller;

import com.sita.enterprises.TractorNow.dto.calling.CallSignalRequest;
import com.sita.enterprises.TractorNow.entity.Conversation;
import com.sita.enterprises.TractorNow.repository.ConversationRepository;
import com.sita.enterprises.TractorNow.repository.ConversationUserStateRepository;
import com.sita.enterprises.TractorNow.service.CallSessionRegistry;

import lombok.RequiredArgsConstructor;

import org.springframework.messaging.handler.annotation.MessageMapping;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Controller;

import java.security.Principal;
import java.util.Locale;
import java.util.Map;
import java.util.Set;

@Controller
@RequiredArgsConstructor
public class CallSignalController {

    private final SimpMessagingTemplate messagingTemplate;
    private final ConversationRepository conversationRepository;
    private final ConversationUserStateRepository conversationUserStateRepository;
    private final CallSessionRegistry callSessionRegistry;

    private static final Set<String> ALLOWED_TYPES = Set.of(
            "INVITE",
            "ACCEPT",
            "REJECT",
            "BUSY",
            "OFFER",
            "ANSWER",
            "ICE_CANDIDATE",
            "HANGUP"
    );

    @MessageMapping("/calls.signal")
    public void handleCallSignal(
            CallSignalRequest request,
            Principal principal
    ) {
        if (principal == null) {
            throw new AccessDeniedException(
                    "Unauthenticated WebSocket user"
            );
        }

        if (request == null
                || request.getConversationId() == null
                || request.getCallId() == null
                || request.getCallId().isBlank()
                || request.getType() == null) {
            throw new IllegalArgumentException(
                    "Invalid call signaling request"
            );
        }

        Long senderId;

        try {
            senderId = Long.valueOf(principal.getName());
        } catch (NumberFormatException ex) {
            throw new AccessDeniedException(
                    "Invalid authenticated user"
            );
        }

        String type = request.getType()
                .trim()
                .toUpperCase(Locale.ROOT);

        if (!ALLOWED_TYPES.contains(type)) {
            throw new IllegalArgumentException(
                    "Unsupported call signaling type"
            );
        }

        Long conversationId = request.getConversationId();
        String callId = request.getCallId();

        Conversation conversation = conversationRepository
                .findById(conversationId)
                .orElseThrow(() -> new IllegalArgumentException(
                        "Conversation not found"
                ));

        Long farmerId = conversation.getFarmer().getId();
        Long ownerId = conversation.getOwner().getId();

        if (!senderId.equals(farmerId)
                && !senderId.equals(ownerId)) {
            throw new AccessDeniedException(
                    "You are not a participant of this conversation"
            );
        }

        if (conversationUserStateRepository
                .existsByConversationIdAndBlockedTrue(conversationId)) {
            throw new AccessDeniedException(
                    "Calls are unavailable because a participant has blocked the other"
            );
        }

        Long receiverId = senderId.equals(farmerId)
                ? ownerId
                : farmerId;

        /*
         * INVITE:
         * Reserve both participants atomically before forwarding.
         */
        if ("INVITE".equals(type)) {

            boolean reserved = callSessionRegistry.tryReserve(
                    senderId,
                    receiverId,
                    callId,
                    conversationId
            );

            if (!reserved) {
                sendEvent(
                        senderId,
                        conversationId,
                        callId,
                        "BUSY",
                        receiverId,
                        Map.of(
                                "reason",
                                "RECEIVER_ALREADY_IN_ANOTHER_CALL"
                        )
                );

                return;
            }

            sendEvent(
                    receiverId,
                    conversationId,
                    callId,
                    type,
                    senderId,
                    request.getPayload()
            );

            return;
        }

        /*
         * All subsequent signals must belong to the active call.
         * This prevents unrelated or stale signals from being relayed.
         */
        if (!callSessionRegistry.matches(
                senderId,
                callId,
                conversationId
        )) {
            System.out.println(
                    "[CALL] Ignoring stale signal: type=" + type
                            + ", sender=" + senderId
                            + ", callId=" + callId
            );
            return;
        }

        sendEvent(
                receiverId,
                conversationId,
                callId,
                type,
                senderId,
                request.getPayload()
        );

        /*
         * Release both participants after terminal signals.
         */
        if ("REJECT".equals(type)
                || "BUSY".equals(type)
                || "HANGUP".equals(type)) {

            callSessionRegistry.release(
                    senderId,
                    callId,
                    conversationId
            );
        }
    }

    private void sendEvent(
            Long receiverId,
            Long conversationId,
            String callId,
            String type,
            Long senderId,
            Map<String, Object> payload
    ) {
        Map<String, Object> event = Map.of(
                "conversationId", conversationId,
                "callId", callId,
                "type", type,
                "senderId", senderId,
                "receiverId", receiverId,
                "payload", payload == null ? Map.of() : payload
        );

        System.out.println(
                "[CALL SIGNAL] type=" + type
                        + " sender=" + senderId
                        + " receiver=" + receiverId
                        + " callId=" + callId
                        + " conversationId=" + conversationId
        );

        messagingTemplate.convertAndSendToUser(
                receiverId.toString(),
                "/queue/calls",
                event
        );
    }
}