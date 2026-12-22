package com.sita.enterprises.TractorNow.repository;

import com.sita.enterprises.TractorNow.entity.EquipmentCategory;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface EquipmentCategoryRepository
        extends JpaRepository<EquipmentCategory, Long> {

    List<EquipmentCategory>
    findByActiveTrueOrderByDisplayOrderAsc();
}