
package com.sita.enterprises.TractorNow.controller;

import com.sita.enterprises.TractorNow.service.ChatService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

@RestController
@RequestMapping("/api/chat")
@RequiredArgsConstructor
public class ChatController {

    private final ChatService chatService;

    // Create or retrieve a conversation
    @PostMapping("/conversations")
    public ResponseEntity<?> createConversation(
            @RequestBody Map<String, Long> request) {

        Long farmerId = request.get("farmerId");
        Long ownerId = request.get("ownerId");

        if (farmerId == null || ownerId == null) {
            return ResponseEntity.badRequest()
                    .body(Map.of(
                            "success", false,
                            "message", "Farmer ID and Owner ID are required"
                    ));
        }

        return ResponseEntity.status(HttpStatus.OK)
                .body(chatService.createConversation(
                        farmerId, ownerId
                ));
    }

    // Get all conversations
    @GetMapping("/conversations")
    public ResponseEntity<?> getConversations(
            @RequestParam Long userId) {

        return ResponseEntity.ok(
                chatService.getConversations(userId)
        );
    }

    // Get conversation messages
    @GetMapping("/conversations/{conversationId}/messages")
    public ResponseEntity<?> getMessages(
            @PathVariable Long conversationId) {

        return ResponseEntity.ok(
                chatService.getMessages(conversationId)
        );
    }

    // Send message
    @PostMapping("/conversations/{conversationId}/messages")
    public ResponseEntity<?> sendMessage(
            @PathVariable Long conversationId,
            @RequestBody Map<String, Object> request) {

        Long senderId = Long.valueOf(
                request.get("senderId").toString()
        );

        String message = (String) request.get("message");

        return ResponseEntity.status(HttpStatus.CREATED)
                .body(chatService.sendMessage(
                        conversationId,
                        senderId,
                        message
                ));
    }

    // Mark message as read
    @PutMapping("/messages/{messageId}/read")
    public ResponseEntity<?> markMessageRead(
            @PathVariable Long messageId) {

        return ResponseEntity.ok(
                chatService.markMessageRead(messageId)
        );
    }
}
