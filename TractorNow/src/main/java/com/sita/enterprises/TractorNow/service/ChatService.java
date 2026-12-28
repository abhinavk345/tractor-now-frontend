
package com.sita.enterprises.TractorNow.service;

import org.springframework.web.multipart.MultipartFile;

import java.util.List;

public interface ChatService {

    Object createConversation(Long farmerId, Long ownerId);

    Object getConversations(Long userId);

    Object getMessages(Long conversationId, Long userId);

    Object sendMessage(
            Long conversationId,
            Long senderId,
            String message
    );

    Object sendAttachment(
            Long conversationId,
            Long senderId,
            String message,
            MultipartFile file
    );


    Object deleteMessages(
            Long conversationId,
            Long userId,
            List<Long> messageIds,
            boolean deleteForEveryone
    );

    Object markMessageRead(Long messageId, Long userId);
    public Object getMessages(Long conversationId);
}
