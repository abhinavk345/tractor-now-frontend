package com.sita.enterprises.TractorNow.controller;

import com.sita.enterprises.TractorNow.dto.calling.CallSignalRequest;
import com.sita.enterprises.TractorNow.entity.Conversation;
import com.sita.enterprises.TractorNow.repository.ConversationRepository;

import lombok.RequiredArgsConstructor;

import org.springframework.messaging.handler.annotation.MessageMapping;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.stereotype.Controller;

import java.security.Principal;
import java.util.Map;
import java.util.Set;
import com.sita.enterprises.TractorNow.repository.ConversationUserStateRepository;

@Controller
@RequiredArgsConstructor
public class CallSignalController {

    private final SimpMessagingTemplate messagingTemplate;
    private final ConversationRepository conversationRepository;
    private final ConversationUserStateRepository conversationUserStateRepository;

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
            throw new IllegalArgumentException(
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

        String type = request.getType().trim().toUpperCase();

        if (!ALLOWED_TYPES.contains(type)) {
            throw new IllegalArgumentException(
                    "Unsupported call signaling type"
            );
        }

        Long senderId;

        try {
            senderId = Long.valueOf(principal.getName());
        } catch (NumberFormatException exception) {
            throw new IllegalArgumentException(
                    "Invalid authenticated user"
            );
        }

        Conversation conversation = conversationRepository
                .findById(request.getConversationId())
                .orElseThrow(() -> new IllegalArgumentException(
                        "Conversation not found"
                ));

        Long farmerId = conversation.getFarmer().getId();
        Long ownerId = conversation.getOwner().getId();

        /*
         * Only a conversation participant can send call signals.
         */
        if (!senderId.equals(farmerId)
                && !senderId.equals(ownerId)) {

            throw new IllegalArgumentException(
                    "You are not a participant of this conversation"
            );
        }

        if (conversationUserStateRepository
                .existsByConversationIdAndBlockedTrue(
                        request.getConversationId()
                )) {
            throw new org.springframework.security.access.AccessDeniedException(
                    "Calls are unavailable because a participant has blocked the other"
            );
        }

        /*
         * Resolve the recipient from the conversation.
         * Never trust a receiver ID supplied by the browser.
         */
        Long receiverId = senderId.equals(farmerId)
                ? ownerId
                : farmerId;

        Map<String, Object> event = Map.of(
                "conversationId", request.getConversationId(),
                "callId", request.getCallId(),
                "type", type,
                "senderId", senderId,
                "receiverId", receiverId,
                "payload", request.getPayload() == null
                        ? Map.of()
                        : request.getPayload()
        );

        /*
         * Deliver the event only to the other participant.
         */
        System.out.println(
                "[CALL SIGNAL] type=" + type
                        + " | sender=" + senderId
                        + " | receiver=" + receiverId
                        + " | callId=" + request.getCallId()
                        + " | conversationId=" + request.getConversationId()
        );
        messagingTemplate.convertAndSendToUser(
                receiverId.toString(),
                "/queue/calls",
                event
        );
    }
}