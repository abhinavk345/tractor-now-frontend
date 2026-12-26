package com.sita.enterprises.TractorNow.service;

import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.nio.file.*;
import java.util.Map;
import java.util.UUID;

@Service
public class ChatAttachmentStorageService {

    private static final Path UPLOAD_DIR =
            Paths.get("uploads", "chat").toAbsolutePath().normalize();

    private static final long MAX_FILE_SIZE = 50L * 1024 * 1024;

    private static final Map<String, String> ALLOWED_TYPES = createAllowedTypes();

    private static Map<String, String> createAllowedTypes() {
        Map<String, String> types = new java.util.HashMap<>();

        types.put("image/jpeg", ".jpg");
        types.put("image/png", ".png");
        types.put("image/webp", ".webp");
        types.put("image/gif", ".gif");

        types.put("audio/mpeg", ".mp3");
        types.put("audio/mp4", ".m4a");
        types.put("audio/wav", ".wav");
        types.put("audio/ogg", ".ogg");
        types.put("audio/webm", ".webm");

        types.put("video/mp4", ".mp4");
        types.put("video/webm", ".webm");
        types.put("video/quicktime", ".mov");

        return java.util.Collections.unmodifiableMap(types);
    }

    public String store(MultipartFile file) {

        if (file == null || file.isEmpty()) {
            throw new IllegalArgumentException("Please select a file");
        }

        if (file.getSize() > MAX_FILE_SIZE) {
            throw new IllegalArgumentException(
                    "File size cannot exceed 50 MB"
            );
        }

        String contentType = file.getContentType();

        if (contentType == null ||
                !ALLOWED_TYPES.containsKey(contentType.toLowerCase())) {
            throw new IllegalArgumentException(
                    "Only image, audio and video files are allowed"
            );
        }

        try {
            Files.createDirectories(UPLOAD_DIR);

            String extension =
                    ALLOWED_TYPES.get(contentType.toLowerCase());

            String fileName =
                    UUID.randomUUID() + extension;

            Path destination =
                    UPLOAD_DIR.resolve(fileName).normalize();

            if (!destination.startsWith(UPLOAD_DIR)) {
                throw new IllegalArgumentException("Invalid file path");
            }

            Files.copy(
                    file.getInputStream(),
                    destination,
                    StandardCopyOption.REPLACE_EXISTING
            );

            return "/uploads/chat/" + fileName;

        } catch (IOException exception) {
            throw new RuntimeException(
                    "Unable to upload chat attachment",
                    exception
            );
        }
    }
}