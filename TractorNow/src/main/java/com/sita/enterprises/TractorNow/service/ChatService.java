
package com.sita.enterprises.TractorNow.service;

public interface ChatService {

    Object createConversation(Long farmerId, Long ownerId);

    Object getConversations(Long userId);

    Object getMessages(Long conversationId, Long userId);

    Object sendMessage(
            Long conversationId,
            Long senderId,
            String message
    );

    Object markMessageRead(Long messageId, Long userId);
    public Object getMessages(Long conversationId);
}
