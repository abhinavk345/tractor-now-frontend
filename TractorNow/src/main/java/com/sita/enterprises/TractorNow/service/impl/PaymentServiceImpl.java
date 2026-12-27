
package com.sita.enterprises.TractorNow.service.impl;

import com.sita.enterprises.TractorNow.entity.Booking;
import com.sita.enterprises.TractorNow.entity.Payment;
import com.sita.enterprises.TractorNow.enums.BookingStatus;
import com.sita.enterprises.TractorNow.enums.PaymentMethod;
import com.sita.enterprises.TractorNow.enums.PaymentStatus;
import com.sita.enterprises.TractorNow.repository.BookingRepository;
import com.sita.enterprises.TractorNow.repository.PaymentRepository;
import com.sita.enterprises.TractorNow.service.PaymentService;

import lombok.RequiredArgsConstructor;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDateTime;
import java.util.HashMap;
import java.util.Map;

@Service
@RequiredArgsConstructor
@Transactional
public class PaymentServiceImpl implements PaymentService {

    private static final Logger log =
            LoggerFactory.getLogger(PaymentServiceImpl.class);

    private final PaymentRepository paymentRepository;
    private final BookingRepository bookingRepository;

    @Override
    public Object createPayment(
            Long bookingId,
            PaymentMethod paymentMethod
    ) {

        log.info("Creating payment for booking: {}", bookingId);
        log.info("Payment method: {}", paymentMethod);

        if (bookingId == null || paymentMethod == null) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Booking ID and payment method are required"
            );
        }

        Booking booking = bookingRepository.findById(bookingId)
                .orElseThrow(() ->
                        new ResponseStatusException(
                                HttpStatus.NOT_FOUND,
                                "Booking not found"
                        )
                );

        if (booking.getStatus() == BookingStatus.CANCELLED) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "Cancelled booking cannot be paid"
            );
        }

        // Check whether a payment already exists.
        var existingPayment =
                paymentRepository.findByBookingId(bookingId);

        if (existingPayment.isPresent()) {

            Payment payment = existingPayment.get();

            // Do not create duplicate payment records.
            // Return the existing payment when the method matches.
            if (payment.getPaymentMethod() == paymentMethod) {

                log.info(
                        "Existing payment returned. Payment ID: {}",
                        payment.getId()
                );

                return toResponse(payment);
            }

            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "A payment already exists with method: "
                            + payment.getPaymentMethod()
            );
        }

        Payment payment = Payment.builder()
                .booking(booking)
                .amount(booking.getTotalAmount())
                .paymentMethod(paymentMethod)
                .status(PaymentStatus.PENDING)
                .paymentDate(LocalDateTime.now())
                .build();

        Payment saved = paymentRepository.save(payment);

        log.info(
                "Payment created successfully. Payment ID: {}",
                saved.getId()
        );

        return toResponse(saved);
    }

    @Override
    @Transactional(readOnly = true)
    public Object getPaymentById(Long id) {

        Payment payment = paymentRepository.findById(id)
                .orElseThrow(() ->
                        new ResponseStatusException(
                                HttpStatus.NOT_FOUND,
                                "Payment not found"
                        )
                );

        return toResponse(payment);
    }

    @Override
    @Transactional(readOnly = true)
    public Object getPaymentByBooking(Long bookingId) {

        Payment payment = paymentRepository.findByBookingId(bookingId)
                .orElseThrow(() ->
                        new ResponseStatusException(
                                HttpStatus.NOT_FOUND,
                                "Payment not found for this booking"
                        )
                );

        return toResponse(payment);
    }

    @Override
    public Object markSuccess(
            Long paymentId,
            String transactionId
    ) {

        if (transactionId == null || transactionId.isBlank()) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "A verified transaction ID is required"
            );
        }

        Payment payment = paymentRepository.findById(paymentId)
                .orElseThrow(() ->
                        new ResponseStatusException(
                                HttpStatus.NOT_FOUND,
                                "Payment not found"
                        )
                );

        if (payment.getStatus() == PaymentStatus.SUCCESS) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "Payment has already been verified"
            );
        }

        payment.setStatus(PaymentStatus.SUCCESS);
        payment.setTransactionId(transactionId.trim());
        payment.setPaymentDate(LocalDateTime.now());

        Payment saved = paymentRepository.save(payment);

        log.info(
                "Payment verified successfully. Payment ID: {}",
                paymentId
        );

        return toResponse(saved);
    }

    @Override
    public Object markFailed(Long paymentId) {

        Payment payment = paymentRepository.findById(paymentId)
                .orElseThrow(() ->
                        new ResponseStatusException(
                                HttpStatus.NOT_FOUND,
                                "Payment not found"
                        )
                );

        if (payment.getStatus() == PaymentStatus.SUCCESS) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "A successful payment cannot be marked as failed"
            );
        }

        payment.setStatus(PaymentStatus.FAILED);

        Payment saved = paymentRepository.save(payment);

        log.info(
                "Payment marked as failed. Payment ID: {}",
                paymentId
        );

        return toResponse(saved);
    }

    private Map<String, Object> toResponse(Payment payment) {

        Map<String, Object> response = new HashMap<>();

        response.put("id", payment.getId());
        response.put("bookingId", payment.getBooking().getId());
        response.put("amount", payment.getAmount());
        response.put("paymentMethod", payment.getPaymentMethod());
        response.put("status", payment.getStatus());
        response.put("transactionId", payment.getTransactionId());
        response.put("paymentDate", payment.getPaymentDate());

        return response;
    }
}
