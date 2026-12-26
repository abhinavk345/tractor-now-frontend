package com.sita.enterprises.TractorNow.service;

import com.sita.enterprises.TractorNow.entity.MediaFile;
import com.sita.enterprises.TractorNow.repository.MediaFileRepository;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;

@Service
public class FileStorageService {

    private static final long MAX_FILE_SIZE = 20L * 1024 * 1024;

    // Use the MIME type, not the user-supplied extension, to choose the stored extension.
    private static final Map<String, String> EXTENSIONS = Map.ofEntries(
            Map.entry("image/jpeg", ".jpg"),
            Map.entry("image/png", ".png"),
            Map.entry("image/webp", ".webp"),
            Map.entry("image/gif", ".gif"),
            Map.entry("audio/mpeg", ".mp3"),
            Map.entry("audio/wav", ".wav"),
            Map.entry("audio/ogg", ".ogg"),
            Map.entry("video/mp4", ".mp4"),
            Map.entry("video/webm", ".webm"),
            Map.entry("application/pdf", ".pdf"),
            Map.entry("text/plain", ".txt")
    );

    private final MediaFileRepository mediaFileRepository;
    private final Path uploadRoot;

    public FileStorageService(
            MediaFileRepository mediaFileRepository,
            @Value("${app.file.upload-dir}") String uploadDir
    ) {
        this.mediaFileRepository = mediaFileRepository;
        this.uploadRoot = Paths.get(uploadDir).toAbsolutePath().normalize();
    }

    @Transactional
    public MediaFile storeFile(MultipartFile file, String category) throws IOException {
        return storeFile(file, category, null, null, false);
    }

    @Transactional
    public MediaFile storeFile(
            MultipartFile file,
            String category,
            String mediaKey,
            String altText,
            boolean isPublic
    ) throws IOException {

        validateFile(file);

        String safeCategory = normalizeCategory(category);
        String normalizedMediaKey = normalizeMediaKey(mediaKey);

        if (normalizedMediaKey != null
                && mediaFileRepository.existsByMediaKey(normalizedMediaKey)) {
            throw new IllegalArgumentException(
                    "A media file already exists with key: " + normalizedMediaKey
            );
        }

        String contentType = file.getContentType().toLowerCase(Locale.ROOT);
        String extension = EXTENSIONS.get(contentType);
        String generatedName = UUID.randomUUID() + extension;

        Path categoryDirectory = uploadRoot.resolve(safeCategory).normalize();
        if (!categoryDirectory.startsWith(uploadRoot)) {
            throw new IllegalArgumentException("Invalid media category.");
        }

        Files.createDirectories(categoryDirectory);
        Path destination = categoryDirectory.resolve(generatedName).normalize();

        if (!destination.startsWith(categoryDirectory)) {
            throw new IllegalArgumentException("Invalid destination path.");
        }

        try {
            // CREATE_NEW avoids accidentally overwriting an existing file.
            try (var input = file.getInputStream()) {
                Files.copy(input, destination);
            }

            MediaFile media = new MediaFile();
            media.setFileName(generatedName);
            media.setOriginalName(extractSafeOriginalName(file.getOriginalFilename()));
            media.setFileType(resolveFileType(contentType));
            media.setCategory(safeCategory);
            media.setMediaKey(normalizedMediaKey);
            media.setAltText(cleanAltText(altText));
            media.setIsPublic(isPublic);
            media.setStoragePath(destination.toString());
            media.setFileUrl("/uploads/" + safeCategory + "/" + generatedName);
            media.setContentType(contentType);
            media.setFileSize(file.getSize());

            try {
                return mediaFileRepository.save(media);
            } catch (RuntimeException databaseError) {
                Files.deleteIfExists(destination);
                throw databaseError;
            }
        } catch (IOException | RuntimeException error) {
            Files.deleteIfExists(destination);
            throw error;
        }
    }

    private void validateFile(MultipartFile file) {
        if (file == null || file.isEmpty()) {
            throw new IllegalArgumentException("Please select a file.");
        }
        if (file.getSize() > MAX_FILE_SIZE) {
            throw new IllegalArgumentException("File size must not exceed 20 MB.");
        }

        String contentType = file.getContentType();
        if (contentType == null
                || !EXTENSIONS.containsKey(contentType.toLowerCase(Locale.ROOT))) {
            throw new IllegalArgumentException("Unsupported file type: " + contentType);
        }
    }

    private String normalizeCategory(String category) {
        if (category == null || category.isBlank()) {
            throw new IllegalArgumentException("File category is required.");
        }

        String normalized = category.trim().toUpperCase(Locale.ROOT);
        if (!normalized.matches("[A-Z0-9_-]{2,100}")) {
            throw new IllegalArgumentException("Invalid file category.");
        }
        return normalized;
    }

    private String normalizeMediaKey(String mediaKey) {
        if (mediaKey == null || mediaKey.isBlank()) {
            return null;
        }

        String normalized = mediaKey.trim().toUpperCase(Locale.ROOT);
        if (!normalized.matches("[A-Z0-9_-]{1,120}")) {
            throw new IllegalArgumentException(
                    "Media key may contain only letters, numbers, underscore and hyphen."
            );
        }
        return normalized;
    }

    private String cleanAltText(String altText) {
        if (altText == null || altText.isBlank()) {
            return null;
        }
        String clean = altText.trim();
        return clean.length() > 500 ? clean.substring(0, 500) : clean;
    }

    private String extractSafeOriginalName(String originalName) {
        if (originalName == null || originalName.isBlank()) {
            return "upload";
        }

        // Normalize both slash styles so Windows-style paths are stripped too.
        String normalized = originalName.replace('\\', '/');
        String safeName = normalized.substring(normalized.lastIndexOf('/') + 1)
                .replaceAll("[\\r\\n\\t]", "_");

        if (safeName.isBlank()) {
            return "upload";
        }
        return safeName.length() > 255 ? safeName.substring(0, 255) : safeName;
    }

    private String resolveFileType(String contentType) {
        if (contentType.startsWith("image/")) return "IMAGE";
        if (contentType.startsWith("audio/")) return "AUDIO";
        if (contentType.startsWith("video/")) return "VIDEO";
        return "DOCUMENT";
    }

    @Transactional(readOnly = true)
    public Optional<MediaFile> getFileById(Long id) {
        return mediaFileRepository.findById(id);
    }

    @Transactional(readOnly = true)
    public Optional<MediaFile> getFileByName(String fileName) {
        return mediaFileRepository.findByFileName(fileName);
    }

    @Transactional(readOnly = true)
    public Optional<MediaFile> getPublicFileByMediaKey(String mediaKey) {
        if (mediaKey == null || mediaKey.isBlank()) return Optional.empty();
        return mediaFileRepository.findByMediaKeyAndIsPublicTrue(
                mediaKey.trim().toUpperCase(Locale.ROOT)
        );
    }

    @Transactional(readOnly = true)
    public List<MediaFile> getFilesByCategory(String category) {
        return mediaFileRepository.findByCategoryOrderByUploadedAtDesc(
                normalizeCategory(category)
        );
    }

    @Transactional(readOnly = true)
    public List<MediaFile> getPublicImagesByCategory(String category) {
        return mediaFileRepository
                .findByCategoryAndFileTypeAndIsPublicTrueOrderByUploadedAtDesc(
                        normalizeCategory(category), "IMAGE"
                );
    }

    @Transactional(readOnly = true)
    public List<MediaFile> getFilesByType(String fileType) {
        if (fileType == null || fileType.isBlank()) {
            throw new IllegalArgumentException("File type is required.");
        }
        return mediaFileRepository.findByFileTypeOrderByUploadedAtDesc(
                fileType.trim().toUpperCase(Locale.ROOT)
        );
    }

    @Transactional(readOnly = true)
    public List<MediaFile> getAllFiles() {
        return mediaFileRepository.findAll();
    }

    @Transactional
    public void deleteFile(Long id) throws IOException {
        MediaFile media = mediaFileRepository.findById(id)
                .orElseThrow(() ->
                        new IllegalArgumentException("File not found: " + id)
                );

        Path filePath = Paths.get(media.getStoragePath())
                .toAbsolutePath()
                .normalize();

        if (!filePath.startsWith(uploadRoot)) {
            throw new IllegalArgumentException(
                    "File path is outside the configured upload directory."
            );
        }

        // Remove the physical file first. If this fails, retain the DB row.
        Files.deleteIfExists(filePath);
        mediaFileRepository.delete(media);
    }
}
