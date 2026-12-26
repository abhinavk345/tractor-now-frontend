package com.sita.enterprises.TractorNow.dto.booking;

import jakarta.validation.constraints.*;
import lombok.Data;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;

@Data
public class BookingRequest {

    @NotNull(message = "Equipment ID is required")
    private Long equipmentId;

    // Optional scheduling fields
    private LocalDate bookingDate;

    private LocalTime startTime;

    // Optional alternative date-time fields
    private LocalDateTime fromDateTime;

    private LocalDateTime toDateTime;

    private String reason;

    // Overwritten by BookingController from authenticated user
    private Long farmerId;

    @NotNull(message = "Duration is required")
    @Min(value = 1, message = "Minimum duration is 1 hour")
    @Max(value = 24, message = "Maximum duration is 24 hours")
    private Integer durationHours;

    @NotNull(message = "Please select operator requirement")
    private Boolean operatorRequired;

    @NotBlank(message = "Field location is required")
    private String fieldLocation;

    private Double fieldLatitude;

    private Double fieldLongitude;

    private String additionalNote;
}