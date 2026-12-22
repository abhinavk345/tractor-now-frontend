package com.sita.enterprises.TractorNow.dto;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import lombok.Data;

@Data
public class UserProfileUpdateRequest {

    @NotBlank(message = "Full name is required")
    @Size(max = 100)
    private String fullName;

    @NotBlank(message = "Mobile number is required")
    @Pattern(
        regexp = "^[6-9][0-9]{9}$",
        message = "Enter a valid 10-digit mobile number"
    )
    private String mobile;

    @Email(message = "Enter a valid email address")
    private String email;

    private String village;
    private String district;
    private String state;

    @Pattern(
        regexp = "^[0-9]{6}$",
        message = "Enter a valid 6-digit pincode"
    )
    private String pincode;
}