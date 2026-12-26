package com.sita.enterprises.TractorNow.repository;

import com.sita.enterprises.TractorNow.entity.MediaFile;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface MediaFileRepository extends JpaRepository<MediaFile, Long> {

    Optional<MediaFile> findByFileName(String fileName);

    Optional<MediaFile> findByMediaKey(String mediaKey);

    List<MediaFile> findByCategoryOrderByUploadedAtDesc(String category);

    List<MediaFile> findByFileTypeOrderByUploadedAtDesc(String fileType);

    List<MediaFile> findByCategoryAndFileTypeOrderByUploadedAtDesc(
            String category, String fileType
    );

    List<MediaFile> findByCategoryAndFileTypeAndIsPublicTrueOrderByUploadedAtDesc(
            String category, String fileType
    );

    Optional<MediaFile> findByMediaKeyAndIsPublicTrue(String mediaKey);

    boolean existsByFileName(String fileName);

    boolean existsByMediaKey(String mediaKey);
}
