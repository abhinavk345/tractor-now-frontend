
package com.sita.enterprises.TractorNow.repository;

import com.sita.enterprises.TractorNow.entity.PaymentStatusHistory;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface PaymentStatusHistoryRepository
        extends JpaRepository<PaymentStatusHistory, Long> {

    List<PaymentStatusHistory>
    findByPaymentIdOrderByChangedAtDesc(Long paymentId);
}
