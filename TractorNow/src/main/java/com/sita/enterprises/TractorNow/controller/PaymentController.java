
package com.sita.enterprises.TractorNow.controller;

import com.sita.enterprises.TractorNow.entity.Booking;
import com.sita.enterprises.TractorNow.enums.PaymentMethod;
import com.sita.enterprises.TractorNow.repository.BookingRepository;
import com.sita.enterprises.TractorNow.service.PaymentService;

import lombok.RequiredArgsConstructor;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.web.util.UriComponentsBuilder;

import java.util.HashMap;
import java.util.Map;

@RestController
@RequestMapping("/api/payments")
@RequiredArgsConstructor
public class PaymentController {

    private static final Logger log =
            LoggerFactory.getLogger(PaymentController.class);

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
                !authentication.isAuthenticated() ||
                authentication.getName() == null) {

            log.warn("Payment rejected: Authentication missing");

            throw new ResponseStatusException(
                    HttpStatus.UNAUTHORIZED,
                    "Authentication required"
            );
        }

        try {
            return Long.valueOf(authentication.getName());

        } catch (NumberFormatException exception) {

            log.error(
                    "Invalid authenticated user ID: {}",
                    authentication.getName()
            );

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

        log.info("========== PAYMENT REQUEST STARTED ==========");
        log.info("Booking ID: {}", bookingId);

        // 1. Authentication
        Long userId = getUserId(authentication);

        log.info("DEBUG 1: Authentication successful");
        log.info("Authenticated user ID: {}", userId);

        log.info(
                "Authenticated authorities: {}",
                authentication.getAuthorities().stream()
                        .map(GrantedAuthority::getAuthority)
                        .toList()
        );

        // 2. Request validation
        if (request == null || request.paymentMethod() == null) {

            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Payment method is required"
            );
        }

        PaymentMethod method = request.paymentMethod();

        log.info("Payment method: {}", method);
        log.info("DEBUG 2: Request validation passed");

        // 3. Find booking
        Booking booking = bookingRepository.findById(bookingId)
                .orElseThrow(() -> {
                    log.warn("Booking not found: {}", bookingId);

                    return new ResponseStatusException(
                            HttpStatus.NOT_FOUND,
                            "Booking not found"
                    );
                });

        log.info("DEBUG 3: Booking retrieved successfully");

        // 4. Ownership validation
        Long farmerId = booking.getFarmer() != null
                ? booking.getFarmer().getId()
                : null;

        Long ownerId = booking.getOwner() != null
                ? booking.getOwner().getId()
                : null;

        log.info("Authenticated user ID: {}", userId);
        log.info("Booking farmer ID: {}", farmerId);
        log.info("Booking owner ID: {}", ownerId);

        if (farmerId == null || !farmerId.equals(userId)) {

            log.warn(
                    "Payment ownership rejected. User ID: {}, Farmer ID: {}",
                    userId,
                    farmerId
            );

            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "You cannot pay for another user's booking"
            );
        }

        log.info("DEBUG 4: Booking ownership verified");

        // 5. Payment method validation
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

        log.info("DEBUG 5: Payment method validation passed");

        // 6. UPI configuration validation
        if (method == PaymentMethod.UPI &&
                (upiId == null || upiId.isBlank())) {

            log.error("UPI ID is not configured");

            throw new ResponseStatusException(
                    HttpStatus.SERVICE_UNAVAILABLE,
                    "UPI payment is not configured"
            );
        }

        log.info(
                "DEBUG 6: UPI configuration valid: {}",
                method != PaymentMethod.UPI ||
                        (upiId != null && !upiId.isBlank())
        );

        // 7. Create payment
        log.info("DEBUG 7: Calling PaymentService");

        Object paymentObject;

        try {

            paymentObject = paymentService.createPayment(
                    bookingId,
                    method
            );

            log.info("DEBUG 8: PaymentService returned successfully");

        } catch (ResponseStatusException exception) {

            log.error(
                    "PaymentService rejected request: {}",
                    exception.getReason()
            );

            throw exception;

        } catch (Exception exception) {

            log.error(
                    "PaymentService failed for booking {}",
                    bookingId,
                    exception
            );

            throw new ResponseStatusException(
                    HttpStatus.INTERNAL_SERVER_ERROR,
                    "Unable to create payment",
                    exception
            );
        }

        // 8. Validate service response
        if (!(paymentObject instanceof Map<?, ?> paymentMap)) {

            log.error(
                    "Unexpected PaymentService response: {}",
                    paymentObject
            );

            throw new ResponseStatusException(
                    HttpStatus.INTERNAL_SERVER_ERROR,
                    "Unexpected payment response"
            );
        }

        Map<String, Object> response = new HashMap<>();

        paymentMap.forEach((key, value) ->
                response.put(String.valueOf(key), value)
        );

        log.info("DEBUG 9: Payment response prepared");

        // 9. Generate UPI URI
        if (method == PaymentMethod.UPI) {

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

            log.info("DEBUG 10: UPI QR URI generated");
        }

        log.info(
                "PAYMENT SUCCESS: Booking ID {}, User ID {}",
                bookingId,
                userId
        );

        log.info("========== PAYMENT REQUEST COMPLETED ==========");

        return ResponseEntity
                .status(HttpStatus.CREATED)
                .body(response);
    }

    // Admin-only payment verification
    @PostMapping("/{paymentId}/verify")
    public ResponseEntity<?> verifyPayment(
            @PathVariable Long paymentId,
            @RequestBody Map<String, String> request,
            Authentication authentication
    ) {

        boolean isAdmin = authentication != null &&
                authentication.isAuthenticated() &&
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

        String transactionId = request != null
                ? request.get("transactionId")
                : null;

        if (transactionId == null || transactionId.isBlank()) {

            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Transaction ID is required"
            );
        }

        return ResponseEntity.ok(
                paymentService.markSuccess(
                        paymentId,
                        transactionId
                )
        );
    }
}
