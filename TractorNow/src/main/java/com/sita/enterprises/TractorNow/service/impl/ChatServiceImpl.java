
package com.sita.enterprises.TractorNow.service.impl;

import com.sita.enterprises.TractorNow.entity.Conversation;
import com.sita.enterprises.TractorNow.entity.Message;
import com.sita.enterprises.TractorNow.entity.User;
import com.sita.enterprises.TractorNow.enums.MessageStatus;
import com.sita.enterprises.TractorNow.enums.UserRole;
import com.sita.enterprises.TractorNow.repository.ConversationRepository;
import com.sita.enterprises.TractorNow.repository.MessageRepository;
import com.sita.enterprises.TractorNow.repository.UserRepository;
import com.sita.enterprises.TractorNow.service.ChatService;

import lombok.RequiredArgsConstructor;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.HashMap;
import java.util.Map;
import java.util.NoSuchElementException;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
@Transactional
public class ChatServiceImpl implements ChatService {

    private final ConversationRepository conversationRepository;

    private final MessageRepository messageRepository;

    private final UserRepository userRepository;

    // ==========================================
    // CREATE OR GET EXISTING CONVERSATION
    // ==========================================

    @Override
    public Object createConversation(
            Long farmerId,
            Long ownerId
    ) {

        validateId(farmerId, "Farmer ID");
        validateId(ownerId, "Owner ID");

        User farmer = findUser(farmerId);
        User owner = findUser(ownerId);

        if (farmer.getRole() != UserRole.FARMER) {
            throw new IllegalArgumentException(
                    "Invalid farmer"
            );
        }

        if (owner.getRole() != UserRole.EQUIPMENT_OWNER) {
            throw new IllegalArgumentException(
                    "Invalid equipment owner"
            );
        }

        // Return existing conversation if available
        return conversationRepository
                .findByFarmerIdAndOwnerId(farmerId, ownerId)
                .map(this::toConversationResponse)
                .orElseGet(() ->
                        createNewConversation(farmer, owner)
                );
    }

    private Map<String, Object> createNewConversation(
            User farmer,
            User owner
    ) {

        LocalDateTime now = LocalDateTime.now();

        Conversation conversation = Conversation.builder()
                .farmer(farmer)
                .owner(owner)
                .createdAt(now)
                .updatedAt(now)
                .build();

        Conversation savedConversation =
                conversationRepository.save(conversation);

        return toConversationResponse(savedConversation);
    }

    // ==========================================
    // GET ALL USER CONVERSATIONS
    // ==========================================

//    @Override
//    @Transactional(readOnly = true)
//    public Object getConversations(Long userId) {
//
//        validateId(userId, "User ID");
//
//        findUser(userId);
//
//        return conversationRepository
//                .findByFarmerIdOrOwnerId(userId, userId)
//                .stream()
//                .map(this::toConversationResponse)
//                .toList();
//    }

    @Override
    @Transactional(readOnly = true)
    public Object getConversations(Long userId) {

        validateId(userId, "User ID");

        User user = findUser(userId);

        System.out.println("========== CHAT DEBUG ==========");
        System.out.println("Logged-in User ID: " + user.getId());
        System.out.println("Logged-in User Name: " + user.getFullName());
        System.out.println("Logged-in User Role: " + user.getRole());

        var conversations =
                conversationRepository.findByFarmerIdOrOwnerId(userId, userId);

        System.out.println("Conversations Found: " + conversations.size());

        conversations.forEach(conversation -> {
            System.out.println(
                    "Conversation ID: " + conversation.getId()
                            + " | Farmer ID: " + conversation.getFarmer().getId()
                            + " | Owner ID: " + conversation.getOwner().getId()
            );
        });

        System.out.println("================================");

        return conversations.stream()
                .map(this::toConversationResponse)
                .toList();
    }
    // ==========================================
    // GET CONVERSATION MESSAGES
    // ==========================================

    @Override
    @Transactional(readOnly = true)
    public Object getMessages(Long conversationId) {

        validateId(conversationId, "Conversation ID");

        if (!conversationRepository.existsById(conversationId)) {
            throw new IllegalArgumentException(
                    "Conversation not found"
            );
        }

        return messageRepository
                .findByConversationIdOrderByCreatedAtAsc(
                        conversationId
                )
                .stream()
                .map(this::toMessageResponse)
                .toList();
    }

    // ==========================================
    // SEND MESSAGE
    // ==========================================

    @Override
    public Object sendMessage(
            Long conversationId,
            Long senderId,
            String message
    ) {

        validateId(conversationId, "Conversation ID");
        validateId(senderId, "Sender ID");

        if (message == null || message.isBlank()) {
            throw new IllegalArgumentException(
                    "Message cannot be empty"
            );
        }

        String trimmedMessage = message.trim();

        if (trimmedMessage.length() > 2000) {
            throw new IllegalArgumentException(
                    "Message cannot exceed 2000 characters"
            );
        }

        Conversation conversation =
                conversationRepository
                        .findById(conversationId)
                        .orElseThrow(() ->
                                new IllegalArgumentException(
                                        "Conversation not found"
                                )
                        );

        User sender = findUser(senderId);

        // Only conversation participants can send messages
        boolean isFarmer =
                conversation.getFarmer()
                        .getId()
                        .equals(senderId);

        boolean isOwner =
                conversation.getOwner()
                        .getId()
                        .equals(senderId);

        if (!isFarmer && !isOwner) {
            throw new IllegalArgumentException(
                    "User is not part of this conversation"
            );
        }

        LocalDateTime now = LocalDateTime.now();

        Message newMessage = Message.builder()
                .conversation(conversation)
                .sender(sender)
                .message(trimmedMessage)
                .status(MessageStatus.SENT)
                .createdAt(now)
                .build();

        conversation.setUpdatedAt(now);

        conversationRepository.save(conversation);

        Message savedMessage =
                messageRepository.save(newMessage);

        return toMessageResponse(savedMessage);
    }

    // ==========================================
    // MARK MESSAGE AS READ
    // ==========================================


    @Override
    public Object getMessages(Long conversationId, Long userId) {

        Conversation conversation = conversationRepository
                .findById(conversationId)
                .orElseThrow(() ->
                        new NoSuchElementException("Conversation not found"));

        if (!conversation.getFarmer().getId().equals(userId)
                && !conversation.getOwner().getId().equals(userId)) {
            throw new org.springframework.security.access.AccessDeniedException(
                    "You are not a participant in this conversation"
            );
        }

        return messageRepository
                .findByConversationIdOrderByCreatedAtAsc(conversationId)
                .stream()
                .map(this::toMessageResponse)
                .collect(Collectors.toList());
    }



    @Override
    public Object markMessageRead(Long messageId, Long userId) {

        Message message = messageRepository.findById(messageId)
                .orElseThrow(() ->
                        new NoSuchElementException("Message not found"));

        Conversation conversation = message.getConversation();

        if (!conversation.getFarmer().getId().equals(userId)
                && !conversation.getOwner().getId().equals(userId)) {
            throw new org.springframework.security.access.AccessDeniedException(
                    "You are not a participant"
            );
        }

        if (message.getSender().getId().equals(userId)) {
            throw new org.springframework.security.access.AccessDeniedException(
                    "You cannot mark your own message as read"
            );
        }

        message.setStatus(MessageStatus.READ);

        return toMessageResponse(messageRepository.save(message));
    }

    // ==========================================
    // FIND USER
    // ==========================================

    private User findUser(Long id) {

        return userRepository.findById(id)
                .orElseThrow(() ->
                        new IllegalArgumentException(
                                "User not found with ID: " + id
                        )
                );
    }

    // ==========================================
    // VALIDATE IDS
    // ==========================================

    private void validateId(Long id, String fieldName) {

        if (id == null || id <= 0) {
            throw new IllegalArgumentException(
                    fieldName + " must be a valid positive number"
            );
        }
    }

    // ==========================================
    // CONVERSATION RESPONSE
    // ==========================================

    private Map<String, Object> toConversationResponse(
            Conversation conversation
    ) {

        Map<String, Object> response = new HashMap<>();

        response.put(
                "id",
                conversation.getId()
        );

        response.put(
                "farmerId",
                conversation.getFarmer().getId()
        );

        response.put(
                "farmerName",
                conversation.getFarmer().getFullName()
        );

        response.put(
                "ownerId",
                conversation.getOwner().getId()
        );

        response.put(
                "ownerName",
                conversation.getOwner().getFullName()
        );

        response.put(
                "updatedAt",
                conversation.getUpdatedAt()
        );

        return response;
    }

    // ==========================================
    // MESSAGE RESPONSE
    // ==========================================

    private Map<String, Object> toMessageResponse(
            Message message
    ) {

        Map<String, Object> response = new HashMap<>();

        response.put(
                "id",
                message.getId()
        );

        response.put(
                "conversationId",
                message.getConversation().getId()
        );

        response.put(
                "senderId",
                message.getSender().getId()
        );

        response.put(
                "senderName",
                message.getSender().getFullName()
        );

        response.put(
                "message",
                message.getMessage()
        );

        response.put(
                "status",
                message.getStatus()
        );

        response.put(
                "createdAt",
                message.getCreatedAt()
        );

        return response;
    }
}
