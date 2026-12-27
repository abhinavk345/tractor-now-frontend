
package com.sita.enterprises.TractorNow.service;

import com.sita.enterprises.TractorNow.entity.Payment;
import com.sita.enterprises.TractorNow.entity.PaymentStatusHistory;
import com.sita.enterprises.TractorNow.enums.PaymentStatus;
import com.sita.enterprises.TractorNow.repository.PaymentStatusHistoryRepository;

import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

import java.time.LocalDateTime;

@Service
@RequiredArgsConstructor
public class PaymentHistoryService {

    private final PaymentStatusHistoryRepository historyRepository;

    public void record(
            Payment payment,
            PaymentStatus previousStatus,
            PaymentStatus newStatus,
            Long changedBy,
            String remarks
    ) {

        PaymentStatusHistory history = PaymentStatusHistory.builder()
                .payment(payment)
                .previousStatus(previousStatus)
                .newStatus(newStatus)
                .changedBy(changedBy)
                .remarks(remarks)
                .changedAt(LocalDateTime.now())
                .build();

        historyRepository.save(history);
    }
}
