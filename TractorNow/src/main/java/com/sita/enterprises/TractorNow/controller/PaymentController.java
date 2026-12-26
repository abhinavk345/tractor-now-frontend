package com.sita.enterprises.TractorNow.controller;

import com.sita.enterprises.TractorNow.entity.Booking;
import com.sita.enterprises.TractorNow.enums.PaymentMethod;
import com.sita.enterprises.TractorNow.repository.BookingRepository;
import com.sita.enterprises.TractorNow.service.PaymentService;

import lombok.RequiredArgsConstructor;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import org.springframework.security.core.Authentication;

import org.springframework.web.util.UriComponentsBuilder;

import java.util.HashMap;
import java.util.Map;

@RestController
@RequestMapping("/api/payments")
@RequiredArgsConstructor
public class PaymentController {

    private final PaymentService paymentService;
    private final BookingRepository bookingRepository;

    @Value("${app.payment.upi-id:}")
    private String upiId;

    @Value("${app.payment.payee-name:TractorNow}")
    private String payeeName;

    @Value("${app.payment.currency:INR}")
    private String currency;

    public record PaymentCreateRequest(
            PaymentMethod paymentMethod
    ) {}

    private Long getUserId(Authentication authentication) {

        if (authentication == null ||
                authentication.getName() == null) {
            throw new ResponseStatusException(
                    HttpStatus.UNAUTHORIZED,
                    "Authentication required"
            );
        }

        try {
            return Long.valueOf(authentication.getName());
        } catch (NumberFormatException exception) {
            throw new ResponseStatusException(
                    HttpStatus.UNAUTHORIZED,
                    "Invalid authenticated user"
            );
        }
    }

    @PostMapping("/booking/{bookingId}")
    public ResponseEntity<?> createPayment(
            @PathVariable Long bookingId,
            @RequestBody PaymentCreateRequest request,
            Authentication authentication
    ) {
        Long userId = getUserId(authentication);

        if (request == null || request.paymentMethod() == null) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Payment method is required"
            );
        }

        Booking booking = bookingRepository.findById(bookingId)
                .orElseThrow(() ->
                        new ResponseStatusException(
                                HttpStatus.NOT_FOUND,
                                "Booking not found"
                        )
                );

        if (booking.getFarmer() == null ||
                !booking.getFarmer().getId().equals(userId)) {
            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "You cannot pay for another user's booking"
            );
        }

        PaymentMethod method = request.paymentMethod();

        if (method == PaymentMethod.CARD ||
                method == PaymentMethod.NET_BANKING) {
            throw new ResponseStatusException(
                    HttpStatus.NOT_IMPLEMENTED,
                    "Card and net banking payments are not configured"
            );
        }

        if (method != PaymentMethod.UPI &&
                method != PaymentMethod.PAY_AT_SERVICE) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Unsupported payment method"
            );
        }

        if (method == PaymentMethod.UPI &&
                (upiId == null || upiId.isBlank())) {
            throw new ResponseStatusException(
                    HttpStatus.SERVICE_UNAVAILABLE,
                    "UPI payment is not configured"
            );
        }

        Object paymentObject = paymentService.createPayment(
                bookingId,
                method
        );

        if (!(paymentObject instanceof Map<?, ?> paymentMap)) {
            throw new ResponseStatusException(
                    HttpStatus.INTERNAL_SERVER_ERROR,
                    "Unexpected payment response"
            );
        }

        Map<String, Object> response = new HashMap<>();

        paymentMap.forEach((key, value) ->
                response.put(String.valueOf(key), value)
        );

        if (method == PaymentMethod.UPI) {

            if (upiId == null || upiId.isBlank()) {
                throw new ResponseStatusException(
                        HttpStatus.SERVICE_UNAVAILABLE,
                        "UPI payment is not configured"
                );
            }

            String upiUri = UriComponentsBuilder
                    .fromUriString("upi://pay")
                    .queryParam("pa", upiId)
                    .queryParam("pn", payeeName)
                    .queryParam("am", booking.getTotalAmount())
                    .queryParam("cu", currency)
                    .queryParam(
                            "tn",
                            "TractorNow Booking " + bookingId
                    )
                    .build()
                    .encode()
                    .toUriString();

            response.put("upiUri", upiUri);
        }

        return ResponseEntity.status(HttpStatus.CREATED)
                .body(response);
    }

    @PostMapping("/{paymentId}/verify")
    public ResponseEntity<?> verifyPayment(
            @PathVariable Long paymentId,
            @RequestBody Map<String, String> request,
            Authentication authentication
    ) {
        boolean isAdmin = authentication != null &&
                authentication.getAuthorities().stream()
                        .anyMatch(authority ->
                                "ROLE_ADMIN".equals(
                                        authority.getAuthority()
                                )
                        );

        if (!isAdmin) {
            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "Only an administrator can verify payments"
            );
        }

        String transactionId = request.get("transactionId");

        if (transactionId == null || transactionId.isBlank()) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Transaction ID is required"
            );
        }

        return ResponseEntity.ok(
                paymentService.markSuccess(paymentId, transactionId)
        );
    }
}