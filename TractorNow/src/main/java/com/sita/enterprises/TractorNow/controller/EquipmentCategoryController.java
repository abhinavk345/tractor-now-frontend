package com.sita.enterprises.TractorNow.controller;

import com.sita.enterprises.TractorNow.repository.EquipmentCategoryRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/equipment-category-images")
@RequiredArgsConstructor
public class EquipmentCategoryController {

    private final EquipmentCategoryRepository repository;

    @GetMapping
    public ResponseEntity<?> getAllCategories() {

        return ResponseEntity.ok(
                repository.findByActiveTrueOrderByDisplayOrderAsc()
        );
    }
}