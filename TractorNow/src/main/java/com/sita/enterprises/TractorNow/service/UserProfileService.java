package com.sita.enterprises.TractorNow.service;

import com.sita.enterprises.TractorNow.dto.UserProfileUpdateRequest;
import org.springframework.web.multipart.MultipartFile;

import java.util.Map;

public interface UserProfileService {

    Map<String, Object> getProfile(Long userId);

    String uploadProfileImage(Long userId, MultipartFile file);

    Map<String, Object> updateProfile(
        Long userId,
        UserProfileUpdateRequest request
    );

    Map<String, Object> getOwnerProfile(Long userId);

    Map<String, Object> updateOwnerProfile(
            Long userId,
            UserProfileUpdateRequest request
    );

    String uploadOwnerProfileImage(Long userId, MultipartFile file);
}