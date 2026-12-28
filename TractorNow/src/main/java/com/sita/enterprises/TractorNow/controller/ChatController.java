
package com.sita.enterprises.TractorNow.controller;

import com.sita.enterprises.TractorNow.service.ChatService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/chat")
@RequiredArgsConstructor
public class ChatController {

    private final ChatService chatService;

    private Long getCurrentUserId() {
        Authentication authentication =
                SecurityContextHolder.getContext().getAuthentication();

        if (authentication == null
                || !authentication.isAuthenticated()
                || !(authentication.getPrincipal() instanceof Long)) {
            throw new org.springframework.security.access.AccessDeniedException(
                    "Authentication required"
            );
        }

        return (Long) authentication.getPrincipal();
    }

    @PostMapping("/conversations")
    public ResponseEntity<?> createConversation(
            @RequestBody Map<String, Long> request) {

        Long ownerId = request.get("ownerId");

        if (ownerId == null) {
            return ResponseEntity.badRequest().body(Map.of(
                    "success", false,
                    "message", "Owner ID is required"
            ));
        }

        Authentication authentication =
                SecurityContextHolder.getContext().getAuthentication();

        if (authentication == null ||
                !(authentication.getPrincipal() instanceof Long)) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(Map.of(
                    "success", false,
                    "message", "Please login again"
            ));
        }

        Long farmerId = (Long) authentication.getPrincipal();

        return ResponseEntity.ok(
                chatService.createConversation(farmerId, ownerId)
        );
    }

    @GetMapping("/conversations")
    public ResponseEntity<?> getConversations() {

        Authentication authentication =
                SecurityContextHolder.getContext().getAuthentication();

        if (authentication == null ||
                !(authentication.getPrincipal() instanceof Long)) {

            return ResponseEntity.status(HttpStatus.UNAUTHORIZED)
                    .body(Map.of(
                            "success", false,
                            "message", "User is not authenticated"
                    ));
        }

        Long userId = (Long) authentication.getPrincipal();

        return ResponseEntity.ok(chatService.getConversations(userId));
    }

    @GetMapping("/conversations/{conversationId}/messages")
    public ResponseEntity<?> getMessages(
            @PathVariable Long conversationId) {

        return ResponseEntity.ok(
                chatService.getMessages(conversationId, getCurrentUserId())
        );
    }

    @PostMapping("/conversations/{conversationId}/messages")
    public ResponseEntity<?> sendMessage(
            @PathVariable Long conversationId,
            @RequestBody Map<String, String> request) {

        String message = request.get("message");

        return ResponseEntity.status(201).body(
                chatService.sendMessage(
                        conversationId,
                        getCurrentUserId(),
                        message
                )
        );
    }

    @PutMapping("/messages/{messageId}/read")
    public ResponseEntity<?> markMessageRead(
            @PathVariable Long messageId) {

        return ResponseEntity.ok(
                chatService.markMessageRead(
                        messageId,
                        getCurrentUserId()
                )
        );
    }

    @PostMapping(
            value = "/conversations/{conversationId}/attachments",
            consumes = MediaType.MULTIPART_FORM_DATA_VALUE
    )
    public ResponseEntity<?> sendAttachment(
            @PathVariable Long conversationId,
            @RequestParam(value = "message", required = false) String message,
            @RequestParam("file") MultipartFile file
    ) {

        return ResponseEntity.status(HttpStatus.CREATED).body(
                chatService.sendAttachment(
                        conversationId,
                        getCurrentUserId(),
                        message,
                        file
                )
        );
    }

    @PostMapping(
            "/conversations/{conversationId}/messages/delete"
    )
    public ResponseEntity<?> deleteMessages(
            @PathVariable Long conversationId,
            @RequestBody Map<String, Object> request
    ) {

        Long userId = getCurrentUserId();

        Object rawIds = request.get("messageIds");

        if (!(rawIds instanceof List<?> ids)) {
            return ResponseEntity.badRequest().body(
                    Map.of(
                            "success", false,
                            "message", "Message IDs are required"
                    )
            );
        }

        List<Long> messageIds;

        try {
            messageIds = ids.stream()
                    .map(id -> Long.valueOf(String.valueOf(id)))
                    .toList();

        } catch (NumberFormatException ex) {
            return ResponseEntity.badRequest().body(
                    Map.of(
                            "success", false,
                            "message", "Invalid message IDs"
                    )
            );
        }

        boolean deleteForEveryone = Boolean.TRUE.equals(
                request.get("deleteForEveryone")
        );

        return ResponseEntity.ok(
                chatService.deleteMessages(
                        conversationId,
                        userId,
                        messageIds,
                        deleteForEveryone
                )
        );
    }


    @PutMapping("/conversations/{conversationId}/clear")
    public ResponseEntity<?> clearConversation(
            @PathVariable Long conversationId
    ) {
        return ResponseEntity.ok(
                chatService.clearConversation(
                        conversationId,
                        getCurrentUserId()
                )
        );
    }

    @DeleteMapping("/conversations/{conversationId}")
    public ResponseEntity<?> deleteConversation(
            @PathVariable Long conversationId
    ) {
        return ResponseEntity.ok(
                chatService.deleteConversation(
                        conversationId,
                        getCurrentUserId()
                )
        );
    }

    @PutMapping("/conversations/{conversationId}/block")
    public ResponseEntity<?> blockConversation(
            @PathVariable Long conversationId,
            @RequestBody Map<String, Boolean> request
    ) {
        boolean blocked = Boolean.TRUE.equals(request.get("blocked"));

        return ResponseEntity.ok(
                chatService.setConversationBlocked(
                        conversationId,
                        getCurrentUserId(),
                        blocked
                )
        );
    }

    @PutMapping("/conversations/{conversationId}/pin")
    public ResponseEntity<?> pinConversation(
            @PathVariable Long conversationId,
            @RequestBody Map<String, Boolean> request
    ) {
        boolean pinned = Boolean.TRUE.equals(request.get("pinned"));

        return ResponseEntity.ok(
                chatService.setConversationPinned(
                        conversationId,
                        getCurrentUserId(),
                        pinned
                )
        );
    }

    @PutMapping("/conversations/{conversationId}/mute")
    public ResponseEntity<?> muteConversation(
            @PathVariable Long conversationId,
            @RequestBody Map<String, Boolean> request
    ) {
        boolean muted = Boolean.TRUE.equals(request.get("muted"));

        return ResponseEntity.ok(
                chatService.setConversationMuted(
                        conversationId,
                        getCurrentUserId(),
                        muted
                )
        );
    }

}
