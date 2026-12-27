
package com.sita.enterprises.TractorNow.entity;

import com.sita.enterprises.TractorNow.enums.PaymentMethod;
import com.sita.enterprises.TractorNow.enums.PaymentStatus;
import com.sita.enterprises.TractorNow.enums.PaymentProvider;

import jakarta.persistence.*;
import lombok.*;

import java.time.LocalDateTime;

@Entity
@Table(
        name = "payments",
        uniqueConstraints = {
                @UniqueConstraint(
                        name = "uk_payments_booking_id",
                        columnNames = "booking_id"
                )
        }
)
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class Payment {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @OneToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "booking_id", nullable = false)
    private Booking booking;

    // Existing transaction reference; mock flow can continue using this.
    private String transactionId;

    private Double amount;

    @Enumerated(EnumType.STRING)
    private PaymentMethod paymentMethod;

    @Enumerated(EnumType.STRING)
    private PaymentStatus status;

    private LocalDateTime paymentDate;

    // Identifies the payment flow used.
    @Enumerated(EnumType.STRING)
    @Column(name = "payment_provider", length = 30)
    private PaymentProvider paymentProvider;

    // Generic reference for a provider or manual transaction.
    @Column(name = "provider_reference", length = 150)
    private String providerReference;

    @Column(length = 10)
    @Builder.Default
    private String currency = "INR";

    @Column(name = "updated_at")
    private LocalDateTime updatedAt;

    @PrePersist
    protected void onCreate() {
        if (updatedAt == null) {
            updatedAt = LocalDateTime.now();
        }
        if (currency == null || currency.isBlank()) {
            currency = "INR";
        }
    }

    @PreUpdate
    protected void onUpdate() {
        updatedAt = LocalDateTime.now();
    }
}