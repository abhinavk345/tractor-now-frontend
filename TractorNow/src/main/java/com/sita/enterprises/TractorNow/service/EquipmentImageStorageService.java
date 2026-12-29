package com.sita.enterprises.TractorNow.service;

import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.nio.file.*;
import java.util.Map;
import java.util.UUID;

@Service
public class EquipmentImageStorageService {

    private static final long MAX_SIZE = 5 * 1024 * 1024;

    private static final Map<String, String> EXTENSIONS = Map.of(
            "image/jpeg", ".jpg",
            "image/png", ".png",
            "image/webp", ".webp"
    );

    public String storeEquipmentImage(MultipartFile file) {

        if (file == null || file.isEmpty()) {
            throw new IllegalArgumentException("Please select an image.");
        }

        if (file.getSize() > MAX_SIZE) {
            throw new IllegalArgumentException(
                    "Image size must not exceed 5 MB."
            );
        }

        String contentType = file.getContentType();

        String extension = EXTENSIONS.get(contentType);

        if (extension == null) {
            throw new IllegalArgumentException(
                    "Only JPG, PNG and WEBP images are allowed."
            );
        }

        try {
            Path uploadDirectory =
                    Paths.get("uploads", "equipment")
                            .toAbsolutePath()
                            .normalize();

            Files.createDirectories(uploadDirectory);

            String fileName =
                    UUID.randomUUID() + extension;

            Path destination =
                    uploadDirectory.resolve(fileName).normalize();

            if (!destination.startsWith(uploadDirectory)) {
                throw new IllegalArgumentException("Invalid file path.");
            }

            Files.copy(
                    file.getInputStream(),
                    destination,
                    StandardCopyOption.REPLACE_EXISTING
            );

            return "/uploads/equipment/" + fileName;

        } catch (IOException e) {
            throw new RuntimeException(
                    "Unable to save equipment image.", e
            );
        }
    }

    public String storeCategoryImage(MultipartFile file) {

        if (file == null || file.isEmpty()) {
            throw new IllegalArgumentException(
                    "Please select a category image."
            );
        }

        if (file.getSize() > MAX_SIZE) {
            throw new IllegalArgumentException(
                    "Category image must not exceed 5 MB."
            );
        }

        String extension = EXTENSIONS.get(file.getContentType());

        if (extension == null) {
            throw new IllegalArgumentException(
                    "Only JPG, PNG and WEBP images are allowed."
            );
        }

        try {
            Path uploadDirectory =
                    Paths.get("uploads", "equipment-categories")
                            .toAbsolutePath()
                            .normalize();

            Files.createDirectories(uploadDirectory);

            String fileName = UUID.randomUUID() + extension;

            Path destination =
                    uploadDirectory.resolve(fileName).normalize();

            if (!destination.startsWith(uploadDirectory)) {
                throw new IllegalArgumentException("Invalid file path.");
            }

            Files.copy(
                    file.getInputStream(),
                    destination,
                    StandardCopyOption.REPLACE_EXISTING
            );

            return "/uploads/equipment-categories/" + fileName;

        } catch (IOException ex) {
            throw new RuntimeException(
                    "Unable to save category image.",
                    ex
            );
        }
    }
}