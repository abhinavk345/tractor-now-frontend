package com.sita.enterprises.TractorNow.service.impl;

import com.sita.enterprises.TractorNow.entity.Booking;
import com.sita.enterprises.TractorNow.enums.BookingStatus;
import com.sita.enterprises.TractorNow.repository.BookingRepository;
import com.sita.enterprises.TractorNow.repository.EquipmentRepository;
import com.sita.enterprises.TractorNow.repository.UserRepository;
import com.sita.enterprises.TractorNow.service.OwnerDashboardService;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import com.sita.enterprises.TractorNow.entity.Payment;
import com.sita.enterprises.TractorNow.enums.PaymentStatus;
import com.sita.enterprises.TractorNow.repository.PaymentRepository;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.YearMonth;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.List;
import java.util.stream.Collectors;



import java.util.HashMap;
import java.util.Map;

@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class OwnerDashboardServiceImpl
        implements OwnerDashboardService {

    private final UserRepository userRepository;

    private final EquipmentRepository
            equipmentRepository;
    private final PaymentRepository paymentRepository;

    private final BookingRepository
            bookingRepository;

    @Override
    public Object getDashboard(
            Long ownerId
    ) {

        validateOwner(ownerId);

        Map<String, Object> response =
                new HashMap<>();

        response.put(
                "equipment",
                getEquipment(ownerId)
        );

        response.put(
                "bookings",
                getBookings(ownerId)
        );

        response.put(
                "earnings",
                getEarnings(ownerId)
        );

        response.put(
                "statistics",
                getStatistics(ownerId)
        );

        return response;
    }

    @Override
    public Object getEquipment(
            Long ownerId
    ) {

        return equipmentRepository
                .findByOwnerIdAndActiveTrue(
                        ownerId
                )
                .stream()
                .map(equipment ->
                        Map.of(
                                "id",
                                equipment.getId(),
                                "name",
                                equipment.getName(),
                                "type",
                                equipment.getType(),
                                "pricePerHour",
                                equipment.getPricePerHour(),
                                "available",
                                equipment.getAvailable(),
                                "rating",
                                equipment.getRating()
                        )
                )
                .toList();
    }

    @Override
    public Object getBookings(
            Long ownerId
    ) {

        return bookingRepository
                .findByOwnerIdOrderByCreatedAtDesc(
                        ownerId
                )
                .stream()
                .map(booking ->
                        Map.of(
                                "id",
                                booking.getId(),
                                "bookingNumber",
                                booking.getBookingNumber(),
                                "equipment",
                                booking.getEquipment()
                                        .getName(),
                                "farmer",
                                booking.getFarmer()
                                        .getFullName(),
                                "date",
                                booking.getBookingDate(),
                                "status",
                                booking.getStatus(),
                                "amount",
                                booking.getTotalAmount()
                        )
                )
                .toList();
    }


    @Override
    public Object getEarnings(Long ownerId) {

        var payments = paymentRepository.findAll()
                .stream()
                .filter(payment ->
                        payment.getBooking() != null
                                && payment.getBooking().getOwner() != null
                                && payment.getBooking().getOwner().getId().equals(ownerId)
                )
                .toList();

        LocalDate today = LocalDate.now();
        YearMonth currentMonth = YearMonth.now();

        double totalEarnings = payments.stream()
                .filter(p -> p.getStatus() == PaymentStatus.SUCCESS)
                .mapToDouble(p -> p.getAmount() == null ? 0.0 : p.getAmount())
                .sum();

        double todayEarnings = payments.stream()
                .filter(p -> p.getStatus() == PaymentStatus.SUCCESS)
                .filter(p -> p.getPaymentDate() != null
                        && p.getPaymentDate().toLocalDate().equals(today))
                .mapToDouble(p -> p.getAmount() == null ? 0.0 : p.getAmount())
                .sum();

        double monthlyEarnings = payments.stream()
                .filter(p -> p.getStatus() == PaymentStatus.SUCCESS)
                .filter(p -> p.getPaymentDate() != null
                        && YearMonth.from(p.getPaymentDate()).equals(currentMonth))
                .mapToDouble(p -> p.getAmount() == null ? 0.0 : p.getAmount())
                .sum();

        double pendingAmount = payments.stream()
                .filter(p -> p.getStatus() == PaymentStatus.PENDING)
                .mapToDouble(p -> p.getAmount() == null ? 0.0 : p.getAmount())
                .sum();

        long successfulPayments = payments.stream()
                .filter(p -> p.getStatus() == PaymentStatus.SUCCESS)
                .count();

        long pendingPayments = payments.stream()
                .filter(p -> p.getStatus() == PaymentStatus.PENDING)
                .count();

        List<Map<String, Object>> transactions = payments.stream()
                .sorted((a, b) -> {
                    if (a.getPaymentDate() == null) return 1;
                    if (b.getPaymentDate() == null) return -1;
                    return b.getPaymentDate().compareTo(a.getPaymentDate());
                })
                .map(payment -> {
                    Map<String, Object> item = new HashMap<>();

                    var booking = payment.getBooking();

                    item.put("paymentId", payment.getId());
                    item.put("bookingId", booking.getId());
                    item.put("bookingNumber", booking.getBookingNumber());
                    item.put("equipmentName",
                            booking.getEquipment() == null
                                    ? "Equipment"
                                    : booking.getEquipment().getName());
                    item.put("farmerName",
                            booking.getFarmer() == null
                                    ? "Farmer"
                                    : booking.getFarmer().getFullName());
                    item.put("amount", payment.getAmount());
                    item.put("paymentMethod", payment.getPaymentMethod());
                    item.put("status", payment.getStatus());
                    item.put("transactionId", payment.getTransactionId());
                    item.put("paymentDate", payment.getPaymentDate());

                    return item;
                })
                .toList();

        List<Map<String, Object>> monthlyChart = new ArrayList<>();

        for (int i = 5; i >= 0; i--) {

            YearMonth month = currentMonth.minusMonths(i);

            double amount = payments.stream()
                    .filter(p -> p.getStatus() == PaymentStatus.SUCCESS)
                    .filter(p -> p.getPaymentDate() != null
                            && YearMonth.from(p.getPaymentDate()).equals(month))
                    .mapToDouble(p -> p.getAmount() == null ? 0.0 : p.getAmount())
                    .sum();

            Map<String, Object> monthData = new HashMap<>();
            monthData.put("month", month.format(
                    DateTimeFormatter.ofPattern("MMM yyyy")));
            monthData.put("amount", amount);

            monthlyChart.add(monthData);
        }

        Map<String, Object> response = new HashMap<>();

        response.put("totalEarnings", totalEarnings);
        response.put("todayEarnings", todayEarnings);
        response.put("monthlyEarnings", monthlyEarnings);
        response.put("pendingAmount", pendingAmount);
        response.put("successfulPayments", successfulPayments);
        response.put("pendingPayments", pendingPayments);
        response.put("transactions", transactions);
        response.put("monthlyChart", monthlyChart);

        return response;
    }

    @Override
    public Object getStatistics(
            Long ownerId
    ) {

        var bookings =
                bookingRepository
                        .findByOwnerIdOrderByCreatedAtDesc(
                                ownerId
                        );

        long total =
                bookings.size();

        long pending =
                bookings.stream()
                        .filter(b ->
                                b.getStatus()
                                        == BookingStatus
                                        .PENDING
                        )
                        .count();

        long confirmed =
                bookings.stream()
                        .filter(b ->
                                b.getStatus()
                                        == BookingStatus
                                        .CONFIRMED
                        )
                        .count();

        long ongoing =
                bookings.stream()
                        .filter(b ->
                                b.getStatus()
                                        == BookingStatus
                                        .ONGOING
                        )
                        .count();

        long completed =
                bookings.stream()
                        .filter(b ->
                                b.getStatus()
                                        == BookingStatus
                                        .COMPLETED
                        )
                        .count();

        long cancelled =
                bookings.stream()
                        .filter(b ->
                                b.getStatus()
                                        == BookingStatus
                                        .CANCELLED
                        )
                        .count();

        return Map.of(
                "totalBookings",
                total,
                "pendingBookings",
                pending,
                "confirmedBookings",
                confirmed,
                "ongoingBookings",
                ongoing,
                "completedBookings",
                completed,
                "cancelledBookings",
                cancelled
        );
    }

    private void validateOwner(
            Long ownerId
    ) {

        var owner =
                userRepository.findById(ownerId)
                        .orElseThrow(() ->
                                new RuntimeException(
                                        "Owner not found"
                                )
                        );

        if (owner.getRole()
                != com.sita.enterprises.TractorNow.enums.UserRole
                .EQUIPMENT_OWNER) {

            throw new RuntimeException(
                    "User is not an equipment owner"
            );
        }
    }
}