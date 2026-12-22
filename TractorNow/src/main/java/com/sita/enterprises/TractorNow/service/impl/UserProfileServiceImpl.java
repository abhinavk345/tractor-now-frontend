package com.sita.enterprises.TractorNow.service.impl;

import com.sita.enterprises.TractorNow.dto.UserProfileUpdateRequest;
import com.sita.enterprises.TractorNow.entity.User;
import com.sita.enterprises.TractorNow.enums.UserRole;
import com.sita.enterprises.TractorNow.repository.UserRepository;
import com.sita.enterprises.TractorNow.service.UserProfileService;

import lombok.RequiredArgsConstructor;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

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
}