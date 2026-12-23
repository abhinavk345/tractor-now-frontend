package com.sita.enterprises.TractorNow.dto;

public record AiChatResponse(
    Long sessionId,
    String reply,
    String status
) {}