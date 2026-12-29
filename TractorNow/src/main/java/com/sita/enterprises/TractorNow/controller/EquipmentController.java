package com.sita.enterprises.TractorNow.controller;

import com.sita.enterprises.TractorNow.dto.equipment.EquipmentRequest;
import com.sita.enterprises.TractorNow.entity.Equipment;
import com.sita.enterprises.TractorNow.enums.EquipmentType;
import com.sita.enterprises.TractorNow.service.EquipmentService;
import com.sita.enterprises.TractorNow.service.EquipmentImageStorageService;

import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;

import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.util.List;

@RestController
@RequestMapping("/api/equipment")
@RequiredArgsConstructor
public class EquipmentController {

    private final EquipmentService equipmentService;
    private final EquipmentImageStorageService imageStorageService;

    // -----------------------------------------
    // GET ALL EQUIPMENT
    // -----------------------------------------
    @GetMapping
    public ResponseEntity<?> getAll() {
        return ResponseEntity.ok(equipmentService.getAll());
    }

    // -----------------------------------------
    // GET EQUIPMENT BY ID
    // -----------------------------------------
    @GetMapping("/{id}")
    public ResponseEntity<?> getById(@PathVariable Long id) {
        return ResponseEntity.ok(equipmentService.getById(id));
    }

    // -----------------------------------------
    // SEARCH EQUIPMENT
    // -----------------------------------------
    @GetMapping("/search")
    public ResponseEntity<?> search(
            @RequestParam(required = false) String search,
            @RequestParam(required = false) EquipmentType category,
            @RequestParam(required = false) Boolean available,
            @RequestParam(required = false) Boolean operator,
            @RequestParam(required = false) Double maxDistance,
            @RequestParam(required = false) Double maxPrice,
            @RequestParam(required = false) String sortBy) {

        return ResponseEntity.ok(
                equipmentService.search(
                        search,
                        category,
                        available,
                        operator,
                        maxDistance,
                        maxPrice,
                        sortBy
                )
        );
    }

    // -----------------------------------------
    // NEARBY EQUIPMENT
    // -----------------------------------------
    @GetMapping("/nearby")
    public ResponseEntity<?> nearby(
            @RequestParam Double latitude,
            @RequestParam Double longitude,
            @RequestParam(defaultValue = "50") Double radius) {

        return ResponseEntity.ok(
                equipmentService.nearby(
                        latitude,
                        longitude,
                        radius
                )
        );
    }

    // -----------------------------------------
    // CREATE SINGLE EQUIPMENT
    // Accepts multipart/form-data
    // -----------------------------------------
    @PostMapping(
            consumes = MediaType.MULTIPART_FORM_DATA_VALUE
    )
    public ResponseEntity<?> create(
            @Valid @ModelAttribute EquipmentRequest request,
            @RequestParam(value = "image", required = false)
            MultipartFile image) {

        if (image != null && !image.isEmpty()) {
            String imageUrl =
                    imageStorageService.storeEquipmentImage(image);

            request.setImageUrl(imageUrl);
        }

        return ResponseEntity.ok(
                equipmentService.create(request)
        );
    }

    // -----------------------------------------
    // CREATE MULTIPLE EQUIPMENT
    // Accepts application/json
    // -----------------------------------------
//    @PostMapping(
//            value = "/bulk",
//            consumes = MediaType.APPLICATION_JSON_VALUE,
//            produces = MediaType.APPLICATION_JSON_VALUE
//    )
//    public ResponseEntity<?> saveMultipleEquipment(
//            @Valid @RequestBody List<@Valid EquipmentRequest> requests,
//            Authentication authentication) {
//
//        if (requests == null || requests.isEmpty()) {
//            return ResponseEntity.badRequest()
//                    .body("At least one equipment item is required.");
//        }
//
//        List<Equipment> savedEquipment =
//                equipmentService.saveMultipleEquipment(
//                        requests,
//                        authentication
//                );
//
//        return ResponseEntity.ok(savedEquipment);
//    }

    @PostMapping(
            value = "/bulk",
            consumes = MediaType.APPLICATION_JSON_VALUE,
            produces = MediaType.APPLICATION_JSON_VALUE
    )
    public ResponseEntity<?> saveMultipleEquipment(
            @Valid @RequestBody List<@Valid EquipmentRequest> requests,
            Authentication authentication) {

        if (requests == null || requests.isEmpty()) {
            return ResponseEntity.badRequest()
                    .body("At least one equipment item is required.");
        }

        return ResponseEntity.ok(
                equipmentService.saveMultipleEquipment(
                        requests,
                        authentication
                )
        );
    }

    // -----------------------------------------
    // UPDATE EQUIPMENT
    // -----------------------------------------
    @PutMapping("/{id}")
    public ResponseEntity<?> update(
            @PathVariable Long id,
            @Valid @RequestBody EquipmentRequest request,
            Authentication authentication) {

        Long loggedInUserId =
                Long.valueOf(authentication.getName());

        return ResponseEntity.ok(
                equipmentService.update(
                        id,
                        request,
                        loggedInUserId
                )
        );
    }

    // -----------------------------------------
    // DELETE EQUIPMENT
    // -----------------------------------------
    @DeleteMapping("/{id}")
    public ResponseEntity<?> delete(@PathVariable Long id) {

        equipmentService.delete(id);

        return ResponseEntity.ok(
                "Equipment deleted successfully"
        );
    }

    // -----------------------------------------
    // UPDATE AVAILABILITY
    // -----------------------------------------
    @PatchMapping("/{id}/availability")
    public ResponseEntity<?> availability(
            @PathVariable Long id,
            @RequestParam Boolean available) {

        return ResponseEntity.ok(
                equipmentService.updateAvailability(
                        id,
                        available
                )
        );
    }

    // -----------------------------------------
    // GET EQUIPMENT BY OWNER ID
    // -----------------------------------------
    @GetMapping("/owner/{ownerId}")
    public ResponseEntity<?> ownerEquipment(
            @PathVariable Long ownerId) {

        return ResponseEntity.ok(
                equipmentService.getOwnerEquipment(ownerId)
        );
    }

    // -----------------------------------------
    // GET LOGGED-IN OWNER EQUIPMENT
    // -----------------------------------------
    @GetMapping("/owner/my-equipment")
    public ResponseEntity<?> getMyEquipment(
            Authentication authentication) {

        if (authentication == null ||
                !authentication.isAuthenticated() ||
                authentication.getName() == null) {

            return ResponseEntity
                    .status(401)
                    .body("Authentication required. Please login again.");
        }

        try {
            Long ownerId = Long.valueOf(authentication.getName());

            return ResponseEntity.ok(
                    equipmentService.getOwnerEquipment(ownerId)
            );

        } catch (NumberFormatException ex) {
            return ResponseEntity
                    .status(401)
                    .body("Invalid authenticated user.");
        }
    }

    // -----------------------------------------
    // EQUIPMENT CATEGORY COUNTS
    // -----------------------------------------
    @GetMapping("/categories")
    public ResponseEntity<?> getCategories() {
        return ResponseEntity.ok(
                equipmentService.getCategoryCounts()
        );
    }
}
