package com.sita.enterprises.TractorNow.controller;

import com.sita.enterprises.TractorNow.entity.EquipmentCategory;
import com.sita.enterprises.TractorNow.repository.EquipmentCategoryRepository;
import com.sita.enterprises.TractorNow.repository.EquipmentRepository;
import com.sita.enterprises.TractorNow.service.EquipmentCategoryService;
import lombok.RequiredArgsConstructor;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.util.*;
import java.util.stream.Collectors;

@RestController
@RequiredArgsConstructor
@RequestMapping("/api/equipment-category-images")
public class EquipmentCategoryController {

    private final EquipmentCategoryRepository categoryRepository;
    private final EquipmentRepository equipmentRepository;
    private final EquipmentCategoryService categoryService;

    @GetMapping
    public List<Map<String, Object>> getActiveCategoriesWithCounts() {

        Map<Long, Long> counts = new HashMap<>();

        for (Object[] row :
                equipmentRepository.countAllEquipmentByCategory()) {

            counts.put(
                    ((Number) row[0]).longValue(),
                    ((Number) row[1]).longValue()
            );
        }

        return categoryRepository
                .findByActiveTrueOrderByDisplayOrderAsc()
                .stream()
                .map(category ->
                        categoryService.toResponse(
                                category,
                                counts.getOrDefault(
                                        category.getId(),
                                        0L
                                )
                        )
                )
                .collect(Collectors.toList());
    }

    @PostMapping(consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<?> createCategory(
            @RequestParam("name") String name,
            @RequestParam("image") MultipartFile image,
            @RequestParam(
                    value = "displayOrder",
                    required = false
            ) Integer displayOrder
    ) {

        try {
            Map<String, Object> saved =
                    categoryService.createCategory(
                            name,
                            image,
                            displayOrder
                    );

            return ResponseEntity
                    .status(HttpStatus.CREATED)
                    .body(Map.of(
                            "success", true,
                            "message", "Category created successfully.",
                            "category", saved
                    ));

        } catch (IllegalArgumentException ex) {
            return ResponseEntity
                    .badRequest()
                    .body(Map.of(
                            "success", false,
                            "message", ex.getMessage()
                    ));
        }
    }

    @DeleteMapping("/{categoryId}")
    @Transactional
    public ResponseEntity<Map<String, Object>> deleteCategory(
            @PathVariable Long categoryId
    ) {
        Optional<EquipmentCategory> optionalCategory =
                categoryRepository.findById(categoryId);

        if (optionalCategory.isEmpty()) {
            return ResponseEntity
                    .status(HttpStatus.NOT_FOUND)
                    .body(Map.of(
                            "success", false,
                            "message", "Equipment category not found."
                    ));
        }

        EquipmentCategory category = optionalCategory.get();

        long equipmentCount =
                equipmentRepository.countByCategory_Id(categoryId);

        if (equipmentCount > 0) {
            return ResponseEntity
                    .status(HttpStatus.CONFLICT)
                    .body(Map.of(
                            "success", false,
                            "message",
                            "Cannot delete '" + category.getName()
                                    + "'. It is currently assigned to "
                                    + equipmentCount + " equipment item(s)."
                    ));
        }

        try {
            categoryRepository.delete(category);
            categoryRepository.flush();

            return ResponseEntity.ok(Map.of(
                    "success", true,
                    "message",
                    "Category '" + category.getName()
                            + "' deleted successfully."
            ));

        } catch (DataIntegrityViolationException ex) {
            return ResponseEntity
                    .status(HttpStatus.CONFLICT)
                    .body(Map.of(
                            "success", false,
                            "message",
                            "This category is being used and cannot be deleted."
                    ));
        }
    }
}