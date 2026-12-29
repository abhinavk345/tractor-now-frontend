package com.sita.enterprises.TractorNow.controller;

import com.sita.enterprises.TractorNow.dto.calling.UserSearchResponse;
import com.sita.enterprises.TractorNow.enums.UserRole;
import com.sita.enterprises.TractorNow.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.PageRequest;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.security.Principal;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/users")
@RequiredArgsConstructor
public class UserSearchController {

    private final UserRepository userRepository;

    @GetMapping("/search")
    public ResponseEntity<?> searchUsers(
            @RequestParam(defaultValue = "") String q,
            @RequestParam(required = false) String role,
            Principal principal
    ) {
        if (principal == null) {
            return ResponseEntity.status(401).body(
                    Map.of("success", false, "message", "Unauthorized")
            );
        }

        if (q.trim().length() < 2) {
            return ResponseEntity.ok(Map.of(
                    "success", true,
                    "data", List.of()
            ));
        }

        try {
            Long currentUserId = Long.valueOf(principal.getName());

            UserRole userRole = role == null || role.isBlank()
                    ? null
                    : UserRole.valueOf(role.toUpperCase());

            List<UserSearchResponse> users =
                    userRepository.searchUsers(
                            q.trim(),
                            currentUserId,
                            userRole,
                            PageRequest.of(0, 20)
                    );

            return ResponseEntity.ok(Map.of(
                    "success", true,
                    "data", users
            ));

        } catch (IllegalArgumentException e) {
            return ResponseEntity.badRequest().body(Map.of(
                    "success", false,
                    "message", "Invalid role"
            ));
        }
    }
}