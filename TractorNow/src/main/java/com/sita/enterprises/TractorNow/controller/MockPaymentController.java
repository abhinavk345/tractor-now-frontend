
package com.sita.enterprises.TractorNow.controller;

import com.sita.enterprises.TractorNow.entity.Booking;
import com.sita.enterprises.TractorNow.entity.Payment;
import com.sita.enterprises.TractorNow.entity.User;
import com.sita.enterprises.TractorNow.enums.PaymentStatus;
import com.sita.enterprises.TractorNow.repository.BookingRepository;
import com.sita.enterprises.TractorNow.repository.PaymentRepository;

import lombok.RequiredArgsConstructor;

import org.springframework.context.annotation.Profile;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDateTime;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.UUID;

@RestController
@RequestMapping("/api/payments/mock")
@RequiredArgsConstructor
@Profile("dev")
public class MockPaymentController {

    private final PaymentRepository paymentRepository;
    private final BookingRepository bookingRepository;

    private Long currentUserId(Authentication authentication) {
        if (authentication == null ||
                !authentication.isAuthenticated()) {
            throw new ResponseStatusException(
                    HttpStatus.UNAUTHORIZED,
                    "Login required"
            );
        }

        try {
            return Long.valueOf(authentication.getName());
        } catch (NumberFormatException ex) {
            throw new ResponseStatusException(
                    HttpStatus.UNAUTHORIZED,
                    "Invalid login session"
            );
        }
    }

    private Booking getBooking(Long bookingId) {
        return bookingRepository.findById(bookingId)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Booking not found"
                ));
    }

    private boolean isFarmer(Booking booking, Long userId) {
        return booking.getFarmer() != null &&
                userId.equals(booking.getFarmer().getId());
    }

    private boolean isOwner(Booking booking, Long userId) {
        User owner = booking.getOwner();

        if (owner == null && booking.getEquipment() != null) {
            owner = booking.getEquipment().getOwner();
        }

        return owner != null && userId.equals(owner.getId());
    }

    private Map<String, Object> paymentResponse(Payment payment) {
        Map<String, Object> result = new LinkedHashMap<>();

        result.put("id", payment.getId());
        result.put("bookingId", payment.getBooking().getId());
        result.put("amount", payment.getAmount());
        result.put("paymentMethod", payment.getPaymentMethod());
        result.put("status", payment.getStatus());
        result.put("transactionId", payment.getTransactionId());
        result.put("paymentDate", payment.getPaymentDate());
        result.put("testMode", true);

        return result;
    }

    /*
     * Farmer and owner can read the payment status
     * for their own booking.
     */
    @GetMapping("/booking/{bookingId}")
    @Transactional(readOnly = true)
    public ResponseEntity<?> getBookingPayment(
            @PathVariable Long bookingId,
            Authentication authentication
    ) {
        Long userId = currentUserId(authentication);
        Booking booking = getBooking(bookingId);

        if (!isFarmer(booking, userId) &&
                !isOwner(booking, userId)) {
            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "You cannot view this payment"
            );
        }

        Payment payment = paymentRepository.findByBookingId(bookingId)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Payment not found for this booking"
                ));

        return ResponseEntity.ok(paymentResponse(payment));
    }

    /*
     * Local development simulation only.
     * It does not verify or receive real money.
     */
    @PostMapping("/{paymentId}/simulate-success")
    @Transactional
    public ResponseEntity<?> simulateSuccess(
            @PathVariable Long paymentId,
            Authentication authentication
    ) {
        Long userId = currentUserId(authentication);

        Payment payment = paymentRepository.findById(paymentId)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Payment not found"
                ));

        Booking booking = payment.getBooking();

        if (!isFarmer(booking, userId)) {
            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "Only the farmer who created this booking can run its test"
            );
        }

        if (payment.getStatus() == PaymentStatus.SUCCESS) {
            return ResponseEntity.ok(paymentResponse(payment));
        }

        if (payment.getStatus() != PaymentStatus.PENDING) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "Only pending test payments can be completed"
            );
        }

        payment.setStatus(PaymentStatus.SUCCESS);
        payment.setTransactionId(
                "MOCK-" + UUID.randomUUID()
                        .toString()
                        .replace("-", "")
                        .substring(0, 12)
                        .toUpperCase()
        );
        payment.setPaymentDate(LocalDateTime.now());

        Payment saved = paymentRepository.save(payment);

        return ResponseEntity.ok(paymentResponse(saved));
    }
}
