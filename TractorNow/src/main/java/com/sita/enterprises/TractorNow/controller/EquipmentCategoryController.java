package com.sita.enterprises.TractorNow.controller;

import com.sita.enterprises.TractorNow.entity.EquipmentCategory;
import com.sita.enterprises.TractorNow.repository.EquipmentCategoryRepository;
import com.sita.enterprises.TractorNow.repository.EquipmentRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.stream.Collectors;

@RestController
@RequiredArgsConstructor
@RequestMapping("/api/equipment-category-images")
public class EquipmentCategoryController {

    private final EquipmentCategoryRepository categoryRepository;
    private final EquipmentRepository equipmentRepository;

    /**
     * Returns active categories stored in the database, including the number
     * of active equipment records belonging to each category.
     *
     * The category list is driven by EquipmentCategory rows, not by iterating
     * over every EquipmentType enum value.
     */
    @GetMapping
    public List<Map<String, Object>> getActiveCategoriesWithCounts() {
        Map<String, Long> countsByType = new HashMap<>();

        for (Object[] row : equipmentRepository.countActiveEquipmentByType()) {
            if (row == null || row.length < 2 || row[0] == null || !(row[1] instanceof Number)) {
                continue;
            }

            String typeName = String.valueOf(row[0]).trim().toUpperCase(Locale.ROOT);
            long count = ((Number) row[1]).longValue();
            countsByType.put(typeName, count);
        }

        return categoryRepository.findByActiveTrueOrderByDisplayOrderAsc()
                .stream()
                .map(category -> toCategoryResponse(category, countsByType))
                .collect(Collectors.toList());
    }

    private Map<String, Object> toCategoryResponse(
            EquipmentCategory category,
            Map<String, Long> countsByType
    ) {
        Map<String, Object> response = new LinkedHashMap<>();

        String name = category.getName();
        String categoryKey = name == null
                ? ""
                : name.trim().toUpperCase(Locale.ROOT);

        response.put("id", category.getId());
        response.put("name", name);
        response.put("translationKey", category.getTranslationKey());
        response.put("imageUrl", category.getImageUrl());
        response.put("displayOrder", category.getDisplayOrder());
        response.put("count", countsByType.getOrDefault(categoryKey, 0L));

        return response;
    }
}
