package com.sita.enterprises.TractorNow.controller;

import com.sita.enterprises.TractorNow.dto.UserProfileUpdateRequest;
import com.sita.enterprises.TractorNow.service.UserProfileService;

import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;

import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.util.Map;

@RestController
@RequestMapping("/api/owner/profile")
@RequiredArgsConstructor
public class OwnerProfileController {

    private final UserProfileService userProfileService;

    private Long getCurrentOwnerId(Authentication authentication) {
        if (authentication == null ||
                authentication.getName() == null) {
            throw new IllegalStateException("User is not authenticated");
        }

        return Long.parseLong(authentication.getName());
    }

    @GetMapping
    public ResponseEntity<?> getProfile(Authentication authentication) {
        Long ownerId = getCurrentOwnerId(authentication);

        return ResponseEntity.ok(
            Map.of(
                "success", true,
                "message", "Owner profile fetched successfully",
                "data", userProfileService.getOwnerProfile(ownerId)
            )
        );
    }


    @PutMapping
    public ResponseEntity<?> updateProfile(
            Authentication authentication,
            @Valid @RequestBody UserProfileUpdateRequest request) {

        Long ownerId = getCurrentOwnerId(authentication);

        return ResponseEntity.ok(
            Map.of(
                "success", true,
                "message", "Owner profile updated successfully",
                "data", userProfileService.updateOwnerProfile(
                    ownerId, request
                )
            )
        );
    }

    @PutMapping(
        value = "/image",
        consumes = MediaType.MULTIPART_FORM_DATA_VALUE
    )
    public ResponseEntity<?> uploadProfileImage(
            Authentication authentication,
            @RequestParam("file") MultipartFile file) {

        Long ownerId = getCurrentOwnerId(authentication);

        String image =
            userProfileService.uploadOwnerProfileImage(ownerId, file);

        return ResponseEntity.ok(
            Map.of(
                "success", true,
                "message", "Profile photo updated successfully",
                "profileImage", image
            )
        );
    }
}