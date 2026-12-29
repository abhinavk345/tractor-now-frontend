package com.sita.enterprises.TractorNow.repository;

import com.sita.enterprises.TractorNow.entity.Equipment;
import com.sita.enterprises.TractorNow.enums.EquipmentType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

import java.util.List;

public interface EquipmentRepository
        extends JpaRepository<Equipment, Long> {

    List<Equipment> findByActiveTrue();

    List<Equipment> findByTypeAndActiveTrue(EquipmentType type);

    List<Equipment> findByVillageContainingIgnoreCaseAndActiveTrue(
            String village
    );

    List<Equipment> findByOwnerIdAndActiveTrue(Long ownerId);

    @Query("""
        SELECT e.type, COUNT(e.id)
        FROM Equipment e
        WHERE e.active = true
        GROUP BY e.type
    """)
    List<Object[]> countActiveEquipmentByType();

    @Query("""
        SELECT e.category.id, COUNT(e.id)
        FROM Equipment e
        WHERE e.active = true
          AND e.category IS NOT NULL
        GROUP BY e.category.id
    """)
    List<Object[]> countActiveEquipmentByCategory();
    long countByCategory_Id(Long categoryId);

    @Query("""
    SELECT e.category.id, COUNT(e.id)
    FROM Equipment e
    WHERE e.category IS NOT NULL
    GROUP BY e.category.id
""")
    List<Object[]> countAllEquipmentByCategory();
}