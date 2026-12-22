package com.sita.enterprises.TractorNow.entity;

import jakarta.persistence.*;
import lombok.*;

@Entity
@Table(name = "equipment_categories")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class EquipmentCategory {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, unique = true)
    private String name;

    private String translationKey;

    @Column(nullable = false, length = 500)
    private String imageUrl;

    private Boolean active = true;

    private Integer displayOrder;
}