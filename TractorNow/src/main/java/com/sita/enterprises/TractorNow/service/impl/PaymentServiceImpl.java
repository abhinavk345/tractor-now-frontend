
package com.sita.enterprises.TractorNow.service.impl;

import com.sita.enterprises.TractorNow.entity.Booking;
import com.sita.enterprises.TractorNow.entity.Payment;
import com.sita.enterprises.TractorNow.entity.User;
import com.sita.enterprises.TractorNow.enums.BookingStatus;
import com.sita.enterprises.TractorNow.enums.PaymentMethod;
import com.sita.enterprises.TractorNow.enums.PaymentProvider;
import com.sita.enterprises.TractorNow.enums.PaymentStatus;
import com.sita.enterprises.TractorNow.repository.BookingRepository;
import com.sita.enterprises.TractorNow.repository.PaymentRepository;
import com.sita.enterprises.TractorNow.service.EmailService;
import com.sita.enterprises.TractorNow.service.NotificationService;
import com.sita.enterprises.TractorNow.service.PaymentHistoryService;
import com.sita.enterprises.TractorNow.service.PaymentService;

import lombok.RequiredArgsConstructor;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDateTime;
import java.util.HashMap;
import java.util.Locale;
import java.util.Map;

@Service
@RequiredArgsConstructor
@Transactional
public class PaymentServiceImpl implements PaymentService {

    private static final Logger log =
            LoggerFactory.getLogger(PaymentServiceImpl.class);

    private final PaymentRepository paymentRepository;
    private final BookingRepository bookingRepository;
    private final NotificationService notificationService;
    private final EmailService emailService;
    private final PaymentHistoryService historyService;

    @Override
    public Object createPayment(Long bookingId, PaymentMethod paymentMethod) {

        if (bookingId == null || paymentMethod == null) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Booking ID and payment method are required"
            );
        }

        Booking booking = bookingRepository.findById(bookingId)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Booking not found"
                ));

        if (booking.getStatus() == BookingStatus.CANCELLED) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "Cancelled booking cannot be paid"
            );
        }

        var existingPayment =
                paymentRepository.findByBookingId(bookingId);

        if (existingPayment.isPresent()) {

            Payment payment = existingPayment.get();

            if (payment.getPaymentMethod() == paymentMethod) {
                return toResponse(payment);
            }

            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "A payment already exists with method: "
                            + payment.getPaymentMethod()
            );
        }

        LocalDateTime now = LocalDateTime.now();

        Payment payment = Payment.builder()
                .booking(booking)
                .amount(booking.getTotalAmount())
                .paymentMethod(paymentMethod)
                .paymentProvider(PaymentProvider.MOCK)
                .currency("INR")
                .status(PaymentStatus.PENDING)
                .paymentDate(now)
                .updatedAt(now)
                .build();

        Payment saved = paymentRepository.save(payment);
        historyService.record(
                saved,
                null,
                PaymentStatus.PENDING,
                null,
                "Local test payment created"
        );

        log.info(
                "Local test payment created. Payment ID: {}, Booking ID: {}",
                saved.getId(),
                bookingId
        );

        return toResponse(saved);
    }

    @Override
    @Transactional(readOnly = true)
    public Object getPaymentById(Long id) {

        Payment payment = paymentRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Payment not found"
                ));

        return toResponse(payment);
    }

    @Override
    @Transactional(readOnly = true)
    public Object getPaymentByBooking(Long bookingId) {

        Payment payment = paymentRepository.findByBookingId(bookingId)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Payment not found for this booking"
                ));

        return toResponse(payment);
    }

    @Override
    public Object markSuccess(Long paymentId, String transactionId) {

        if (transactionId == null || transactionId.isBlank()) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Test transaction reference is required"
            );
        }

        Payment payment = paymentRepository.findById(paymentId)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Payment not found"
                ));

        if (payment.getStatus() == PaymentStatus.SUCCESS) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "Payment has already been verified"
            );
        }

        if (payment.getPaymentProvider() != PaymentProvider.MOCK) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "This operation is only available for local mock payments"
            );
        }

        payment.setStatus(PaymentStatus.SUCCESS);
        payment.setTransactionId(transactionId.trim());
        payment.setPaymentDate(LocalDateTime.now());
        payment.setUpdatedAt(LocalDateTime.now());

        Payment saved = paymentRepository.save(payment);

        Booking booking = saved.getBooking();
        User farmer = booking.getFarmer();

        User owner = booking.getOwner();

        if (owner == null && booking.getEquipment() != null) {
            owner = booking.getEquipment().getOwner();
        }

        if (farmer != null) {
            notificationService.create(
                    farmer.getId(),
                    "Test Payment Successful",
                    "Your local test payment for booking "
                            + booking.getBookingNumber()
                            + " was marked successful.",
                    "PAYMENT"
            );
        }

        if (owner != null &&
                farmer != null &&
                !owner.getId().equals(farmer.getId())) {

            notificationService.create(
                    owner.getId(),
                    "Test Payment Updated",
                    "The local test payment for booking "
                            + booking.getBookingNumber()
                            + " was marked successful.",
                    "PAYMENT"
            );
        }

        final User equipmentOwner = owner;

        afterCommit(() -> {

            String bookingNumber = booking.getBookingNumber();

            String amount = String.format(
                    Locale.US,
                    "INR %.2f",
                    saved.getAmount()
            );

            if (farmer != null && farmer.getEmail() != null) {
                emailService.sendPaymentSuccessEmail(
                        farmer.getEmail(),
                        farmer.getFullName(),
                        bookingNumber,
                        amount,
                        saved.getTransactionId()
                );
            }

            if (equipmentOwner != null &&
                    farmer != null &&
                    !equipmentOwner.getId().equals(farmer.getId()) &&
                    equipmentOwner.getEmail() != null) {

                emailService.sendPaymentSuccessEmail(
                        equipmentOwner.getEmail(),
                        equipmentOwner.getFullName(),
                        bookingNumber,
                        amount,
                        saved.getTransactionId()
                );
            }
        });

        log.info("Local test payment marked successful: {}", paymentId);

        return toResponse(saved);
    }

    @Override
    public Object markFailed(Long paymentId) {

        Payment payment = paymentRepository.findById(paymentId)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Payment not found"
                ));

        if (payment.getStatus() == PaymentStatus.SUCCESS) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "A successful payment cannot be marked as failed"
            );
        }

        PaymentStatus previousStatus = payment.getStatus();

        payment.setStatus(PaymentStatus.FAILED);
        payment.setUpdatedAt(LocalDateTime.now());

        Payment saved = paymentRepository.save(payment);


        payment.setUpdatedAt(LocalDateTime.now());
        historyService.record(
                saved,
                previousStatus,
                PaymentStatus.FAILED,
                null,
                "Payment marked failed"
        );
        return toResponse(saved);
    }

    private void afterCommit(Runnable action) {

        if (TransactionSynchronizationManager.isSynchronizationActive()) {

            TransactionSynchronizationManager.registerSynchronization(
                    new TransactionSynchronization() {
                        @Override
                        public void afterCommit() {
                            action.run();
                        }
                    }
            );

        } else {
            action.run();
        }
    }

    private Map<String, Object> toResponse(Payment payment) {

        Map<String, Object> response = new HashMap<>();

        response.put("id", payment.getId());
        response.put("bookingId", payment.getBooking().getId());
        response.put("amount", payment.getAmount());
        response.put("paymentMethod", payment.getPaymentMethod());
        response.put("paymentProvider", payment.getPaymentProvider());
        response.put("currency", payment.getCurrency());
        response.put("status", payment.getStatus());
        response.put("transactionId", payment.getTransactionId());
        response.put("providerReference", payment.getProviderReference());
        response.put("paymentDate", payment.getPaymentDate());
        response.put("updatedAt", payment.getUpdatedAt());

        return response;
    }
}
