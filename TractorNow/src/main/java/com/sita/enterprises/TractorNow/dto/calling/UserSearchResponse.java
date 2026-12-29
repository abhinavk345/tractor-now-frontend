package com.sita.enterprises.TractorNow.dto.calling;

import com.sita.enterprises.TractorNow.enums.UserRole;

public record UserSearchResponse(
        Long id,
        String fullName,
        UserRole role,
        String profileImage
) {}