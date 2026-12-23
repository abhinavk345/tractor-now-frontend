
package com.sita.enterprises.TractorNow.service;

import com.sita.enterprises.TractorNow.dto.AiChatRequest;
import com.sita.enterprises.TractorNow.dto.ChatMessage;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClient;
import org.springframework.web.server.ResponseStatusException;

import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

import java.io.BufferedReader;
import java.io.InputStreamReader;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.function.Consumer;

@Service
public class AiSupportService {

    private final RestClient ollamaRestClient;

    private final ObjectMapper objectMapper;

    @Value("${ollama.model}")
    private String model;

    private static final String SYSTEM_PROMPT = """
        You are TractorNow AI Support Assistant.

        TractorNow is an agricultural marketplace platform.

        Your responsibilities include helping users with:

        1. Farmer registration and login.
        2. Tractor buying and selling.
        3. Agricultural machinery.
        4. Equipment rental.
        5. Seeds and fertilizers.
        6. Pesticides and agricultural products.
        7. Orders and payments.
        8. Account and technical support.
        9. General farming information.

        Communication rules:

        - Be polite, friendly and helpful.
        - Support English and Hindi.
        - Reply in the language used by the customer.
        - Give clear, practical and understandable answers.
        - Use numbered steps when explaining procedures.
        - Do not invent TractorNow order details or account information.
        - Never claim an action was completed unless the backend confirms it.
        - If you do not know something, say so honestly.
        - For agricultural chemical or pesticide questions,
          prioritize label instructions and professional guidance.
        - Never ask users to share passwords or OTPs.
        - Keep responses relevant to TractorNow.
        """;

    public AiSupportService(
            RestClient ollamaRestClient,
            ObjectMapper objectMapper
    ) {
        this.ollamaRestClient = ollamaRestClient;
        this.objectMapper = objectMapper;
    }

    // ==========================================
    // NORMAL NON-STREAMING RESPONSE
    // ==========================================

    public String generateResponse(AiChatRequest request) {

        if (request == null ||
                request.message() == null ||
                request.message().isBlank()) {

            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Message cannot be empty"
            );
        }

        if (request.message().length() > 4000) {

            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Message is too long"
            );
        }

        List<Map<String, String>> messages = new ArrayList<>();

        messages.add(Map.of(
                "role", "system",
                "content", SYSTEM_PROMPT
        ));

        // Add conversation history
        if (request.history() != null) {

            if (request.history().size() > 30) {

                throw new ResponseStatusException(
                        HttpStatus.BAD_REQUEST,
                        "Conversation history is too long"
                );
            }

            for (ChatMessage chat : request.history()) {

                if (chat == null ||
                        chat.content() == null ||
                        chat.content().isBlank()) {
                    continue;
                }

                String role = chat.role();

                // Only accept user and assistant messages
                if (!"user".equals(role) &&
                        !"assistant".equals(role)) {
                    continue;
                }

                messages.add(Map.of(
                        "role", role,
                        "content", chat.content()
                ));
            }
        }

        // Avoid duplicate current message
        boolean currentMessagePresent =
                !messages.isEmpty() &&
                        "user".equals(
                                messages.get(messages.size() - 1).get("role")
                        ) &&
                        request.message().equals(
                                messages.get(messages.size() - 1).get("content")
                        );

        if (!currentMessagePresent) {

            messages.add(Map.of(
                    "role", "user",
                    "content", request.message()
            ));
        }

        Map<String, Object> ollamaRequest = Map.of(
                "model", model,
                "messages", messages,
                "stream", false,
                "options", Map.of(
                        "temperature", 0.7,
                        "num_predict", 600
                )
        );

        try {

            OllamaResponse response = ollamaRestClient.post()
                    .uri("/api/chat")
                    .contentType(MediaType.APPLICATION_JSON)
                    .body(ollamaRequest)
                    .retrieve()
                    .body(OllamaResponse.class);

            if (response == null ||
                    response.message() == null ||
                    response.message().content() == null) {

                throw new IllegalStateException(
                        "Empty response received from Ollama"
                );
            }

            return response.message().content();

        } catch (Exception exception) {

            exception.printStackTrace();

            throw new ResponseStatusException(
                    HttpStatus.SERVICE_UNAVAILABLE,
                    "AI service is temporarily unavailable",
                    exception
            );
        }
    }

    // ==========================================
    // OLLAMA RESPONSE STRUCTURE
    // ==========================================

    public record OllamaResponse(
            OllamaMessage message
    ) {}

    public record OllamaMessage(
            String role,
            String content
    ) {}

    // ==========================================
    // REAL-TIME STREAMING RESPONSE
    // ==========================================

    public void streamResponse(
            Long sessionId,
            String message,
            Consumer<String> onChunk
    ) {

        if (message == null || message.isBlank()) {

            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Message cannot be empty"
            );
        }

        if (message.length() > 4000) {

            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Message is too long"
            );
        }

        if (onChunk == null) {

            throw new IllegalArgumentException(
                    "Streaming callback cannot be null"
            );
        }

        try {

            // Prepare Ollama messages
            List<Map<String, String>> messages = new ArrayList<>();

            messages.add(Map.of(
                    "role", "system",
                    "content", SYSTEM_PROMPT
            ));

            messages.add(Map.of(
                    "role", "user",
                    "content", message
            ));

            // Ollama streaming request
            Map<String, Object> requestBody = Map.of(
                    "model", model,
                    "messages", messages,
                    "stream", true,
                    "options", Map.of(
                            "temperature", 0.7,
                            "num_predict", 600
                    )
            );

            // Send request and read streaming response
            ollamaRestClient.post()
                    .uri("/api/chat")
                    .contentType(MediaType.APPLICATION_JSON)
                    .accept(MediaType.APPLICATION_NDJSON)
                    .body(requestBody)
                    .exchange((request, response) -> {

                        if (response.getStatusCode().isError()) {

                            throw new IllegalStateException(
                                    "Ollama returned HTTP "
                                            + response.getStatusCode()
                            );
                        }

                        try (BufferedReader reader =
                                     new BufferedReader(
                                             new InputStreamReader(
                                                     response.getBody(),
                                                     StandardCharsets.UTF_8
                                             )
                                     )) {

                            String line;

                            while ((line = reader.readLine()) != null) {

                                if (line.isBlank()) {
                                    continue;
                                }

                                JsonNode json =
                                        objectMapper.readTree(line);

                                // Extract response content
                                JsonNode content = json
                                        .path("message")
                                        .path("content");

                                if (!content.isMissingNode()
                                        && !content.isNull()) {

                                    String chunk = content.asText("");

                                    // IMPORTANT:
                                    // Do not trim the chunk.
                                    // Spaces between words must be preserved.
                                    if (!chunk.isEmpty()) {

                                        onChunk.accept(chunk);
                                    }
                                }

                                // Stop when Ollama finishes
                                if (json.path("done").asBoolean(false)) {
                                    break;
                                }
                            }
                        }

                        return null;
                    });

        } catch (Exception exception) {

            exception.printStackTrace();

            throw new ResponseStatusException(
                    HttpStatus.SERVICE_UNAVAILABLE,
                    "Error while streaming AI response",
                    exception
            );
        }
    }
}
