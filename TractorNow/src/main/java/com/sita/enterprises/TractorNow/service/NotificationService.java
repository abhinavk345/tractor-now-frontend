package com.sita.enterprises.TractorNow.service;

import com.sita.enterprises.TractorNow.entity.Notification;
import com.sita.enterprises.TractorNow.entity.User;
import com.sita.enterprises.TractorNow.repository.NotificationRepository;
import com.sita.enterprises.TractorNow.repository.UserRepository;

import lombok.RequiredArgsConstructor;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.util.HashMap;
import java.util.List;
import java.util.Map;

@Service
@RequiredArgsConstructor
@Transactional
public class NotificationService {

    private final NotificationRepository notificationRepository;
    private final UserRepository userRepository;

    public Notification create(
            Long userId,
            String title,
            String message,
            String type
    ) {

        User user = userRepository.findById(userId)
                .orElseThrow(() ->
                        new ResponseStatusException(
                                HttpStatus.NOT_FOUND,
                                "User not found"
                        )
                );

        Notification notification = Notification.builder()
                .user(user)
                .title(title)
                .message(message)
                .type(type)
                .isRead(false)
                .build();

        return notificationRepository.save(notification);
    }

    @Transactional(readOnly = true)
    public List<Map<String, Object>> getAll(Long userId) {

        return notificationRepository
                .findByUserIdOrderByCreatedAtDesc(userId)
                .stream()
                .map(this::toResponse)
                .toList();
    }

    @Transactional(readOnly = true)
    public Map<String, Object> getUnreadCount(Long userId) {

        long count =
                notificationRepository.countByUserIdAndIsReadFalse(
                        userId
                );

        return Map.of("unreadCount", count);
    }

    public Map<String, Object> markAsRead(
            Long notificationId,
            Long userId
    ) {

        Notification notification =
                findNotification(notificationId, userId);

        notification.setIsRead(true);

        notificationRepository.save(notification);

        return toResponse(notification);
    }

    public void markAllAsRead(Long userId) {

        List<Notification> notifications =
                notificationRepository
                        .findByUserIdOrderByCreatedAtDesc(userId);

        notifications.forEach(notification ->
                notification.setIsRead(true)
        );

        notificationRepository.saveAll(notifications);
    }

    public void delete(
            Long notificationId,
            Long userId
    ) {

        Notification notification =
                findNotification(notificationId, userId);

        notificationRepository.delete(notification);
    }

    public void clearAll(Long userId) {

        notificationRepository.deleteByUserId(userId);
    }

    private Notification findNotification(
            Long notificationId,
            Long userId
    ) {

        return notificationRepository
                .findByIdAndUserId(notificationId, userId)
                .orElseThrow(() ->
                        new ResponseStatusException(
                                HttpStatus.NOT_FOUND,
                                "Notification not found"
                        )
                );
    }

    private Map<String, Object> toResponse(
            Notification notification
    ) {

        Map<String, Object> response = new HashMap<>();

        response.put("id", notification.getId());
        response.put("title", notification.getTitle());
        response.put("message", notification.getMessage());
        response.put("type", notification.getType());
        response.put("isRead", notification.getIsRead());
        response.put("createdAt", notification.getCreatedAt());

        return response;
    }
}