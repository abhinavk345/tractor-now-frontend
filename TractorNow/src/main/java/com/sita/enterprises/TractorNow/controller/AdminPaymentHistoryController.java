
package com.sita.enterprises.TractorNow.controller;

import com.sita.enterprises.TractorNow.entity.Payment;
import com.sita.enterprises.TractorNow.entity.PaymentStatusHistory;
import com.sita.enterprises.TractorNow.repository.PaymentRepository;
import com.sita.enterprises.TractorNow.repository.PaymentStatusHistoryRepository;

import lombok.RequiredArgsConstructor;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.util.LinkedHashMap;
import java.util.Map;

@RestController
@RequestMapping("/api/admin/payments")
@RequiredArgsConstructor
public class AdminPaymentHistoryController {

    private final PaymentRepository paymentRepository;
    private final PaymentStatusHistoryRepository historyRepository;

    private void requireAdmin(Authentication authentication) {

        boolean isAdmin = authentication != null
                && authentication.isAuthenticated()
                && authentication.getAuthorities().stream()
                .anyMatch(a ->
                        "ROLE_ADMIN".equals(a.getAuthority())
                );

        if (!isAdmin) {
            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "Administrator access required"
            );
        }
    }

    @GetMapping
    @Transactional(readOnly = true)
    public ResponseEntity<?> getAllPayments(
            Authentication authentication
    ) {

        requireAdmin(authentication);

        return ResponseEntity.ok(
                paymentRepository.findAll()
                        .stream()
                        .map(this::paymentResponse)
                        .toList()
        );
    }

    @GetMapping("/{paymentId}/history")
    @Transactional(readOnly = true)
    public ResponseEntity<?> getPaymentHistory(
            @PathVariable Long paymentId,
            Authentication authentication
    ) {

        requireAdmin(authentication);

        if (!paymentRepository.existsById(paymentId)) {
            throw new ResponseStatusException(
                    HttpStatus.NOT_FOUND,
                    "Payment not found"
            );
        }

        return ResponseEntity.ok(
                historyRepository
                        .findByPaymentIdOrderByChangedAtDesc(paymentId)
                        .stream()
                        .map(this::historyResponse)
                        .toList()
        );
    }

    private Map<String, Object> paymentResponse(Payment payment) {

        Map<String, Object> result = new LinkedHashMap<>();

        result.put("id", payment.getId());
        result.put("bookingId", payment.getBooking().getId());
        result.put("bookingNumber",
                payment.getBooking().getBookingNumber());
        result.put("amount", payment.getAmount());
        result.put("currency", payment.getCurrency());
        result.put("paymentMethod", payment.getPaymentMethod());
        result.put("paymentProvider", payment.getPaymentProvider());
        result.put("status", payment.getStatus());
        result.put("transactionId", payment.getTransactionId());
        result.put("paymentDate", payment.getPaymentDate());
        result.put("updatedAt", payment.getUpdatedAt());

        if (payment.getBooking().getFarmer() != null) {
            result.put(
                    "farmerName",
                    payment.getBooking().getFarmer().getFullName()
            );
        }

        if (payment.getBooking().getEquipment() != null) {
            result.put(
                    "equipmentName",
                    payment.getBooking().getEquipment().getName()
            );
        }

        return result;
    }

    private Map<String, Object> historyResponse(
            PaymentStatusHistory history
    ) {

        Map<String, Object> result = new LinkedHashMap<>();

        result.put("id", history.getId());
        result.put("paymentId", history.getPayment().getId());
        result.put("previousStatus", history.getPreviousStatus());
        result.put("newStatus", history.getNewStatus());
        result.put("changedBy", history.getChangedBy());
        result.put("remarks", history.getRemarks());
        result.put("changedAt", history.getChangedAt());

        return result;
    }
}
