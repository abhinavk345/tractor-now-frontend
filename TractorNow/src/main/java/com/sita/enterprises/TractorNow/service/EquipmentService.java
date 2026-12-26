package com.sita.enterprises.TractorNow.service;

import com.sita.enterprises.TractorNow.dto.equipment.EquipmentRequest;
import com.sita.enterprises.TractorNow.entity.Equipment;
import com.sita.enterprises.TractorNow.enums.EquipmentType;
import org.jspecify.annotations.Nullable;
import org.springframework.security.core.Authentication;

import java.util.List;

public interface EquipmentService {

    Object getAll();

    Object getById(Long id);

    Object search(
            String search,
            EquipmentType category,
            Boolean available,
            Boolean operator,
            Double maxDistance,
            Double maxPrice,
            String sortBy
    );

    Object nearby(
            Double latitude,
            Double longitude,
            Double radius
    );

    Object create(
            EquipmentRequest request
    );

    Object update(
            Long id,
            EquipmentRequest request
    );

    void delete(Long id);

    Object updateAvailability(
            Long id,
            Boolean available
    );

    Object getOwnerEquipment(
            Long ownerId
    );

    Object getCategoryCounts();

    Object update(
            Long id,
            EquipmentRequest request,
            Long loggedInUserId
    );

    List<Equipment> saveMultipleEquipment(List<EquipmentRequest> requests, Authentication authentication);
}