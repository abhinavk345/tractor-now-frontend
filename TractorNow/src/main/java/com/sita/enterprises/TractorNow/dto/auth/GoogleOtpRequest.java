package com.sita.enterprises.TractorNow.dto.auth;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;

public record GoogleOtpRequest(

    @NotBlank
    @Pattern(regexp = "^[0-9]{6}$")
    String otp

) {}