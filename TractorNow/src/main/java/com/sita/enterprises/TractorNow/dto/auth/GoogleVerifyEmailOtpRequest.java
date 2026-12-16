package com.sita.enterprises.TractorNow.dto.auth;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;

public record GoogleVerifyEmailOtpRequest(
    @NotNull Long userId,

    @Pattern(regexp = "^[0-9]{6}$")
    String otp
) {}