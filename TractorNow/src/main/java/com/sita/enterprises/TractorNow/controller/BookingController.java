package com.sita.enterprises.TractorNow.controller;

import com.sita.enterprises.TractorNow.dto.booking.BookingRequest;
import com.sita.enterprises.TractorNow.service.BookingService;

import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api/bookings")
@RequiredArgsConstructor
public class BookingController {

    private final BookingService bookingService;

    private Long getLoggedInUserId(Authentication authentication) {

        if (authentication == null ||
                authentication.getName() == null) {

            throw new ResponseStatusException(
                    HttpStatus.UNAUTHORIZED,
                    "Authentication required"
            );
        }

        try {
            return Long.valueOf(authentication.getName());

        } catch (NumberFormatException ex) {

            throw new ResponseStatusException(
                    HttpStatus.UNAUTHORIZED,
                    "Invalid authenticated user ID"
            );
        }
    }

    @PostMapping
    public ResponseEntity<?> create(
            @Valid @RequestBody BookingRequest request,
            Authentication authentication
    ) {
        // Never trust farmerId supplied by the frontend.
        request.setFarmerId(getLoggedInUserId(authentication));

        return ResponseEntity
                .status(HttpStatus.CREATED)
                .body(bookingService.create(request));
    }

    @GetMapping("/{id}")
    public ResponseEntity<?> getById(
            @PathVariable Long id
    ) {
        return ResponseEntity.ok(
                bookingService.getById(id)
        );
    }

    @GetMapping("/farmer/{farmerId}")
    public ResponseEntity<?> farmerBookings(
            @PathVariable Long farmerId,
            Authentication authentication
    ) {
        Long loggedInUserId = getLoggedInUserId(authentication);

        if (!loggedInUserId.equals(farmerId)) {
            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "You cannot view another farmer's bookings"
            );
        }

        return ResponseEntity.ok(
                bookingService.getFarmerBookings(loggedInUserId)
        );
    }

    @GetMapping("/owner/me")
    public ResponseEntity<?> ownerBookings(
            Authentication authentication
    ) {
        Long ownerId = getLoggedInUserId(authentication);

        return ResponseEntity.ok(
                bookingService.getOwnerBookings(ownerId)
        );
    }

    @PutMapping("/{id}/confirm")
    public ResponseEntity<?> confirm(
            @PathVariable Long id,
            Authentication authentication
    ) {
        Long ownerId = getLoggedInUserId(authentication);

        return ResponseEntity.ok(
                bookingService.confirm(id, ownerId)
        );
    }

    @PutMapping("/{id}/cancel")
    public ResponseEntity<?> cancel(
            @PathVariable Long id,
            Authentication authentication
    ) {
        Long ownerId = getLoggedInUserId(authentication);

        return ResponseEntity.ok(
                bookingService.cancel(id, ownerId)
        );
    }

    @PutMapping("/{id}/ongoing")
    public ResponseEntity<?> ongoing(
            @PathVariable Long id,
            Authentication authentication
    ) {
        Long ownerId = getLoggedInUserId(authentication);

        return ResponseEntity.ok(
                bookingService.ongoing(id, ownerId)
        );
    }

    @PutMapping("/{id}/complete")
    public ResponseEntity<?> complete(
            @PathVariable Long id,
            Authentication authentication
    ) {
        Long ownerId = getLoggedInUserId(authentication);

        return ResponseEntity.ok(
                bookingService.complete(id, ownerId)
        );
    }
}