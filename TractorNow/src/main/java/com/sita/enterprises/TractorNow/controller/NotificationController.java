package com.sita.enterprises.TractorNow.controller;

import com.sita.enterprises.TractorNow.service.NotificationService;

import lombok.RequiredArgsConstructor;

import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.bind.annotation.*;
import org.springframework.security.access.AccessDeniedException;

import java.util.Map;

@RestController
@RequestMapping("/api/notifications")
@RequiredArgsConstructor
public class NotificationController {

    private final NotificationService notificationService;

    private Long getCurrentUserId() {

        Authentication authentication =
                SecurityContextHolder.getContext()
                        .getAuthentication();

        if (authentication == null
                || !authentication.isAuthenticated()
                || !(authentication.getPrincipal() instanceof Long)) {

            throw new AccessDeniedException(
                    "Authentication required"
            );
        }

        return (Long) authentication.getPrincipal();
    }

    @GetMapping
    public ResponseEntity<?> getAll() {

        return ResponseEntity.ok(
                notificationService.getAll(getCurrentUserId())
        );
    }

    @GetMapping("/unread-count")
    public ResponseEntity<?> getUnreadCount() {

        return ResponseEntity.ok(
                notificationService.getUnreadCount(
                        getCurrentUserId()
                )
        );
    }

    @PutMapping("/{id}/read")
    public ResponseEntity<?> markAsRead(
            @PathVariable Long id
    ) {

        return ResponseEntity.ok(
                notificationService.markAsRead(
                        id,
                        getCurrentUserId()
                )
        );
    }

    @PutMapping("/read-all")
    public ResponseEntity<?> markAllAsRead() {

        notificationService.markAllAsRead(
                getCurrentUserId()
        );

        return ResponseEntity.ok(
                Map.of(
                        "success", true,
                        "message", "All notifications marked as read"
                )
        );
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<?> delete(
            @PathVariable Long id
    ) {

        notificationService.delete(
                id,
                getCurrentUserId()
        );

        return ResponseEntity.ok(
                Map.of(
                        "success", true,
                        "message", "Notification deleted"
                )
        );
    }

    @DeleteMapping("/clear-all")
    public ResponseEntity<?> clearAll() {

        notificationService.clearAll(
                getCurrentUserId()
        );

        return ResponseEntity.ok(
                Map.of(
                        "success", true,
                        "message", "All notifications cleared"
                )
        );
    }
}