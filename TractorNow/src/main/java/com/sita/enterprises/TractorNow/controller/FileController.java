package com.sita.enterprises.TractorNow.controller;

import com.sita.enterprises.TractorNow.dto.media.MediaFileResponse;
import com.sita.enterprises.TractorNow.entity.MediaFile;
import com.sita.enterprises.TractorNow.service.FileStorageService;

import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.util.List;

@RestController
@RequestMapping("/api/files")
@CrossOrigin(origins = {
        "http://localhost:5173",
        "http://localhost:3000"
})
public class FileController {

    private final FileStorageService fileStorageService;

    public FileController(FileStorageService fileStorageService) {
        this.fileStorageService = fileStorageService;
    }

    /**
     * Multipart upload.
     * Required: file, category
     * Optional: mediaKey, altText, isPublic
     */
    @PostMapping(value = "/upload", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<?> uploadFile(
            @RequestParam("file") MultipartFile file,
            @RequestParam("category") String category,
            @RequestParam(value = "mediaKey", required = false) String mediaKey,
            @RequestParam(value = "altText", required = false) String altText,
            @RequestParam(value = "isPublic", defaultValue = "false") boolean isPublic
    ) {
        try {
            MediaFile uploaded = fileStorageService.storeFile(
                    file, category, mediaKey, altText, isPublic
            );
            return ResponseEntity.status(HttpStatus.CREATED).body(uploaded);
        } catch (IllegalArgumentException e) {
            return ResponseEntity.badRequest().body(e.getMessage());
        } catch (IOException e) {
            return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR)
                    .body("Unable to store file.");
        }
    }

    /**
     * Public image lookup for pages that render before login.
     * Only files explicitly marked isPublic=true and fileType=IMAGE are returned.
     */
    @GetMapping("/public/category/{category}")
    public ResponseEntity<List<MediaFileResponse>> getPublicImagesByCategory(
            @PathVariable String category
    ) {
        List<MediaFileResponse> response = fileStorageService
                .getPublicImagesByCategory(category)
                .stream()
                .map(MediaFileResponse::from)
                .toList();

        return ResponseEntity.ok(response);
    }

    /**
     * Public lookup by stable logical key, e.g. APP_LOGO or CATEGORY_TRACTOR.
     */
    @GetMapping("/public/key/{mediaKey}")
    public ResponseEntity<MediaFileResponse> getPublicFileByKey(
            @PathVariable String mediaKey
    ) {
        return fileStorageService.getPublicFileByMediaKey(mediaKey)
                .filter(file -> "IMAGE".equalsIgnoreCase(file.getFileType()))
                .map(MediaFileResponse::from)
                .map(ResponseEntity::ok)
                .orElseGet(() -> ResponseEntity.notFound().build());
    }

    // Existing authenticated metadata APIs are retained for compatibility.
    @GetMapping("/{id}")
    public ResponseEntity<?> getFileById(@PathVariable Long id) {
        return fileStorageService.getFileById(id)
                .<ResponseEntity<?>>map(ResponseEntity::ok)
                .orElseGet(() -> ResponseEntity.notFound().build());
    }

    @GetMapping
    public ResponseEntity<List<MediaFile>> getAllFiles() {
        return ResponseEntity.ok(fileStorageService.getAllFiles());
    }

    @GetMapping("/category/{category}")
    public ResponseEntity<List<MediaFile>> getFilesByCategory(
            @PathVariable String category
    ) {
        return ResponseEntity.ok(fileStorageService.getFilesByCategory(category));
    }

    @GetMapping("/type/{fileType}")
    public ResponseEntity<List<MediaFile>> getFilesByType(
            @PathVariable String fileType
    ) {
        return ResponseEntity.ok(fileStorageService.getFilesByType(fileType));
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<?> deleteFile(@PathVariable Long id) {
        try {
            fileStorageService.deleteFile(id);
            return ResponseEntity.ok("File deleted successfully.");
        } catch (IllegalArgumentException e) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND).body(e.getMessage());
        } catch (IOException e) {
            return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR)
                    .body("Unable to delete file.");
        }
    }
}
