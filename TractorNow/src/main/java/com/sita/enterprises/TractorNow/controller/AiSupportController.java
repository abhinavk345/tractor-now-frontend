package com.sita.enterprises.TractorNow.controller;

import com.sita.enterprises.TractorNow.dto.AiChatRequest;
import com.sita.enterprises.TractorNow.dto.AiChatResponse;
import com.sita.enterprises.TractorNow.service.AiSupportService;

import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;

import java.io.IOException;
import java.util.concurrent.CompletableFuture;

@RestController
@RequestMapping("/api/ai")
public class AiSupportController {

    private final AiSupportService aiSupportService;

    public AiSupportController(
            AiSupportService aiSupportService) {
        this.aiSupportService = aiSupportService;
    }

    @PostMapping("/chat")
    public ResponseEntity<AiChatResponse> chat(
            @RequestBody AiChatRequest request) {

        String reply =
            aiSupportService.generateResponse(request);

        AiChatResponse response = new AiChatResponse(
            request.sessionId(),
            reply,
            "success"
        );

        return ResponseEntity.ok(response);
    }

    @GetMapping("/health")
    public ResponseEntity<?> health() {

        return ResponseEntity.ok(
            java.util.Map.of(
                "service", "TractorNow AI Support",
                "status", "running",
                "provider", "Ollama"
            )
        );
    }

    @PostMapping(
            value = "/chat/stream",
            produces = MediaType.TEXT_EVENT_STREAM_VALUE
    )
    public SseEmitter streamChat(@RequestBody AiChatRequest request) {

        SseEmitter emitter = new SseEmitter(300000L);

        CompletableFuture.runAsync(() -> {
            try {
                aiSupportService.streamResponse(
                        request.sessionId(),
                        request.message(),
                        chunk -> {
                            try {
                                emitter.send(
                                        SseEmitter.event().data(chunk)
                                );
                            } catch (IOException e) {
                                throw new RuntimeException(e);
                            }
                        }
                );

                // Normal completion
                emitter.complete();

            } catch (Exception e) {
                e.printStackTrace();
                emitter.completeWithError(e);
            }
        });

        return emitter;
    }
}
