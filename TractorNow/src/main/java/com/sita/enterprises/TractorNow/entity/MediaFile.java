package com.sita.enterprises.TractorNow.entity;

import jakarta.persistence.*;
import lombok.Data;

import java.time.LocalDateTime;


@Entity
@Table(
        name = "media_files",
        indexes = {
                @Index(name = "idx_media_category_type_public", columnList = "category,file_type,is_public"),
                @Index(name = "idx_media_uploaded_at", columnList = "uploaded_at")
        }
)
@Data
public class MediaFile {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "file_name", nullable = false, unique = true, length = 255)
    private String fileName;

    @Column(name = "original_name", nullable = false, length = 255)
    private String originalName;

    @Column(name = "file_type", nullable = false, length = 50)
    private String fileType;

    @Column(name = "category", nullable = false, length = 100)
    private String category;

    @Column(name = "media_key", unique = true, length = 120)
    private String mediaKey;

    @Column(name = "alt_text", length = 500)
    private String altText;

    @Column(name = "is_public", nullable = false)
    private Boolean isPublic = false;

    @Column(name = "storage_path", nullable = false, length = 1000)
    private String storagePath;

    @Column(name = "file_url", nullable = false, length = 1000)
    private String fileUrl;

    @Column(name = "content_type", length = 150)
    private String contentType;

    @Column(name = "file_size")
    private Long fileSize;

    @Column(name = "uploaded_at", nullable = false)
    private LocalDateTime uploadedAt;

    @PrePersist
    protected void onCreate() {
        if (uploadedAt == null) {
            uploadedAt = LocalDateTime.now();
        }
        if (isPublic == null) {
            isPublic = false;
        }
    }

}
