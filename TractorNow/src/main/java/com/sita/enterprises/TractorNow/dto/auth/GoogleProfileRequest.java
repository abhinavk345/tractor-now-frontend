package com.sita.enterprises.TractorNow.dto.auth;

import com.sita.enterprises.TractorNow.enums.UserRole;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import lombok.Data;

@Data
public class GoogleProfileRequest {

    @NotBlank
    private String fullName;

    @NotBlank
    @Pattern(regexp = "^[6-9][0-9]{9}$")
    private String mobile;

    @NotNull
    private UserRole role;

    private String village;
    private String district;
    private String state;

    @Pattern(regexp = "^[0-9]{6}$")
    private String pincode;
}