package com.sita.enterprises.TractorNow.controller;

import com.sita.enterprises.TractorNow.service.OwnerDashboardService;
import lombok.RequiredArgsConstructor;

import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/owner")
@RequiredArgsConstructor
public class OwnerEarningsController {

    private final OwnerDashboardService ownerDashboardService;

    @GetMapping("/earnings")
    public ResponseEntity<?> getEarnings(
            Authentication authentication
    ) {

        if (authentication == null
                || authentication.getName() == null) {
            return ResponseEntity.status(401)
                    .body("Authentication required");
        }

        try {
            Long ownerId = Long.parseLong(authentication.getName());

            return ResponseEntity.ok(
                    ownerDashboardService.getEarnings(ownerId)
            );

        } catch (NumberFormatException ex) {
            return ResponseEntity.status(401)
                    .body("Invalid authenticated user");
        }
    }
}