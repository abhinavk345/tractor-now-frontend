package com.sita.enterprises.TractorNow.service;

import com.sita.enterprises.TractorNow.dto.UserProfileUpdateRequest;

import java.util.Map;

public interface UserProfileService {

    Map<String, Object> getProfile(Long userId);

    Map<String, Object> updateProfile(
        Long userId,
        UserProfileUpdateRequest request
    );
}