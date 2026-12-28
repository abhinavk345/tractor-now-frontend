
package com.sita.enterprises.TractorNow.service.impl;

import com.sita.enterprises.TractorNow.entity.Conversation;
import com.sita.enterprises.TractorNow.entity.Message;
import com.sita.enterprises.TractorNow.entity.User;
import com.sita.enterprises.TractorNow.enums.MessageStatus;
import com.sita.enterprises.TractorNow.enums.UserRole;
import com.sita.enterprises.TractorNow.repository.ConversationRepository;
import com.sita.enterprises.TractorNow.repository.MessageRepository;
import com.sita.enterprises.TractorNow.repository.UserRepository;
import com.sita.enterprises.TractorNow.service.ChatAttachmentStorageService;
import com.sita.enterprises.TractorNow.service.ChatService;
import com.sita.enterprises.TractorNow.entity.ConversationUserState;
import com.sita.enterprises.TractorNow.repository.ConversationUserStateRepository;

import lombok.RequiredArgsConstructor;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

import java.time.LocalDateTime;
import java.util.Collection;
import java.util.HashMap;
import java.util.List;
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
    private final ChatAttachmentStorageService chatAttachmentStorageService;
    private final ConversationUserStateRepository conversationUserStateRepository;

    // ==========================================
    // CREATE OR GET EXISTING CONVERSATION
    // ==========================================


    private ConversationUserState getOrCreateConversationState(
            Conversation conversation,
            Long userId
    ) {
        return conversationUserStateRepository
                .findByConversationIdAndUserId(
                        conversation.getId(),
                        userId
                )
                .orElseGet(() -> {
                    User user = findUser(userId);

                    ConversationUserState state =
                            ConversationUserState.builder()
                                    .conversation(conversation)
                                    .user(user)
                                    .build();

                    return conversationUserStateRepository.save(state);
                });
    }

    private Conversation getAuthorizedConversation(
            Long conversationId,
            Long userId
    ) {
        validateId(conversationId, "Conversation ID");
        validateId(userId, "User ID");

        Conversation conversation = conversationRepository
                .findById(conversationId)
                .orElseThrow(() ->
                        new NoSuchElementException("Conversation not found"));

        boolean participant =
                conversation.getFarmer().getId().equals(userId)
                        || conversation.getOwner().getId().equals(userId);

        if (!participant) {
            throw new org.springframework.security.access.AccessDeniedException(
                    "You are not a participant in this conversation"
            );
        }

        return conversation;
    }

    private void ensureConversationNotBlocked(Long conversationId) {
        if (conversationUserStateRepository
                .existsByConversationIdAndBlockedTrue(conversationId)) {
            throw new org.springframework.security.access.AccessDeniedException(
                    "Messaging is unavailable because a participant has blocked the other"
            );
        }
    }

    @Override
    public Object clearConversation(Long conversationId, Long userId) {

        Conversation conversation =
                getAuthorizedConversation(conversationId, userId);

        ConversationUserState state =
                getOrCreateConversationState(conversation, userId);

        state.setClearedAt(LocalDateTime.now());

        conversationUserStateRepository.save(state);

        return Map.of(
                "success", true,
                "message", "Chat cleared for your account"
        );
    }

    @Override
    public Object deleteConversation(Long conversationId, Long userId) {

        Conversation conversation =
                getAuthorizedConversation(conversationId, userId);

        ConversationUserState state =
                getOrCreateConversationState(conversation, userId);

        state.setHidden(true);

        conversationUserStateRepository.save(state);

        return Map.of(
                "success", true,
                "message", "Conversation removed from your list"
        );
    }

    @Override
    public Object setConversationBlocked(
            Long conversationId,
            Long userId,
            boolean blocked
    ) {
        Conversation conversation =
                getAuthorizedConversation(conversationId, userId);

        ConversationUserState state =
                getOrCreateConversationState(conversation, userId);

        state.setBlocked(blocked);

        conversationUserStateRepository.save(state);

        return Map.of(
                "success", true,
                "blockedByMe", blocked
        );
    }

    @Override
    public Object setConversationPinned(
            Long conversationId,
            Long userId,
            boolean pinned
    ) {
        Conversation conversation =
                getAuthorizedConversation(conversationId, userId);

        ConversationUserState state =
                getOrCreateConversationState(conversation, userId);

        state.setPinned(pinned);

        conversationUserStateRepository.save(state);

        return Map.of("success", true, "pinned", pinned);
    }

    @Override
    public Object setConversationMuted(
            Long conversationId,
            Long userId,
            boolean muted
    ) {
        Conversation conversation =
                getAuthorizedConversation(conversationId, userId);

        ConversationUserState state =
                getOrCreateConversationState(conversation, userId);

        state.setMuted(muted);

        conversationUserStateRepository.save(state);

        return Map.of("success", true, "muted", muted);
    }


    @Override
    public Object createConversation(Long farmerId, Long ownerId) {

        validateId(farmerId, "Farmer ID");
        validateId(ownerId, "Owner ID");

        User farmer = findUser(farmerId);
        User owner = findUser(ownerId);

        if (farmer.getRole() != UserRole.FARMER) {
            throw new IllegalArgumentException("Invalid farmer");
        }

        if (owner.getRole() != UserRole.EQUIPMENT_OWNER) {
            throw new IllegalArgumentException("Invalid equipment owner");
        }

        return conversationRepository
                .findByFarmerIdAndOwnerId(farmerId, ownerId)
                .map(conversation ->
                        toConversationResponse(conversation, farmerId))
                .orElseGet(() ->
                        createNewConversation(farmer, owner));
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

        return toConversationResponse(savedConversation, farmer.getId());
    }

    // ==========================================
    // GET ALL USER CONVERSATIONS
    // ==========================================


    @Override
    @Transactional(readOnly = true)
    public Object getConversations(Long userId) {

        validateId(userId, "User ID");

        User user = findUser(userId);

        var conversations =
                conversationRepository.findByFarmerIdOrOwnerId(
                        userId, userId
                );

        conversations.forEach(conversation ->
                System.out.println(
                        "Conversation ID: " + conversation.getId()
                                + " | Farmer ID: "
                                + conversation.getFarmer().getId()
                                + " | Owner ID: "
                                + conversation.getOwner().getId()
                )
        );


        return conversations.stream()
                .filter(conversation ->
                        conversationUserStateRepository
                                .findByConversationIdAndUserId(
                                        conversation.getId(),
                                        userId
                                )
                                .map(state -> !state.isHidden())
                                .orElse(true)
                )
                .map(conversation -> {
                    Map<String, Object> response =
                            toConversationResponse(conversation, userId);

                    conversationUserStateRepository
                            .findByConversationIdAndUserId(
                                    conversation.getId(),
                                    userId
                            )
                            .ifPresent(state -> {
                                response.put("pinned", state.isPinned());
                                response.put("muted", state.isMuted());
                                response.put("blockedByMe", state.isBlocked());

                                Long otherUserId =
                                        conversation.getFarmer().getId().equals(userId)
                                                ? conversation.getOwner().getId()
                                                : conversation.getFarmer().getId();

                                boolean blockedByOther =
                                        conversationUserStateRepository
                                                .findByConversationIdAndUserId(
                                                        conversation.getId(),
                                                        otherUserId
                                                )
                                                .map(ConversationUserState::isBlocked)
                                                .orElse(false);

                                response.put("blockedByOther", blockedByOther);

                            });

                    return response;
                })
                .toList();
    }


    // ==========================================
    // GET MESSAGES WITHOUT USER ID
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

        List<Message> conversationMessages =
                messageRepository.findByConversationIdOrderByCreatedAtAsc(
                        conversationId
                );

        // A user ID is unavailable here, so only global deletions
        // can be filtered.
        return conversationMessages.stream()
                .filter(message -> !message.isDeletedForEveryone())
                .map(this::toMessageResponse)
                .collect(Collectors.toList());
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

        Conversation conversation = conversationRepository
                .findById(conversationId)
                .orElseThrow(() ->
                        new IllegalArgumentException(
                                "Conversation not found"
                        )
                );

        boolean isFarmer =
                conversation.getFarmer().getId().equals(senderId);

        boolean isOwner =
                conversation.getOwner().getId().equals(senderId);

        if (!isFarmer && !isOwner) {
            throw new org.springframework.security.access.AccessDeniedException(
                    "User is not part of this conversation"
            );
        }

        ensureConversationNotBlocked(conversationId);

        User sender = findUser(senderId);

        // Restore conversation visibility for both participants.
        restoreConversationVisibility(conversation, senderId);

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

        Message savedMessage = messageRepository.save(newMessage);

        return toMessageResponse(savedMessage);
    }


    // ==========================================
    // SEND ATTACHMENT
    // ==========================================


    @Override
    public Object sendAttachment(
            Long conversationId,
            Long senderId,
            String message,
            MultipartFile file
    ) {
        validateId(conversationId, "Conversation ID");
        validateId(senderId, "Sender ID");

        if ((message == null || message.isBlank())
                && (file == null || file.isEmpty())) {
            throw new IllegalArgumentException(
                    "Message or attachment is required"
            );
        }

        String trimmedMessage =
                message == null ? null : message.trim();

        if (trimmedMessage != null && trimmedMessage.length() > 2000) {
            throw new IllegalArgumentException(
                    "Message cannot exceed 2000 characters"
            );
        }

        Conversation conversation = conversationRepository
                .findById(conversationId)
                .orElseThrow(() ->
                        new IllegalArgumentException(
                                "Conversation not found"
                        )
                );

        boolean isFarmer =
                conversation.getFarmer().getId().equals(senderId);

        boolean isOwner =
                conversation.getOwner().getId().equals(senderId);

        if (!isFarmer && !isOwner) {
            throw new org.springframework.security.access.AccessDeniedException(
                    "User is not part of this conversation"
            );
        }

        ensureConversationNotBlocked(conversationId);

        User sender = findUser(senderId);

        String attachmentUrl = null;

        if (file != null && !file.isEmpty()) {
            attachmentUrl = chatAttachmentStorageService.store(file);
        }

        // Restore conversation visibility for both participants.
        restoreConversationVisibility(conversation, senderId);

        LocalDateTime now = LocalDateTime.now();

        Message newMessage = Message.builder()
                .conversation(conversation)
                .sender(sender)
                .message(
                        trimmedMessage == null || trimmedMessage.isBlank()
                                ? null
                                : trimmedMessage
                )
                .attachmentUrl(attachmentUrl)
                .status(MessageStatus.SENT)
                .createdAt(now)
                .build();

        conversation.setUpdatedAt(now);
        conversationRepository.save(conversation);

        Message savedMessage = messageRepository.save(newMessage);

        return toMessageResponse(savedMessage);
    }


    // ==========================================
    // GET MESSAGES WITH USER ID
    // MARK INCOMING MESSAGES AS READ
    // ==========================================

    @Override
    public Object getMessages(Long conversationId, Long userId) {

        validateId(conversationId, "Conversation ID");
        validateId(userId, "User ID");


        Conversation conversation = conversationRepository
                .findById(conversationId)
                .orElseThrow(() ->
                        new NoSuchElementException(
                                "Conversation not found"
                        )
                );
        LocalDateTime clearedAt = conversationUserStateRepository
                .findByConversationIdAndUserId(conversationId, userId)
                .map(ConversationUserState::getClearedAt)
                .orElse(null);

        boolean participant =
                conversation.getFarmer().getId().equals(userId)
                        || conversation.getOwner().getId().equals(userId);

        if (!participant) {
            throw new org.springframework.security.access.AccessDeniedException(
                    "You are not a participant in this conversation"
            );
        }

        List<Message> conversationMessages =
                messageRepository.findByConversationIdOrderByCreatedAtAsc(
                        conversationId
                );

        boolean changed = false;

        for (Message message : conversationMessages) {

            if (!message.isDeletedForEveryone()
                    && !message.getHiddenForUserIds().contains(userId)
                    && !message.getSender().getId().equals(userId)
                    && message.getStatus() != MessageStatus.READ) {

                message.setStatus(MessageStatus.READ);
                changed = true;
            }
        }

        if (changed) {
            messageRepository.saveAll(conversationMessages);
        }

        return conversationMessages.stream()
                .filter(message ->
                        !message.isDeletedForEveryone()
                                && !message.getHiddenForUserIds().contains(userId)
                                && (clearedAt == null || message.getCreatedAt().isAfter(clearedAt))
                )
                .map(this::toMessageResponse)
                .collect(Collectors.toList());
    }

    // ==========================================
    // DELETE SELECTED MESSAGES
    // DELETE FOR ME / DELETE FOR EVERYONE
    // ==========================================

    @Override
    public Object deleteMessages(
            Long conversationId,
            Long userId,
            List<Long> messageIds,
            boolean deleteForEveryone
    ) {

        validateId(conversationId, "Conversation ID");
        validateId(userId, "User ID");

        if (messageIds == null || messageIds.isEmpty()) {
            throw new IllegalArgumentException(
                    "Select at least one message"
            );
        }

        if (messageIds.size() > 500) {
            throw new IllegalArgumentException(
                    "Maximum 500 messages can be deleted at once"
            );
        }

        Conversation conversation = conversationRepository
                .findById(conversationId)
                .orElseThrow(() ->
                        new NoSuchElementException(
                                "Conversation not found"
                        )
                );

        boolean participant =
                conversation.getFarmer().getId().equals(userId)
                        || conversation.getOwner().getId().equals(userId);

        if (!participant) {
            throw new org.springframework.security.access.AccessDeniedException(
                    "You are not a participant in this conversation"
            );
        }

        List<Long> uniqueIds = messageIds.stream()
                .filter(id -> id != null && id > 0)
                .distinct()
                .toList();

        if (uniqueIds.isEmpty()) {
            throw new IllegalArgumentException(
                    "Invalid message IDs"
            );
        }

        List<Message> selectedMessages =
                messageRepository.findByIdInAndConversationId(
                        uniqueIds,
                        conversationId
                );

        if (selectedMessages.size() != uniqueIds.size()) {
            throw new IllegalArgumentException(
                    "One or more messages are invalid"
            );
        }

        int hiddenForMe = 0;
        int deletedForEveryoneCount = 0;

        for (Message item : selectedMessages) {

            if (item.isDeletedForEveryone()
                    || item.getHiddenForUserIds().contains(userId)) {
                continue;
            }

            boolean isOwnMessage =
                    item.getSender().getId().equals(userId);

            if (deleteForEveryone && isOwnMessage) {

                // Delete globally using soft deletion.
                item.setDeletedForEveryone(true);
                item.setMessage(null);
                item.setAttachmentUrl(null);

                deletedForEveryoneCount++;

            } else {

                // Hide only for the current user.
                item.getHiddenForUserIds().add(userId);

                hiddenForMe++;
            }
        }

        messageRepository.saveAll(selectedMessages);

        return Map.of(
                "success", true,
                "hiddenForMe", hiddenForMe,
                "deletedForEveryone", deletedForEveryoneCount,
                "requestedCount", uniqueIds.size()
        );
    }

    // ==========================================
    // MARK MESSAGE AS READ
    // ==========================================

    @Override
    public Object markMessageRead(Long messageId, Long userId) {

        validateId(messageId, "Message ID");
        validateId(userId, "User ID");

        Message message = messageRepository.findById(messageId)
                .orElseThrow(() ->
                        new NoSuchElementException("Message not found")
                );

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

        if (message.isDeletedForEveryone()
                || message.getHiddenForUserIds().contains(userId)) {
            throw new NoSuchElementException("Message not found");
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
            Conversation conversation,
            Long currentUserId
    ) {

        Map<String, Object> response = new HashMap<>();

        response.put("id", conversation.getId());

        response.put("farmerId",
                conversation.getFarmer().getId());

        response.put("farmerName",
                conversation.getFarmer().getFullName());

        response.put("farmerProfileImage",
                conversation.getFarmer().getProfileImage());

        response.put("ownerId",
                conversation.getOwner().getId());

        response.put("ownerName",
                conversation.getOwner().getFullName());

        response.put("ownerProfileImage",
                conversation.getOwner().getProfileImage());

        response.put("updatedAt",
                conversation.getUpdatedAt());

        response.put("messageCount",
                messageRepository.countMessagesByConversationId(
                        conversation.getId()
                ));

        response.put("unreadCount",
                messageRepository.countUnreadMessages(
                        conversation.getId(),
                        currentUserId,
                        MessageStatus.READ
                ));

        return response;
    }

    // ==========================================
    // MESSAGE RESPONSE
    // ==========================================

    private Map<String, Object> toMessageResponse(Message message) {

        Map<String, Object> response = new HashMap<>();

        response.put("id", message.getId());

        response.put("conversationId",
                message.getConversation().getId());

        response.put("senderId",
                message.getSender().getId());

        response.put("senderName",
                message.getSender().getFullName());

        response.put("message",
                message.getMessage());

        response.put("status",
                message.getStatus());

        response.put("createdAt",
                message.getCreatedAt());

        response.put("attachmentUrl",
                message.getAttachmentUrl());

        response.put("deletedForEveryone",
                message.isDeletedForEveryone());

        return response;
    }


    private void restoreConversationVisibility(
            Conversation conversation,
            Long senderId
    ) {
        Long farmerId = conversation.getFarmer().getId();
        Long ownerId = conversation.getOwner().getId();

        // Restore visibility for both participants.
        ConversationUserState farmerState =
                getOrCreateConversationState(conversation, farmerId);

        ConversationUserState ownerState =
                getOrCreateConversationState(conversation, ownerId);

        farmerState.setHidden(false);
        ownerState.setHidden(false);

        conversationUserStateRepository.saveAll(
                List.of(farmerState, ownerState)
        );
    }

}
