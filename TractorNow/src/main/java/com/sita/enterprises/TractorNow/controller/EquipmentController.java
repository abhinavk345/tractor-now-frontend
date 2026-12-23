package com.sita.enterprises.TractorNow.controller;

import com.sita.enterprises.TractorNow.dto.equipment.EquipmentRequest;
import com.sita.enterprises.TractorNow.enums.EquipmentType;
import com.sita.enterprises.TractorNow.service.EquipmentService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import org.springframework.http.MediaType;
import org.springframework.web.multipart.MultipartFile;
import com.sita.enterprises.TractorNow.service.EquipmentImageStorageService;

@RestController
@RequestMapping("/api/equipment")
@RequiredArgsConstructor
public class EquipmentController {

    private final EquipmentService equipmentService;
    private final EquipmentImageStorageService imageStorageService;

    @GetMapping
    public ResponseEntity<?> getAll() {

        return ResponseEntity.ok(
                equipmentService.getAll()
        );
    }

    @GetMapping("/{id}")
    public ResponseEntity<?> getById(
            @PathVariable Long id) {

        return ResponseEntity.ok(
                equipmentService.getById(id)
        );
    }

    @GetMapping("/search")
    public ResponseEntity<?> search(
            @RequestParam(required = false)
            String search,

            @RequestParam(required = false)
            EquipmentType category,

            @RequestParam(required = false)
            Boolean available,

            @RequestParam(required = false)
            Boolean operator,

            @RequestParam(required = false)
            Double maxDistance,

            @RequestParam(required = false)
            Double maxPrice,

            @RequestParam(required = false)
            String sortBy) {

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

    @GetMapping("/nearby")
    public ResponseEntity<?> nearby(
            @RequestParam Double latitude,
            @RequestParam Double longitude,
            @RequestParam(defaultValue = "50")
            Double radius) {

        return ResponseEntity.ok(
                equipmentService.nearby(
                        latitude,
                        longitude,
                        radius
                )
        );
    }

    @PostMapping(consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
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

    @PutMapping("/{id}")
    public ResponseEntity<?> update(
            @PathVariable Long id,
            @Valid @RequestBody EquipmentRequest request,
            Authentication authentication
    ) {
        Long loggedInUserId = Long.valueOf(authentication.getName());

        return ResponseEntity.ok(
                equipmentService.update(id, request, loggedInUserId)
        );
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<?> delete(
            @PathVariable Long id) {

        equipmentService.delete(id);

        return ResponseEntity.ok(
                "Equipment deleted successfully"
        );
    }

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

    @GetMapping("/owner/{ownerId}")
    public ResponseEntity<?> ownerEquipment(
            @PathVariable Long ownerId) {

        return ResponseEntity.ok(
                equipmentService.getOwnerEquipment(
                        ownerId
                )
        );
    }

    @GetMapping("/owner/my-equipment")
    public ResponseEntity<?> getMyEquipment(
            Authentication authentication) {

        Long ownerId = Long.valueOf(authentication.getName());

        return ResponseEntity.ok(
                equipmentService.getOwnerEquipment(ownerId)
        );
    }

    @GetMapping("/categories")
    public ResponseEntity<?> getCategories() {

        return ResponseEntity.ok(
                equipmentService.getCategoryCounts()
        );
    }
}