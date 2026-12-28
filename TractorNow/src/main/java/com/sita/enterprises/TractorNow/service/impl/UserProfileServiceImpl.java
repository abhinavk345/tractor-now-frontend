package com.sita.enterprises.TractorNow.service.impl;

import com.sita.enterprises.TractorNow.dto.UserProfileUpdateRequest;
import com.sita.enterprises.TractorNow.entity.User;
import com.sita.enterprises.TractorNow.enums.UserRole;
import com.sita.enterprises.TractorNow.repository.UserRepository;
import com.sita.enterprises.TractorNow.service.UserProfileService;
import org.springframework.web.multipart.MultipartFile;
import java.io.IOException;
import java.util.Base64;
import org.springframework.transaction.annotation.Transactional;

import lombok.RequiredArgsConstructor;

import org.springframework.stereotype.Service;

import java.util.HashMap;
import java.util.Map;

@Service
@RequiredArgsConstructor
@Transactional
public class UserProfileServiceImpl implements UserProfileService {

    private final UserRepository userRepository;

    @Override
    @Transactional(readOnly = true)
    public Map<String, Object> getProfile(Long userId) {

        User user = findUser(userId);

        if (user.getRole() != UserRole.FARMER) {
            throw new RuntimeException(
                "This profile endpoint is only for farmers"
            );
        }

        return toResponse(user);
    }

    @Override
    @Transactional
    public String uploadProfileImage(Long userId, MultipartFile file) {

        if (file == null || file.isEmpty()) {
            throw new IllegalArgumentException("Please select an image.");
        }

        // Maximum image size: 5 MB
        if (file.getSize() > 5 * 1024 * 1024) {
            throw new IllegalArgumentException(
                    "Image size must not exceed 5 MB."
            );
        }

        String contentType = file.getContentType();

        if (contentType == null ||
                !(contentType.equals("image/jpeg") ||
                        contentType.equals("image/png") ||
                        contentType.equals("image/webp"))) {

            throw new IllegalArgumentException(
                    "Only JPG, PNG and WEBP images are allowed."
            );
        }

        User user = userRepository.findById(userId)
                .orElseThrow(() ->
                        new IllegalArgumentException("User not found.")
                );

        if (user.getRole() != UserRole.FARMER) {
            throw new IllegalArgumentException(
                    "Only farmers can update this profile."
            );
        }

        try {
            String base64 = Base64.getEncoder()
                    .encodeToString(file.getBytes());

            String imageData =
                    "data:" + contentType + ";base64," + base64;

            user.setProfileImage(imageData);

            userRepository.save(user);

            return imageData;

        } catch (IOException e) {
            throw new RuntimeException(
                    "Unable to upload profile image.", e
            );
        }
    }

    @Override
    public Map<String, Object> updateProfile(
            Long userId,
            UserProfileUpdateRequest request) {

        User user = findUser(userId);

        if (user.getRole() != UserRole.FARMER) {
            throw new RuntimeException(
                "This profile endpoint is only for farmers"
            );
        }

        String fullName = request.getFullName().trim();
        String mobile = request.getMobile().trim();

        if (userRepository.existsByMobileAndIdNot(
                mobile, userId)) {

            throw new RuntimeException(
                "Mobile number is already registered"
            );
        }

        user.setFullName(fullName);
        user.setMobile(mobile);

        user.setEmail(
            request.getEmail() == null
                ? null
                : request.getEmail().trim()
        );

        user.setVillage(request.getVillage());
        user.setDistrict(request.getDistrict());
        user.setState(request.getState());
        user.setPincode(request.getPincode());

        User savedUser = userRepository.save(user);

        return toResponse(savedUser);
    }

    private User findUser(Long userId) {

        return userRepository.findById(userId)
            .orElseThrow(() ->
                new RuntimeException("User not found")
            );
    }

    private Map<String, Object> toResponse(User user) {

        Map<String, Object> response = new HashMap<>();

        response.put("id", user.getId());
        response.put("fullName", user.getFullName());
        response.put("mobile", user.getMobile());
        response.put("email", user.getEmail());
        response.put("role", user.getRole());

        response.put("village", user.getVillage());
        response.put("district", user.getDistrict());
        response.put("state", user.getState());
        response.put("pincode", user.getPincode());

        response.put("profileImage", user.getProfileImage());

        response.put("mobileVerified", user.getMobileVerified());
        response.put("emailVerified", user.getEmailVerified());

        response.put("createdAt", user.getCreatedAt());
        response.put("updatedAt", user.getUpdatedAt());

        return response;
    }

    @Override
    @Transactional(readOnly = true)
    public Map<String, Object> getOwnerProfile(Long userId) {
        User user = findUser(userId);
        validateOwner(user);
        System.out.println("========== OWNER PROFILE DEBUG ==========");
        System.out.println("Requested user ID: " + userId);


        System.out.println("User found: " + user.getId());
        System.out.println("User role: " + user.getRole());

        validateOwner(user);

        System.out.println("Owner validation successful");

        Map<String, Object> response = toResponse(user);

        System.out.println("Owner profile response created");
        System.out.println("==========================================");
        return toResponse(user);
    }

    @Override
    public Map<String, Object> updateOwnerProfile(
            Long userId,
            UserProfileUpdateRequest request) {

        User user = findUser(userId);
        validateOwner(user);

        String fullName = request.getFullName().trim();
        String mobile = request.getMobile().trim();

        if (userRepository.existsByMobileAndIdNot(mobile, userId)) {
            throw new IllegalArgumentException(
                    "Mobile number is already registered"
            );
        }

        if (request.getEmail() != null &&
                userRepository.existsByEmailAndIdNot(
                        request.getEmail().trim(), userId)) {
            throw new IllegalArgumentException(
                    "Email address is already registered"
            );
        }

        user.setFullName(fullName);
        user.setMobile(mobile);

        if (request.getEmail() != null) {
            user.setEmail(request.getEmail().trim());
        }

        user.setVillage(request.getVillage());
        user.setDistrict(request.getDistrict());
        user.setState(request.getState());
        user.setPincode(request.getPincode());

        if (request.getEmail() != null &&
                !request.getEmail().trim().equalsIgnoreCase(
                        user.getEmail() == null ? "" : user.getEmail())) {
            user.setEmailVerified(false);
        }

        return toResponse(userRepository.save(user));
    }

    @Override
    public String uploadOwnerProfileImage(
            Long userId,
            MultipartFile file) {

        User user = findUser(userId);
        validateOwner(user);

        if (file == null || file.isEmpty()) {
            throw new IllegalArgumentException("Please select an image.");
        }

        if (file.getSize() > 5 * 1024 * 1024) {
            throw new IllegalArgumentException(
                    "Image size must not exceed 5 MB."
            );
        }

        String contentType = file.getContentType();

        if (contentType == null ||
                !(contentType.equals("image/jpeg") ||
                        contentType.equals("image/png") ||
                        contentType.equals("image/webp"))) {
            throw new IllegalArgumentException(
                    "Only JPG, PNG and WEBP images are allowed."
            );
        }

        try {
            String base64 = Base64.getEncoder()
                    .encodeToString(file.getBytes());

            String imageData =
                    "data:" + contentType + ";base64," + base64;

            user.setProfileImage(imageData);
            userRepository.save(user);

            return imageData;

        } catch (IOException e) {
            throw new RuntimeException(
                    "Unable to upload profile image.", e
            );
        }
    }

    private void validateOwner(User user) {
        if (user.getRole() != UserRole.EQUIPMENT_OWNER) {
            throw new IllegalArgumentException(
                    "This profile is only available to equipment owners."
            );
        }
    }

}