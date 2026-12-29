package com.sita.enterprises.TractorNow.service.impl;

import com.sita.enterprises.TractorNow.dto.equipment.EquipmentRequest;
import com.sita.enterprises.TractorNow.entity.Equipment;
import com.sita.enterprises.TractorNow.entity.EquipmentCategory;
import com.sita.enterprises.TractorNow.entity.User;
import com.sita.enterprises.TractorNow.enums.EquipmentType;
import com.sita.enterprises.TractorNow.enums.UserRole;
import com.sita.enterprises.TractorNow.repository.EquipmentCategoryRepository;
import com.sita.enterprises.TractorNow.repository.EquipmentRepository;
import com.sita.enterprises.TractorNow.repository.UserRepository;
import com.sita.enterprises.TractorNow.service.EquipmentService;
import lombok.RequiredArgsConstructor;
import org.jspecify.annotations.Nullable;
import org.springframework.security.core.Authentication;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.*;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
@Transactional
public class EquipmentServiceImpl implements EquipmentService {

    private final EquipmentRepository equipmentRepository;
    private final UserRepository userRepository;
    private final EquipmentCategoryRepository categoryRepository;


    @Override
    @Transactional(readOnly = true)
    public Object getAll() {

        return equipmentRepository
                .findByActiveTrue()
                .stream()
                .map(this::toResponse)
                .collect(Collectors.toList());
    }

    @Override
    @Transactional(readOnly = true)
    public Object getById(Long id) {

        Equipment equipment = equipmentRepository
                .findById(id)
                .orElseThrow(() ->
                        new NoSuchElementException(
                                "Equipment not found with id: " + id
                        ));

        return toResponse(equipment);
    }

    @Override
    @Transactional(readOnly = true)
    public Object search(
            String search,
            EquipmentType category,
            Boolean available,
            Boolean operator,
            Double maxDistance,
            Double maxPrice,
            String sortBy
    ) {

        List<Equipment> equipmentList =
                equipmentRepository.findByActiveTrue();

        String searchText =
                search == null
                        ? ""
                        : search.trim().toLowerCase();

        List<Map<String, Object>> result =
                equipmentList.stream()

                        .filter(e -> {

                            if (searchText.isEmpty()) {
                                return true;
                            }

                            return contains(e.getName(), searchText)
                                    || contains(e.getVillage(), searchText)
                                    || contains(e.getDistrict(), searchText);
                        })

                        .filter(e ->
                                category == null
                                        || e.getType() == category
                        )

                        .filter(e ->
                                available == null
                                        || Objects.equals(
                                                e.getAvailable(),
                                                available
                                        )
                        )

                        .filter(e ->
                                operator == null
                                        || Objects.equals(
                                                e.getOperatorAvailable(),
                                                operator
                                        )
                        )

                        .filter(e ->
                                maxPrice == null
                                        || e.getPricePerHour() <= maxPrice
                        )

                        .map(this::toResponse)

                        .filter(e -> {

                            if (maxDistance == null) {
                                return true;
                            }

                            Object distance =
                                    e.get("distance");

                            if (distance == null) {
                                return true;
                            }

                            return ((Number) distance)
                                    .doubleValue()
                                    <= maxDistance;
                        })

                        .collect(Collectors.toList());

        sortResult(result, sortBy);

        return result;
    }


    @Override
    @Transactional(readOnly = true)
    public Object nearby(
            Double latitude,
            Double longitude,
            Double radius
    ) {

        validateCoordinates(latitude, longitude);

        double searchRadius = radius == null ? 20.0 : radius;

        if (searchRadius <= 0) {
            throw new IllegalArgumentException(
                    "Radius must be greater than zero"
            );
        }

        List<Map<String, Object>> result =
                equipmentRepository
                        .findByActiveTrue()
                        .stream()
                        .map(e -> {

                            Map<String, Object> response =
                                    toResponse(e);

                            if (e.getLatitude() != null
                                    && e.getLongitude() != null) {

                                double distance =
                                        calculateDistance(
                                                latitude,
                                                longitude,
                                                e.getLatitude(),
                                                e.getLongitude()
                                        );

                                response.put(
                                        "distance",
                                        Math.round(distance * 100.0) / 100.0
                                );

                                response.put("distanceAvailable", true);

                            } else {
                                response.put("distance", null);
                                response.put("distanceAvailable", false);
                            }

                            return response;
                        })

                        .filter(e -> {

                            Object distance = e.get("distance");

                            // Include equipment without GPS coordinates.
                            if (distance == null) {
                                return true;
                            }

                            return ((Number) distance).doubleValue()
                                    <= searchRadius;
                        })

                        .sorted(
                Comparator
                        .comparing(
                                (Map<String, Object> e) ->
                                        e.get("distance") == null
                        )
                        .thenComparingDouble(
                                e -> e.get("distance") == null
                                        ? Double.MAX_VALUE
                                        : ((Number) e.get("distance")).doubleValue()
                        )
        )

                        .collect(Collectors.toList());

        return result;
    }


    @Override
    public Object create(EquipmentRequest request) {

        validateEquipmentRequest(request);

        User owner = userRepository
                .findById(request.getOwnerId())
                .orElseThrow(() ->
                        new NoSuchElementException(
                                "Owner not found"
                        ));

        if (owner.getRole() != UserRole.EQUIPMENT_OWNER) {
            throw new IllegalArgumentException(
                    "Only equipment owners can add equipment"
            );
        }

        Equipment equipment = new Equipment();

        mapRequestToEntity(request, equipment);

        equipment.setOwner(owner);
        equipment.setActive(true);

        if (equipment.getAvailable() == null) {
            equipment.setAvailable(true);
        }

        Equipment saved =
                equipmentRepository.save(equipment);

        return toResponse(saved);
    }

    @Override
    public Object update(
            Long id,
            EquipmentRequest request
    ) {

        validateEquipmentRequest(request);

        Equipment equipment =
                equipmentRepository.findById(id)
                        .orElseThrow(() ->
                                new NoSuchElementException(
                                        "Equipment not found"
                                ));

        if (request.getOwnerId() != null) {

            User owner =
                    userRepository.findById(
                                    request.getOwnerId()
                            )
                            .orElseThrow(() ->
                                    new NoSuchElementException(
                                            "Owner not found"
                                    ));

            if (owner.getRole()
                    != UserRole.EQUIPMENT_OWNER) {

                throw new IllegalArgumentException(
                        "Invalid equipment owner"
                );
            }

            equipment.setOwner(owner);
        }

        mapRequestToEntity(request, equipment);

        Equipment saved =
                equipmentRepository.save(equipment);

        return toResponse(saved);
    }

    @Override
    public void delete(Long id) {

        Equipment equipment =
                equipmentRepository.findById(id)
                        .orElseThrow(() ->
                                new NoSuchElementException(
                                        "Equipment not found"
                                ));

        // Soft delete
        equipment.setActive(false);
        equipment.setAvailable(false);

        equipmentRepository.save(equipment);
    }

    @Override
    public Object updateAvailability(
            Long id,
            Boolean available
    ) {

        if (available == null) {
            throw new IllegalArgumentException(
                    "Availability value is required"
            );
        }

        Equipment equipment =
                equipmentRepository.findById(id)
                        .orElseThrow(() ->
                                new NoSuchElementException(
                                        "Equipment not found"
                                ));

        equipment.setAvailable(available);

        return toResponse(
                equipmentRepository.save(equipment)
        );
    }

    @Override
    @Transactional(readOnly = true)
    public Object getCategoryCounts() {

        Map<Long, Long> counts = new HashMap<>();

        for (Object[] row :
                equipmentRepository.countActiveEquipmentByCategory()) {

            counts.put(
                    ((Number) row[0]).longValue(),
                    ((Number) row[1]).longValue()
            );
        }

        return categoryRepository
                .findByActiveTrueOrderByDisplayOrderAsc()
                .stream()
                .map(category -> {
                    Map<String, Object> result = new LinkedHashMap<>();

                    result.put("id", category.getId());
                    result.put("name", category.getName());
                    result.put("imageUrl", category.getImageUrl());
                    result.put(
                            "count",
                            counts.getOrDefault(category.getId(), 0L)
                    );

                    return result;
                })
                .collect(Collectors.toList());
    }

    @Override
    @Transactional(readOnly = true)
    public Object getOwnerEquipment(Long ownerId) {

        return equipmentRepository
                .findByOwnerIdAndActiveTrue(ownerId)
                .stream()
                .map(this::toResponse)
                .collect(Collectors.toList());
    }

    private void mapRequestToEntity(
            EquipmentRequest request,
            Equipment equipment
    ) {

        equipment.setName(request.getName());

        EquipmentCategory category = null;

        if (request.getCategoryId() != null) {

            // Resolve the selected dynamic category.
            category = categoryRepository
                    .findById(request.getCategoryId())
                    .orElseThrow(() ->
                            new NoSuchElementException(
                                    "Equipment category not found."
                            )
                    );

            if (!Boolean.TRUE.equals(category.getActive())) {
                throw new IllegalArgumentException(
                        "Selected category is inactive."
                );
            }

            equipment.setCategory(category);

            // Preserve the legacy enum when supplied by older frontend code.
            // Otherwise, derive it from the selected category name.
            EquipmentType legacyType = request.getType();

            if (legacyType == null) {
                try {
                    legacyType = EquipmentType.valueOf(
                            category.getName()
                                    .trim()
                                    .toUpperCase(Locale.ROOT)
                                    .replaceAll("[\\s-]+", "_")
                    );
                } catch (IllegalArgumentException ex) {
                    legacyType = EquipmentType.OTHER;
                }
            }

            equipment.setType(legacyType);

        } else if (request.getType() != null) {

            // Backward compatibility for older API clients.
            equipment.setType(request.getType());

            category = categoryRepository
                    .findByNameIgnoreCase(request.getType().name())
                    .orElse(null);

            equipment.setCategory(category);

        } else {
            throw new IllegalArgumentException(
                    "Please select an equipment category."
            );
        }

        // Basic equipment details
        equipment.setDescription(request.getDescription());
        equipment.setPricePerHour(request.getPricePerHour());

        // Location details
        equipment.setVillage(request.getVillage());
        equipment.setDistrict(request.getDistrict());
        equipment.setState(request.getState());
        equipment.setPincode(request.getPincode());
        equipment.setLatitude(request.getLatitude());
        equipment.setLongitude(request.getLongitude());

        // Operator and image details
        equipment.setOperatorAvailable(request.getOperatorAvailable());
        equipment.setImageUrl(request.getImageUrl());

        // Availability
        if (request.getAvailable() != null) {
            equipment.setAvailable(request.getAvailable());
        }
    }

//    private void mapRequestToEntity(
//            EquipmentRequest request,
//            Equipment equipment
//    ) {
//
//        equipment.setName(request.getName());
//
//        EquipmentCategory category = null;
//
//        if (request.getCategoryId() != null) {
//            category = categoryRepository
//                    .findById(request.getCategoryId())
//                    .orElseThrow(() ->
//                            new NoSuchElementException(
//                                    "Equipment category not found."
//                            )
//                    );
//
//            if (!Boolean.TRUE.equals(category.getActive())) {
//                throw new IllegalArgumentException(
//                        "Selected category is inactive."
//                );
//            }
//
//            equipment.setCategory(category);
//
//            // Legacy enum compatibility.
//            try {
//                equipment.setType(
//                        EquipmentType.valueOf(
//                                category.getName()
//                                        .trim()
//                                        .toUpperCase(Locale.ROOT)
//                                        .replaceAll("[\\s-]+", "_")
//                        )
//                );
//            } catch (IllegalArgumentException ex) {
//                equipment.setType(EquipmentType.OTHER);
//            }
//
//        } else if (request.getType() != null) {
//
//            // Backward compatibility for older API clients.
//            equipment.setType(request.getType());
//
//            category = categoryRepository
//                    .findByNameIgnoreCase(request.getType().name())
//                    .orElse(null);
//
//            equipment.setCategory(category);
//
//        } else {
//            throw new IllegalArgumentException(
//                    "Please select an equipment category."
//            );
//        }
//
//        equipment.setDescription(request.getDescription());
//        equipment.setPricePerHour(request.getPricePerHour());
//        equipment.setVillage(request.getVillage());
//        equipment.setDistrict(request.getDistrict());
//        equipment.setState(request.getState());
//        equipment.setPincode(request.getPincode());
//        equipment.setLatitude(request.getLatitude());
//        equipment.setLongitude(request.getLongitude());
//        equipment.setOperatorAvailable(request.getOperatorAvailable());
//        equipment.setImageUrl(request.getImageUrl());
//
//        if (request.getAvailable() != null) {
//            equipment.setAvailable(request.getAvailable());
//        }
//    }


    @Override
    public Object update(
            Long id,
            EquipmentRequest request,
            Long loggedInUserId
    ) {

        Equipment equipment = equipmentRepository.findById(id)
                .orElseThrow(() ->
                        new NoSuchElementException("Equipment not found")
                );

        // Verify that the logged-in user owns this equipment.
        if (equipment.getOwner() == null ||
                !equipment.getOwner().getId().equals(loggedInUserId)) {
            throw new SecurityException(
                    "You are not authorized to update this equipment"
            );
        }

        validateEquipmentRequest(request);

        mapRequestToEntity(request, equipment);

        Equipment saved = equipmentRepository.save(equipment);

        return toResponse(saved);
    }

//    @Transactional
//    public List<Equipment> saveMultipleEquipment(
//            List<EquipmentRequest> requests,
//            Authentication authentication) {
//
//        User owner = getAuthenticatedOwner(authentication);
//
//        List<Equipment> equipmentList = requests.stream()
//                .map(request -> {
//                    Equipment equipment = new Equipment();
//
//                    equipment.setName(request.getName());
//                    equipment.setType(request.getType());
//                    equipment.setDescription(request.getDescription());
//                    equipment.setPricePerHour(request.getPricePerHour());
//                    equipment.setVillage(request.getVillage());
//                    equipment.setImageUrl(request.getImageUrl());
//                    equipment.setAvailable(request.getAvailable());
//                    equipment.setOwner(owner);
//
//                    return equipment;
//                })
//                .toList();
//
//        return equipmentRepository.saveAll(equipmentList);
//    }


    @Override
    @Transactional
    public List<Map<String, Object>> saveMultipleEquipment(
            List<EquipmentRequest> requests,
            Authentication authentication) {

        if (requests == null || requests.isEmpty()) {
            throw new IllegalArgumentException(
                    "At least one equipment item is required."
            );
        }

        User owner = getAuthenticatedOwner(authentication);

        List<Equipment> equipmentList = requests.stream()
                .map(request -> {
                    if (request == null) {
                        throw new IllegalArgumentException(
                                "Equipment request cannot be null."
                        );
                    }

                    if (isBlank(request.getName())) {
                        throw new IllegalArgumentException(
                                "Equipment name is required."
                        );
                    }

                    if (request.getCategoryId() == null
                            && request.getType() == null) {
                        throw new IllegalArgumentException(
                                "Please select an equipment category."
                        );
                    }

                    if (request.getPricePerHour() == null
                            || request.getPricePerHour() <= 0) {
                        throw new IllegalArgumentException(
                                "Price per hour must be greater than zero."
                        );
                    }

                    if (isBlank(request.getVillage())) {
                        throw new IllegalArgumentException(
                                "Village is required."
                        );
                    }

                    Equipment equipment = new Equipment();

                    // IMPORTANT: This resolves and assigns categoryId.
                    mapRequestToEntity(request, equipment);

                    equipment.setOwner(owner);
                    equipment.setActive(true);

                    if (equipment.getAvailable() == null) {
                        equipment.setAvailable(true);
                    }

                    return equipment;
                })
                .collect(Collectors.toList());


        List<Equipment> savedEquipment =
                equipmentRepository.saveAll(equipmentList);

        // Return safe DTO-style maps instead of raw JPA entities.
        return savedEquipment.stream()
                .map(this::toResponse)
                .collect(Collectors.toList());
    }

    private User getAuthenticatedOwner(Authentication authentication) {

        if (authentication == null || !authentication.isAuthenticated()) {
            throw new IllegalStateException("User is not authenticated");
        }

        Long userId;

        try {
            userId = Long.valueOf(authentication.getName());
        } catch (NumberFormatException exception) {
            throw new IllegalStateException(
                    "Invalid authenticated user ID",
                    exception
            );
        }

        User owner = userRepository.findById(userId)
                .orElseThrow(() ->
                        new NoSuchElementException(
                                "Authenticated owner not found for ID: " + userId
                        )
                );

        boolean isOwner = authentication.getAuthorities().stream()
                .anyMatch(authority ->
                        authority.getAuthority().equals("ROLE_OWNER") ||
                                authority.getAuthority().equals("ROLE_EQUIPMENT_OWNER")
                );

        if (!isOwner) {
            throw new SecurityException(
                    "Only equipment owners can add equipment"
            );
        }

        return owner;
    }

//    private Map<String, Object> toResponse(
//            Equipment equipment
//    ) {
//
//        Map<String, Object> response =
//                new LinkedHashMap<>();
//
//        response.put("id", equipment.getId());
//        response.put("name", equipment.getName());
//        response.put("type", equipment.getType());
//        response.put(
//                "description",
//                equipment.getDescription()
//        );
//
//        response.put(
//                "pricePerHour",
//                equipment.getPricePerHour()
//        );
//
//        response.put(
//                "available",
//                equipment.getAvailable()
//        );
//
//        response.put(
//                "operatorAvailable",
//                equipment.getOperatorAvailable()
//        );
//
//        response.put(
//                "village",
//                equipment.getVillage()
//        );
//
//        response.put(
//                "district",
//                equipment.getDistrict()
//        );
//
//        response.put(
//                "state",
//                equipment.getState()
//        );
//
//        response.put(
//                "latitude",
//                equipment.getLatitude()
//        );
//
//        response.put(
//                "longitude",
//                equipment.getLongitude()
//        );
//
//        response.put(
//                "imageUrl",
//                equipment.getImageUrl()
//        );
//
//        response.put("rating", equipment.getRating());
//        response.put("reviewCount", equipment.getReviewCount());
//        response.put("active", equipment.getActive());
//
//        if (equipment.getOwner() != null) {
//
//            response.put(
//                    "ownerId",
//                    equipment.getOwner().getId()
//            );
//
//            response.put(
//                    "ownerName",
//                    equipment.getOwner().getFullName()
//            );
//
//            response.put(
//                    "categoryId",
//                    equipment.getCategory() != null
//                            ? equipment.getCategory().getId()
//                            : null
//            );
//
//            response.put(
//                    "categoryName",
//                    equipment.getCategory() != null
//                            ? equipment.getCategory().getName()
//                            : equipment.getType().name()
//            );
//        }
//
//        return response;
//    }

    private Map<String, Object> toResponse(Equipment equipment) {

        Map<String, Object> response = new LinkedHashMap<>();

        // Basic equipment information
        response.put("id", equipment.getId());
        response.put("name", equipment.getName());
        response.put("description", equipment.getDescription());

        // Legacy enum retained for backward compatibility
        response.put(
                "type",
                equipment.getType() != null
                        ? equipment.getType().name()
                        : null
        );

        // Dynamic category information
        EquipmentCategory category = equipment.getCategory();

        response.put(
                "categoryId",
                category != null
                        ? category.getId()
                        : null
        );

        response.put(
                "categoryName",
                category != null
                        ? category.getName()
                        : equipment.getType() != null
                        ? equipment.getType().name()
                        : "Uncategorized"
        );

        // Pricing and availability
        response.put("pricePerHour", equipment.getPricePerHour());
        response.put("available", equipment.getAvailable());
        response.put("operatorAvailable", equipment.getOperatorAvailable());

        // Location information
        response.put("village", equipment.getVillage());
        response.put("district", equipment.getDistrict());
        response.put("state", equipment.getState());
        response.put("pincode", equipment.getPincode());
        response.put("latitude", equipment.getLatitude());
        response.put("longitude", equipment.getLongitude());

        // Image information
        response.put("imageUrl", equipment.getImageUrl());

        // Rating information
        response.put("rating", equipment.getRating());
        response.put("reviewCount", equipment.getReviewCount());

        // Status
        response.put("active", equipment.getActive());

        // Safe owner information (never expose the complete User entity)
        if (equipment.getOwner() != null) {
            response.put("ownerId", equipment.getOwner().getId());
            response.put("ownerName", equipment.getOwner().getFullName());
        } else {
            response.put("ownerId", null);
            response.put("ownerName", null);
        }

        return response;
    }
    private void sortResult(
            List<Map<String, Object>> result,
            String sortBy
    ) {

        if (sortBy == null || sortBy.isBlank()) {
            return;
        }

        switch (sortBy.toLowerCase().trim()) {

            case "nearest":
                result.sort(
                        Comparator.comparingDouble(
                                (Map<String, Object> e) ->
                                        getDouble(e.get("distance"), Double.MAX_VALUE)
                        )
                );
                break;

            case "highest_rated":
            case "highestrated":
                result.sort(
                        Comparator.comparingDouble(
                                (Map<String, Object> e) ->
                                        getDouble(e.get("rating"), Double.MIN_VALUE)
                        ).reversed()
                );
                break;

            case "lowest":
            case "lowestprice":
            case "price_low":
                result.sort(
                        Comparator.comparingDouble(
                                (Map<String, Object> e) ->
                                        getDouble(e.get("pricePerHour"), Double.MAX_VALUE)
                        )
                );
                break;

            case "highest":
            case "highestprice":
            case "price_high":
                result.sort(
                        Comparator.comparingDouble(
                                (Map<String, Object> e) ->
                                        getDouble(e.get("pricePerHour"), 0.0)
                        ).reversed()
                );
                break;

            default:
                break;
        }
    }

    private boolean contains(
            String value,
            String search
    ) {

        return value != null
                && value.toLowerCase()
                .contains(search);
    }

    private double getDouble(
            Object value,
            double defaultValue
    ) {

        if (value instanceof Number) {
            return ((Number) value).doubleValue();
        }

        return defaultValue;
    }

    private double calculateDistance(
            double lat1,
            double lon1,
            double lat2,
            double lon2
    ) {

        final double earthRadius = 6371.0;

        double latDistance =
                Math.toRadians(lat2 - lat1);

        double lonDistance =
                Math.toRadians(lon2 - lon1);

        double a =
                Math.sin(latDistance / 2)
                        * Math.sin(latDistance / 2)
                        + Math.cos(Math.toRadians(lat1))
                        * Math.cos(Math.toRadians(lat2))
                        * Math.sin(lonDistance / 2)
                        * Math.sin(lonDistance / 2);

        double c =
                2 * Math.atan2(
                        Math.sqrt(a),
                        Math.sqrt(1 - a)
                );

        return earthRadius * c;
    }

    private void validateCoordinates(
            Double latitude,
            Double longitude
    ) {

        if (latitude == null || longitude == null) {
            throw new IllegalArgumentException(
                    "Latitude and longitude are required"
            );
        }

        if (latitude < -90 || latitude > 90) {
            throw new IllegalArgumentException(
                    "Invalid latitude"
            );
        }

        if (longitude < -180 || longitude > 180) {
            throw new IllegalArgumentException(
                    "Invalid longitude"
            );
        }
    }

    private void validateEquipmentRequest(
            EquipmentRequest request
    ) {


        if (request == null) {
            throw new IllegalArgumentException(
                    "Equipment request cannot be null"
            );
        }
        if (request.getCategoryId() == null &&
                request.getType() == null) {
            throw new IllegalArgumentException(
                    "Equipment category is required."
            );
        }

        if (isBlank(request.getName())) {
            throw new IllegalArgumentException(
                    "Equipment name is required"
            );
        }

        if (request.getPricePerHour() == null
                || request.getPricePerHour() <= 0) {

            throw new IllegalArgumentException(
                    "Price per hour must be greater than zero"
            );
        }

        if (request.getOwnerId() == null) {
            throw new IllegalArgumentException(
                    "Owner ID is required"
            );
        }

    }

    private boolean isBlank(String value) {
        return value == null
                || value.trim().isEmpty();
    }
}