package com.sita.enterprises.TractorNow.service.impl;

import com.sita.enterprises.TractorNow.dto.booking.BookingRequest;
import com.sita.enterprises.TractorNow.entity.Booking;
import com.sita.enterprises.TractorNow.entity.Equipment;
import com.sita.enterprises.TractorNow.entity.User;
import com.sita.enterprises.TractorNow.enums.BookingStatus;
import com.sita.enterprises.TractorNow.enums.UserRole;
import com.sita.enterprises.TractorNow.repository.BookingRepository;
import com.sita.enterprises.TractorNow.repository.EquipmentRepository;
import com.sita.enterprises.TractorNow.repository.UserRepository;
import com.sita.enterprises.TractorNow.service.BookingService;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import com.sita.enterprises.TractorNow.service.NotificationService;
import com.sita.enterprises.TractorNow.service.EmailService;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;

import java.time.Duration;
import java.time.LocalDateTime;
import java.util.*;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
@Transactional
public class BookingServiceImpl implements BookingService {

    private final BookingRepository bookingRepository;
    private final EquipmentRepository equipmentRepository;
    private final UserRepository userRepository;
    private final NotificationService notificationService;
    private final EmailService emailService;

    @Override
    public Object create(BookingRequest request) {

        validateBookingRequest(request);

        User farmer = userRepository.findById(request.getFarmerId())
                .orElseThrow(() ->
                        new NoSuchElementException("Farmer not found"));

        if (farmer.getRole() != UserRole.FARMER) {
            throw new IllegalArgumentException(
                    "Only farmers can create bookings");
        }

        Equipment equipment = equipmentRepository
                .findById(request.getEquipmentId())
                .orElseThrow(() ->
                        new NoSuchElementException("Equipment not found"));

        if (!Boolean.TRUE.equals(equipment.getActive())) {
            throw new IllegalStateException("Equipment is not active");
        }

        if (!Boolean.TRUE.equals(equipment.getAvailable())) {
            throw new IllegalStateException(
                    "Equipment is currently unavailable");
        }

        if (equipment.getOwner() == null) {
            throw new IllegalStateException("Equipment owner not found");
        }

        if (equipment.getOwner().getId().equals(farmer.getId())) {
            throw new IllegalArgumentException(
                    "You cannot book your own equipment");
        }

        LocalDateTime from = resolveBookingStart(request);
        LocalDateTime to = resolveBookingEnd(request, from);

        validateBookingTime(from, to);

        boolean conflict = bookingRepository.existsConflictingBooking(
                equipment.getId(),
                from,
                to
        );

        if (conflict) {
            throw new IllegalStateException(
                    "Equipment is already booked for the selected time");
        }

        double durationHours = calculateDurationHours(from, to);

        Booking booking = new Booking();
        booking.setBookingNumber(
                "TN-" + UUID.randomUUID()
                        .toString()
                        .replace("-", "")
                        .substring(0, 12)
                        .toUpperCase()
        );
        booking.setFarmer(farmer);
        booking.setEquipment(equipment);
        booking.setOwner(equipment.getOwner());

        booking.setFromDateTime(from);
        booking.setToDateTime(to);

        booking.setBookingDate(from.toLocalDate());
        booking.setStartTime(from.toLocalTime());
        booking.setDurationHours(durationHours);

        booking.setFieldLocation(request.getFieldLocation());
        booking.setFieldLatitude(request.getFieldLatitude());
        booking.setFieldLongitude(request.getFieldLongitude());
        booking.setAdditionalNote(request.getAdditionalNote());

        booking.setOperatorRequired(
                Boolean.TRUE.equals(request.getOperatorRequired()));

        booking.setReason(request.getReason());

        double totalAmount =
                durationHours * equipment.getPricePerHour();

        if (Boolean.TRUE.equals(request.getOperatorRequired())) {
            totalAmount += getOperatorCharge(equipment, durationHours);
        }

        booking.setTotalAmount(totalAmount);
        booking.setStatus(BookingStatus.PENDING);
        booking.setCreatedAt(LocalDateTime.now());

        Booking saved = bookingRepository.save(booking);
        notifyBookingConfirmed(saved);
        notificationService.create(
                saved.getEquipment().getOwner().getId(),
                "New Booking Request",
                "You have received a new equipment booking request.",
                "BOOKING"
        );

        // Email to equipment owner, after database commit
        afterCommit(() -> emailService.sendBookingRequestEmail(
                saved.getEquipment().getOwner().getEmail(),
                saved.getEquipment().getOwner().getFullName(),
                saved.getBookingNumber(),
                saved.getEquipment().getName()
        ));
        return toResponse(saved);
    }

    @Override
    @Transactional(readOnly = true)
    public Object getById(Long id) {

        Booking booking =
                bookingRepository.findById(id)
                        .orElseThrow(() ->
                                new NoSuchElementException(
                                        "Booking not found"
                                ));

        return toResponse(booking);
    }

    @Override
    @Transactional(readOnly = true)
    public Object getFarmerBookings(
            Long farmerId
    ) {

        return bookingRepository
                .findByFarmerIdOrderByCreatedAtDesc(
                        farmerId
                )
                .stream()
                .map(this::toResponse)
                .collect(Collectors.toList());
    }

    @Override
    @Transactional(readOnly = true)
    public Object getOwnerBookings(
            Long ownerId
    ) {

        return bookingRepository
                .findByEquipmentOwnerIdOrderByCreatedAtDesc(
                        ownerId
                )
                .stream()
                .map(this::toResponse)
                .collect(Collectors.toList());
    }

    //@Override
//    public Object confirm(Long id) {
//
//        Booking booking =
//                getBooking(id);
//
//        if (booking.getStatus()
//                != BookingStatus.PENDING) {
//
//            throw new IllegalStateException(
//                    "Only pending bookings can be confirmed"
//            );
//        }
//
//        booking.setStatus(
//                BookingStatus.CONFIRMED
//        );
//
//        return toResponse(
//                bookingRepository.save(booking)
//        );
//    }

    public Object confirm(Long id) {

        Booking booking =
                getBooking(id);

        if (booking.getStatus()
                != BookingStatus.PENDING) {

            throw new IllegalStateException(
                    "Only pending bookings can be confirmed"
            );
        }

        // Update booking status
        booking.setStatus(
                BookingStatus.CONFIRMED
        );

        // Save updated booking
        Booking saved =
                bookingRepository.save(booking);

        // Notify farmer that booking is confirmed
        notificationService.create(
                saved.getFarmer().getId(),
                "Booking Confirmed",
                "Your booking for "
                        + saved.getEquipment().getName()
                        + " has been confirmed by the equipment owner.",
                "BOOKING"
        );

        return toResponse(saved);
    }

//    //@Override
//    public Object cancel(Long id,Long ownerId) {
//
//        Booking booking =
//                getBooking(id);
//
//        if (booking.getStatus()
//                == BookingStatus.COMPLETED) {
//
//            throw new IllegalStateException(
//                    "Completed booking cannot be cancelled"
//            );
//        }
//
//        if (booking.getStatus()
//                == BookingStatus.CANCELLED) {
//
//            throw new IllegalStateException(
//                    "Booking is already cancelled"
//            );
//        }
//
//        booking.setStatus(
//                BookingStatus.CANCELLED
//        );
//
//        return toResponse(
//                bookingRepository.save(booking)
//        );
//    }
//
//    @Override
//    public Object ongoing(Long id) {
//
//        Booking booking =
//                getBooking(id);
//
//        if (booking.getStatus()
//                != BookingStatus.CONFIRMED) {
//
//            throw new IllegalStateException(
//                    "Only confirmed bookings can become ongoing"
//            );
//        }
//
//        booking.setStatus(
//                BookingStatus.ONGOING
//        );
//
//        return toResponse(
//                bookingRepository.save(booking)
//        );
//    }
//
//    @Override
//    public Object complete(Long id) {
//
//        Booking booking =
//                getBooking(id);
//
//        if (booking.getStatus()
//                != BookingStatus.ONGOING) {
//
//            throw new IllegalStateException(
//                    "Only ongoing bookings can be completed"
//            );
//        }
//
//        booking.setStatus(
//                BookingStatus.COMPLETED
//        );
//
//        return toResponse(
//                bookingRepository.save(booking)
//        );
//    }

    private Booking getBooking(Long id) {

        return bookingRepository.findById(id)
                .orElseThrow(() ->
                        new NoSuchElementException(
                                "Booking not found with id: "
                                        + id
                        ));
    }
    private void validateBookingRequest(BookingRequest request) {

        if (request == null) {
            throw new IllegalArgumentException(
                    "Booking request cannot be null");
        }

        if (request.getFarmerId() == null) {
            throw new IllegalArgumentException("Farmer ID is required");
        }

        if (request.getEquipmentId() == null) {
            throw new IllegalArgumentException("Equipment ID is required");
        }

        if (request.getDurationHours() == null
                || request.getDurationHours() < 1
                || request.getDurationHours() > 24) {
            throw new IllegalArgumentException(
                    "Duration must be between 1 and 24 hours");
        }

        if (request.getFieldLocation() == null
                || request.getFieldLocation().trim().isEmpty()) {
            throw new IllegalArgumentException(
                    "Field location is required");
        }

        if (request.getFromDateTime() != null
                && request.getToDateTime() == null) {
            throw new IllegalArgumentException(
                    "End date and time are required when start date and time are supplied");
        }

        if (request.getFromDateTime() == null
                && request.getToDateTime() != null) {
            throw new IllegalArgumentException(
                    "Start date and time are required when end date and time are supplied");
        }

        if ((request.getBookingDate() == null)
                != (request.getStartTime() == null)) {
            throw new IllegalArgumentException(
                    "Booking date and start time must be supplied together");
        }
    }

    private LocalDateTime resolveBookingStart(BookingRequest request) {

        if (request.getFromDateTime() != null) {
            return request.getFromDateTime();
        }

        if (request.getBookingDate() != null
                && request.getStartTime() != null) {
            return LocalDateTime.of(
                    request.getBookingDate(),
                    request.getStartTime()
            );
        }

        // No date/time selected: schedule one hour from now.
        return LocalDateTime.now().plusHours(1)
                .withSecond(0)
                .withNano(0);
    }

    private LocalDateTime resolveBookingEnd(
            BookingRequest request,
            LocalDateTime from
    ) {
        if (request.getToDateTime() != null) {
            return request.getToDateTime();
        }

        return from.plusHours(request.getDurationHours());
    }

    private void validateBookingTime(
            LocalDateTime from,
            LocalDateTime to
    ) {

        if (!to.isAfter(from)) {
            throw new IllegalArgumentException(
                    "End time must be after start time");
        }

        if (from.isBefore(LocalDateTime.now())) {
            throw new IllegalArgumentException(
                    "Booking cannot be created for a past time");
        }

        long minutes = Duration.between(from, to).toMinutes();

        if (minutes < 30) {
            throw new IllegalArgumentException(
                    "Minimum booking duration is 30 minutes");
        }

        if (minutes > 24 * 60) {
            throw new IllegalArgumentException(
                    "Maximum booking duration is 24 hours");
        }
    }

    private double calculateDurationHours(
            LocalDateTime from,
            LocalDateTime to
    ) {

        long minutes =
                Duration.between(from, to)
                        .toMinutes();

        return minutes / 60.0;
    }

    private double getOperatorCharge(
            Equipment equipment,
            double durationHours
    ) {

        /*
         * Operator pricing can later come from DB.
         *
         * For now there is no additional charge.
         */
        return 0.0;
    }

    private Map<String, Object> toResponse(
            Booking booking
    ) {

        Map<String, Object> response =
                new LinkedHashMap<>();

        response.put(
                "id",
                booking.getId()
        );

        response.put(
                "status",
                booking.getStatus()
        );

        response.put(
                "fromDateTime",
                booking.getFromDateTime()
        );

        response.put(
                "toDateTime",
                booking.getToDateTime()
        );

        response.put(
                "durationHours",
                booking.getDurationHours()
        );

        response.put(
                "fieldLocation",
                booking.getFieldLocation()
        );

        response.put(
                "operatorRequired",
                booking.getOperatorRequired()
        );

        response.put(
                "reason",
                booking.getReason()
        );

        response.put(
                "totalAmount",
                booking.getTotalAmount()
        );

        response.put(
                "createdAt",
                booking.getCreatedAt()
        );

        if (booking.getFarmer() != null) {

            response.put(
                    "farmerId",
                    booking.getFarmer().getId()
            );

            response.put(
                    "farmerName",
                    booking.getFarmer().getFullName()
            );

            response.put(
                    "farmerMobile",
                    booking.getFarmer().getMobile()
            );

            response.put(
                    "farmerEmail",
                    booking.getFarmer().getEmail()
            );
        }

        if (booking.getEquipment() != null) {

            Equipment equipment =
                    booking.getEquipment();

            response.put(
                    "equipmentId",
                    equipment.getId()
            );

            response.put(
                    "equipmentName",
                    equipment.getName()
            );

            response.put(
                    "equipmentType",
                    equipment.getType()
            );

            if (equipment.getOwner() != null) {

                response.put(
                        "ownerId",
                        equipment.getOwner().getId()
                );

                response.put(
                        "ownerName",
                        equipment.getOwner().getFullName()
                );
            }
        }

        return response;
    }

    public Object confirm(Long id, Long ownerId) {

        Booking booking = getOwnerBooking(id, ownerId);

        if (booking.getStatus() != BookingStatus.PENDING) {
            throw new IllegalStateException(
                    "Only pending bookings can be confirmed"
            );
        }

        booking.setStatus(BookingStatus.CONFIRMED);

        Booking saved = bookingRepository.save(booking);

        notificationService.create(
                saved.getFarmer().getId(),
                "Booking Confirmed",
                "Your booking for " + saved.getEquipment().getName()
                        + " has been confirmed by the equipment owner.",
                "BOOKING"
        );

        return toResponse(saved);
    }

    private void notifyBookingConfirmed(Booking saved) {

        notificationService.create(
                saved.getFarmer().getId(),
                "Booking Confirmed",
                "Your booking for " + saved.getEquipment().getName()
                        + " has been confirmed by the equipment owner.",
                "BOOKING"
        );

        afterCommit(() -> emailService.sendBookingConfirmationEmail(
                saved.getFarmer().getEmail(),
                saved.getFarmer().getFullName(),
                saved.getBookingNumber(),
                saved.getEquipment().getName()
        ));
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

    public Object cancel(Long id, Long ownerId) {

        Booking booking = getOwnerBooking(id, ownerId);

        if (booking.getStatus() == BookingStatus.COMPLETED ||
                booking.getStatus() == BookingStatus.CANCELLED) {

            throw new IllegalStateException(
                    "This booking cannot be cancelled"
            );
        }

        booking.setStatus(BookingStatus.CANCELLED);

        Booking saved = bookingRepository.save(booking);

        notificationService.create(
                saved.getFarmer().getId(),
                "Booking Cancelled",
                "Your booking for " + saved.getEquipment().getName()
                        + " has been cancelled by the equipment owner.",
                "BOOKING"
        );

        return toResponse(saved);
    }


    public Object ongoing(Long id, Long ownerId) {

        Booking booking = getOwnerBooking(id, ownerId);

        if (booking.getStatus() != BookingStatus.CONFIRMED) {
            throw new IllegalStateException(
                    "Only confirmed bookings can become ongoing"
            );
        }

        booking.setStatus(BookingStatus.ONGOING);

        return toResponse(bookingRepository.save(booking));
    }

    public Object complete(Long id, Long ownerId) {

        Booking booking = getOwnerBooking(id, ownerId);

        if (booking.getStatus() != BookingStatus.ONGOING) {
            throw new IllegalStateException(
                    "Only ongoing bookings can be completed"
            );
        }

        booking.setStatus(BookingStatus.COMPLETED);

        return toResponse(bookingRepository.save(booking));
    }
    private Booking getOwnerBooking(Long bookingId, Long ownerId) {

        Booking booking = bookingRepository.findById(bookingId)
                .orElseThrow(() ->
                        new NoSuchElementException("Booking not found")
                );

        Long actualOwnerId = booking.getEquipment() != null
                && booking.getEquipment().getOwner() != null
                ? booking.getEquipment().getOwner().getId()
                : null;

        if (actualOwnerId == null || !actualOwnerId.equals(ownerId)) {
            throw new org.springframework.web.server.ResponseStatusException(
                    org.springframework.http.HttpStatus.FORBIDDEN,
                    "You are not authorized to manage this booking"
            );
        }

        return booking;
    }
}