package com.sita.enterprises.TractorNow.dto.auth;

import jakarta.validation.constraints.NotNull;

public record GoogleEmailOtpRequest(
    @NotNull Long userId
) {}