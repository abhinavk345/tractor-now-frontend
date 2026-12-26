
-- TractorNow: Default equipment seed data
-- Inserts sample records only once for each owner/name/type combination.

SET @owner_id = (
    SELECT id
    FROM users
    WHERE active = 1
    ORDER BY id ASC
    LIMIT 1
);

INSERT INTO equipment
(
    owner_id,
    name,
    type,
    description,
    price_per_hour,
    available,
    operator_available,
    village,
    district,
    state,
    pincode,
    rating,
    review_count,
    active,
    created_at,
    updated_at
)
SELECT
    @owner_id,
    sample.name,
    sample.type,
    sample.description,
    sample.price,
    TRUE,
    FALSE,
    'Rampur',
    'Saharsa',
    'Bihar',
    '852123',
    0.0,
    0,
    TRUE,
    NOW(),
    NOW()
FROM (
    SELECT 'Mahindra Tractor' AS name, 'TRACTOR' AS type,
           'Sample tractor for farming' AS description, 700.0 AS price
    UNION ALL
    SELECT 'Swaraj Tractor', 'TRACTOR', 'Sample tractor', 750.0

    UNION ALL
    SELECT 'Rotavator 5 Feet', 'ROTAVATOR', 'Soil preparation equipment', 400.0
    UNION ALL
    SELECT 'Rotavator 6 Feet', 'ROTAVATOR', 'Heavy duty rotavator', 450.0

    UNION ALL
    SELECT 'Farm Trolley', 'TROLLEY', 'Agricultural trolley', 300.0
    UNION ALL
    SELECT 'Heavy Trolley', 'TROLLEY', 'Heavy load trolley', 350.0

    UNION ALL
    SELECT 'Power Sprayer', 'SPRAYER', 'Crop spraying equipment', 150.0
    UNION ALL
    SELECT 'Battery Sprayer', 'SPRAYER', 'Battery operated sprayer', 120.0

    UNION ALL
    SELECT 'Cultivator 9 Tyne', 'CULTIVATOR', 'Cultivator equipment', 350.0
    UNION ALL
    SELECT 'Cultivator 11 Tyne', 'CULTIVATOR', 'Heavy cultivator', 400.0

    UNION ALL
    SELECT 'Combine Harvester', 'HARVESTER', 'Harvesting equipment', 1500.0
    UNION ALL
    SELECT 'Mini Harvester', 'HARVESTER', 'Mini harvesting equipment', 1200.0

    UNION ALL
    SELECT 'Paddy Thresher', 'THRESHER', 'Threshing equipment', 600.0
    UNION ALL
    SELECT 'Wheat Thresher', 'THRESHER', 'Wheat threshing equipment', 650.0

    UNION ALL
    SELECT 'Disc Plough', 'PLOUGH', 'Disc plough equipment', 300.0
    UNION ALL
    SELECT 'Mouldboard Plough', 'PLOUGH', 'Plough equipment', 350.0

    UNION ALL
    SELECT 'Seed Drill', 'SEEDER', 'Seed sowing equipment', 400.0
    UNION ALL
    SELECT 'Multi Crop Seeder', 'SEEDER', 'Multi crop seeder', 450.0

    UNION ALL
    SELECT 'Farm Equipment Other 1', 'OTHER', 'General farm equipment', 200.0
    UNION ALL
    SELECT 'Farm Equipment Other 2', 'OTHER', 'General farm equipment', 250.0
) AS sample
WHERE @owner_id IS NOT NULL
AND NOT EXISTS (
    SELECT 1
    FROM equipment existing
    WHERE existing.owner_id = @owner_id
      AND existing.name = sample.name
      AND existing.type = sample.type
);
INSERT INTO users (
    full_name,
    email,
    mobile,
    role,
    active,
    mobile_verified,
    email_verified,
    created_at,
    updated_at
)
SELECT
    'TractorNow Demo Owner',
    'demo.owner@tractornow.local',
    '0000000000',
    'EQUIPMENT_OWNER',
    TRUE,
    FALSE,
    FALSE,
    NOW(),
    NOW()
WHERE NOT EXISTS (
    SELECT 1
    FROM users
    WHERE email = 'demo.owner@tractornow.local'
);