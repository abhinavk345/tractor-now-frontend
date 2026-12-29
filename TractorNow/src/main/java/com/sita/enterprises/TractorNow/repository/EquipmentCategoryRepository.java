package com.sita.enterprises.TractorNow.repository;

import com.sita.enterprises.TractorNow.entity.EquipmentCategory;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface EquipmentCategoryRepository
        extends JpaRepository<EquipmentCategory, Long> {

    List<EquipmentCategory> findByActiveTrueOrderByDisplayOrderAsc();

    Optional<EquipmentCategory> findByNameIgnoreCase(String name);

    boolean existsByNameIgnoreCase(String name);
}