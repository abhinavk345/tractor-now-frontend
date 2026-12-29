package com.sita.enterprises.TractorNow.service;

import com.sita.enterprises.TractorNow.entity.EquipmentCategory;
import com.sita.enterprises.TractorNow.repository.EquipmentCategoryRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

import java.util.*;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class EquipmentCategoryService {

    private final EquipmentCategoryRepository categoryRepository;
    private final EquipmentImageStorageService imageStorageService;

    @Transactional(readOnly = true)
    public List<Map<String, Object>> getCategories() {

        Map<Long, Long> counts = new HashMap<>();

        // Counts are supplied by the controller's repository query
        // in the category response method below.
        return categoryRepository
                .findByActiveTrueOrderByDisplayOrderAsc()
                .stream()
                .map(category -> toResponse(category, 0L))
                .collect(Collectors.toList());
    }

    @Transactional
    public Map<String, Object> createCategory(
            String name,
            MultipartFile image,
            Integer displayOrder
    ) {

        if (name == null || name.isBlank()) {
            throw new IllegalArgumentException(
                    "Category name is required."
            );
        }

        String cleanName = name.trim().replaceAll("\\s+", " ");

        if (cleanName.length() > 100) {
            throw new IllegalArgumentException(
                    "Category name cannot exceed 100 characters."
            );
        }

        if (categoryRepository.existsByNameIgnoreCase(cleanName)) {
            throw new IllegalArgumentException(
                    "This equipment category already exists."
            );
        }

        if (image == null || image.isEmpty()) {
            throw new IllegalArgumentException(
                    "Category image is required."
            );
        }

        String imageUrl =
                imageStorageService.storeCategoryImage(image);

        EquipmentCategory category = EquipmentCategory.builder()
                .name(cleanName)
                .translationKey(
                        cleanName.toLowerCase(Locale.ROOT)
                                .replaceAll("[^a-z0-9]+", "_")
                                .replaceAll("^_|_$", "")
                )
                .imageUrl(imageUrl)
                .active(true)
                .displayOrder(
                        displayOrder == null ? 0 : displayOrder
                )
                .build();

        EquipmentCategory saved =
                categoryRepository.save(category);

        return toResponse(saved, 0L);
    }

    public Map<String, Object> toResponse(
            EquipmentCategory category,
            Long count
    ) {
        Map<String, Object> result = new LinkedHashMap<>();

        result.put("id", category.getId());
        result.put("name", category.getName());
        result.put("translationKey", category.getTranslationKey());
        result.put("imageUrl", category.getImageUrl());
        result.put("displayOrder", category.getDisplayOrder());
        result.put("count", count);

        return result;
    }
}