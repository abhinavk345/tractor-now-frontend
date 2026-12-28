
package com.sita.enterprises.TractorNow.controller;

import com.sita.enterprises.TractorNow.dto.UserProfileUpdateRequest;
import com.sita.enterprises.TractorNow.service.UserProfileService;

import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;

import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.util.HashMap;
import java.util.Map;

@RestController
@RequestMapping("/api/users")
@RequiredArgsConstructor
@CrossOrigin(
        origins = {
                "http://localhost:5173",
                "http://192.168.1.6:5173"
        },
        allowCredentials = "true"
)
public class UserProfileController {

    private final UserProfileService userProfileService;

    // GET FARMER PROFILE
    @GetMapping("/{userId}/profile")
    public ResponseEntity<?> getProfile(
            @PathVariable Long userId) {

        Map<String, Object> response = new HashMap<>();

        response.put("success", true);
        response.put("message", "Profile fetched successfully");
        response.put("data", userProfileService.getProfile(userId));

        return ResponseEntity.ok(response);
    }

    // GET OWNER PROFILE
    @GetMapping("/{userId}/owner-profile")
    public ResponseEntity<?> getOwnerProfile(
            @PathVariable Long userId) {

        Map<String, Object> response = new HashMap<>();

        response.put("success", true);
        response.put(
                "message",
                "Owner profile fetched successfully"
        );
        response.put(
                "data",
                userProfileService.getOwnerProfile(userId)
        );

        return ResponseEntity.ok(response);
    }

    // UPDATE FARMER PROFILE
    @PutMapping("/{userId}/profile")
    public ResponseEntity<?> updateProfile(
            @PathVariable Long userId,
            @Valid @RequestBody UserProfileUpdateRequest request) {

        Map<String, Object> response = new HashMap<>();

        response.put("success", true);
        response.put("message", "Profile updated successfully");
        response.put(
                "data",
                userProfileService.updateProfile(userId, request)
        );

        return ResponseEntity.ok(response);
    }

    // UPLOAD FARMER PROFILE IMAGE
    @PutMapping(
            value = "/{userId}/profile-image",
            consumes = MediaType.MULTIPART_FORM_DATA_VALUE
    )
    public ResponseEntity<?> uploadProfileImage(
            @PathVariable Long userId,
            @RequestParam("file") MultipartFile file) {

        String image =
                userProfileService.uploadProfileImage(userId, file);

        return ResponseEntity.ok(
                Map.of(
                        "success", true,
                        "message", "Profile photo updated successfully.",
                        "profileImage", image
                )
        );
    }
}
