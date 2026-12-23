package com.sita.enterprises.TractorNow.dto;

import java.util.List;

public record AiChatRequest(
    Long sessionId,
    String message,
    List<ChatMessage> history
) {}