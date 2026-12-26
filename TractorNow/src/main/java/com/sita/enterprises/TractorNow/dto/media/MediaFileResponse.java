package com.sita.enterprises.TractorNow.dto.media;

import com.sita.enterprises.TractorNow.entity.MediaFile;
import java.time.LocalDateTime;

/**
 * Safe metadata response for public media lookups.
 * The physical storage path is deliberately never exposed.
 */
public record MediaFileResponse(
        Long id,
        String originalName,
        String fileType,
        String category,
        String mediaKey,
        String altText,
        String fileUrl,
        String contentType,
        Long fileSize,
        LocalDateTime uploadedAt
) {
    public static MediaFileResponse from(MediaFile file) {
        return new MediaFileResponse(
                file.getId(),
                file.getOriginalName(),
                file.getFileType(),
                file.getCategory(),
                file.getMediaKey(),
                file.getAltText(),
                file.getFileUrl(),
                file.getContentType(),
                file.getFileSize(),
                file.getUploadedAt()
        );
    }
}
