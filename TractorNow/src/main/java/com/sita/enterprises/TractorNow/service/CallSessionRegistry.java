package com.sita.enterprises.TractorNow.service;

import org.springframework.context.event.EventListener;
import org.springframework.messaging.simp.stomp.StompHeaderAccessor;
import org.springframework.stereotype.Service;
import org.springframework.web.socket.messaging.SessionDisconnectEvent;

import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

@Service
public class CallSessionRegistry {

    private record ActiveCall(
            String callId,
            Long conversationId
    ) {}

    private final Map<Long, ActiveCall> activeCalls =
            new ConcurrentHashMap<>();

    /**
     * Atomically reserve both users for a new call.
     */
    public synchronized boolean tryReserve(
            Long callerId,
            Long receiverId,
            String callId,
            Long conversationId
    ) {
        ActiveCall callerCall = activeCalls.get(callerId);
        ActiveCall receiverCall = activeCalls.get(receiverId);

        if (callerCall != null || receiverCall != null) {
            // Allow an idempotent retry of the same invitation.
            return isSame(callerCall, callId, conversationId)
                    && isSame(receiverCall, callId, conversationId);
        }

        ActiveCall call = new ActiveCall(callId, conversationId);

        activeCalls.put(callerId, call);
        activeCalls.put(receiverId, call);

        return true;
    }

    public synchronized boolean matches(
            Long userId,
            String callId,
            Long conversationId
    ) {
        return isSame(
                activeCalls.get(userId),
                callId,
                conversationId
        );
    }

    public synchronized void release(
            Long userId,
            String callId,
            Long conversationId
    ) {
        ActiveCall active = activeCalls.get(userId);

        if (!isSame(active, callId, conversationId)) {
            return;
        }

        activeCalls.entrySet().removeIf(
                entry -> isSame(
                        entry.getValue(),
                        callId,
                        conversationId
                )
        );
    }

    public synchronized void releaseForUser(Long userId) {
        ActiveCall active = activeCalls.remove(userId);

        if (active == null) {
            return;
        }

        activeCalls.entrySet().removeIf(
                entry -> entry.getValue().equals(active)
        );
    }

    private boolean isSame(
            ActiveCall active,
            String callId,
            Long conversationId
    ) {
        return active != null
                && active.callId().equals(callId)
                && active.conversationId().equals(conversationId);
    }

    /**
     * Release reservations when a user's WebSocket session disconnects.
     */
    @EventListener
    public void onSessionDisconnect(SessionDisconnectEvent event) {
        if (event.getUser() == null) {
            return;
        }

        try {
            Long userId = Long.valueOf(event.getUser().getName());
            releaseForUser(userId);
        } catch (NumberFormatException ignored) {
            // Ignore invalid principals.
        }
    }
}