INSERT INTO master_items (item_name)
SELECT DISTINCT btrim(item)
FROM raw_master_rows
WHERE NULLIF(btrim(item), '') IS NOT NULL
ON CONFLICT (item_name) DO NOTHING;

INSERT INTO master_attribute_types (type_name)
SELECT DISTINCT btrim(main_master)
FROM raw_master_rows
WHERE NULLIF(btrim(main_master), '') IS NOT NULL
ON CONFLICT (type_name) DO NOTHING;

INSERT INTO master_values (
    source_row_number,
    item_id,
    attribute_type_id,
    master_name,
    rapnet_master,
    sort_order,
    description,
    is_round,
    is_main_shape,
    is_price_chart
)
SELECT
    source.source_row_number,
    item.id,
    attribute_type.id,
    btrim(source.master_name),
    NULLIF(btrim(source.rapnet_master), ''),
    CASE WHEN btrim(source.sort_order_no) ~ '^[0-9]+$'
        THEN btrim(source.sort_order_no)::INTEGER ELSE NULL END,
    NULLIF(btrim(source.description), ''),
    CASE lower(btrim(source.is_round))
        WHEN 'yes' THEN TRUE WHEN 'true' THEN TRUE WHEN '1' THEN TRUE
        WHEN 'no' THEN FALSE WHEN 'false' THEN FALSE WHEN '0' THEN FALSE
        ELSE NULL END,
    CASE lower(btrim(source.is_main_shape))
        WHEN 'yes' THEN TRUE WHEN 'true' THEN TRUE WHEN '1' THEN TRUE
        WHEN 'no' THEN FALSE WHEN 'false' THEN FALSE WHEN '0' THEN FALSE
        ELSE NULL END,
    CASE lower(btrim(source.is_price_chart))
        WHEN 'yes' THEN TRUE WHEN 'true' THEN TRUE WHEN '1' THEN TRUE
        WHEN 'no' THEN FALSE WHEN 'false' THEN FALSE WHEN '0' THEN FALSE
        ELSE NULL END
FROM raw_master_rows AS source
JOIN master_items AS item ON item.item_name = btrim(source.item)
JOIN master_attribute_types AS attribute_type
    ON attribute_type.type_name = btrim(source.main_master)
WHERE NULLIF(btrim(source.master_name), '') IS NOT NULL
  AND btrim(source.master_name) <> '-'
ON CONFLICT (source_row_number) DO NOTHING;

INSERT INTO master_value_aliases (master_value_id, alias_position, alias)
SELECT master_value.id, alias.alias_position, btrim(alias.alias)
FROM raw_master_rows AS source
JOIN master_values AS master_value ON master_value.source_row_number = source.source_row_number
CROSS JOIN LATERAL (VALUES
    (1, source.alias1_export_name),
    (2, source.alias2_name),
    (3, source.alias3_name),
    (4, source.alias4_name),
    (5, source.alias5_name),
    (6, source.alias6_name),
    (7, source.alias7_name),
    (8, source.alias8_name),
    (9, source.alias9_name),
    (10, source.alias10_name)
) AS alias_entry(alias_position, alias_text)
WHERE NULLIF(btrim(alias_entry.alias_text), '') IS NOT NULL
  AND btrim(alias_entry.alias_text) <> '-'
ON CONFLICT (master_value_id, alias_position) DO NOTHING;

INSERT INTO metal_types (code, name, source_item)
VALUES
    ('GOLD', 'Gold', 'GOLD'),
    ('SILVER', 'Silver', 'SILVER'),
    ('PLATINUM', 'Platinum', 'Platinum')
ON CONFLICT (code) DO NOTHING;

INSERT INTO metal_colors (metal_type_id, color_name, source_row_number)
SELECT metal.id, btrim(master_value.master_name), master_value.source_row_number
FROM master_values AS master_value
JOIN master_items AS item ON item.id = master_value.item_id
JOIN master_attribute_types AS attribute_type ON attribute_type.id = master_value.attribute_type_id
JOIN metal_types AS metal ON metal.code = 'GOLD'
WHERE upper(item.item_name) = 'GOLD'
  AND upper(attribute_type.type_name) = 'COLOR'
  AND lower(btrim(master_value.master_name)) NOT IN ('', '-', 'mix')
ON CONFLICT (metal_type_id, color_name) DO NOTHING;

INSERT INTO metal_purities (metal_type_id, purity_code, karat_value, source_row_number)
SELECT
    metal.id,
    upper(btrim(master_value.master_name)),
    substring(upper(btrim(master_value.master_name)) FROM '^([0-9]+)K$')::NUMERIC(4, 2),
    master_value.source_row_number
FROM master_values AS master_value
JOIN master_items AS item ON item.id = master_value.item_id
JOIN master_attribute_types AS attribute_type ON attribute_type.id = master_value.attribute_type_id
JOIN metal_types AS metal ON metal.code = 'GOLD'
WHERE upper(item.item_name) = 'GOLD'
  AND upper(attribute_type.type_name) = 'SIZE'
  AND upper(btrim(value.master_name)) ~ '^[0-9]+K$'
ON CONFLICT (metal_type_id, purity_code) DO NOTHING;

INSERT INTO diamond_shapes (source_item, shape_name, source_row_number)
SELECT DISTINCT ON (item.item_name, btrim(master_value.master_name))
    item.item_name, btrim(master_value.master_name), master_value.source_row_number
FROM master_values AS master_value
JOIN master_items AS item ON item.id = master_value.item_id
JOIN master_attribute_types AS attribute_type ON attribute_type.id = master_value.attribute_type_id
WHERE upper(item.item_name) IN ('LAB GROWN', 'LG SOLITAIRE')
  AND upper(attribute_type.type_name) = 'SHAPE'
ORDER BY item.item_name, btrim(master_value.master_name), master_value.source_row_number
ON CONFLICT (source_item, shape_name) DO NOTHING;

INSERT INTO diamond_sizes (source_item, size_label, source_row_number)
SELECT DISTINCT ON (item.item_name, btrim(master_value.master_name))
    item.item_name, btrim(master_value.master_name), master_value.source_row_number
FROM master_values AS master_value
JOIN master_items AS item ON item.id = master_value.item_id
JOIN master_attribute_types AS attribute_type ON attribute_type.id = master_value.attribute_type_id
WHERE upper(item.item_name) IN ('LAB GROWN', 'LG SOLITAIRE')
  AND upper(attribute_type.type_name) = 'SIZE'
ORDER BY item.item_name, btrim(master_value.master_name), master_value.source_row_number
ON CONFLICT (source_item, size_label) DO NOTHING;

INSERT INTO diamond_colors (source_item, color_name, source_row_number)
SELECT DISTINCT ON (item.item_name, btrim(master_value.master_name))
    item.item_name, btrim(master_value.master_name), master_value.source_row_number
FROM master_values AS master_value
JOIN master_items AS item ON item.id = master_value.item_id
JOIN master_attribute_types AS attribute_type ON attribute_type.id = master_value.attribute_type_id
WHERE upper(item.item_name) IN ('LAB GROWN', 'LG SOLITAIRE')
  AND upper(attribute_type.type_name) = 'COLOR'
ORDER BY item.item_name, btrim(master_value.master_name), master_value.source_row_number
ON CONFLICT (source_item, color_name) DO NOTHING;

INSERT INTO diamond_clarities (source_item, clarity_name, source_row_number)
SELECT DISTINCT ON (item.item_name, btrim(master_value.master_name))
    item.item_name, btrim(master_value.master_name), master_value.source_row_number
FROM master_values AS master_value
JOIN master_items AS item ON item.id = master_value.item_id
JOIN master_attribute_types AS attribute_type ON attribute_type.id = master_value.attribute_type_id
WHERE upper(item.item_name) IN ('LAB GROWN', 'LG SOLITAIRE')
  AND upper(attribute_type.type_name) = 'CLARITY'
ORDER BY item.item_name, btrim(master_value.master_name), master_value.source_row_number
ON CONFLICT (source_item, clarity_name) DO NOTHING;

INSERT INTO diamond_cuts (source_item, cut_name, source_row_number)
SELECT DISTINCT ON (item.item_name, btrim(master_value.master_name))
    item.item_name, btrim(master_value.master_name), master_value.source_row_number
FROM master_values AS master_value
JOIN master_items AS item ON item.id = master_value.item_id
JOIN master_attribute_types AS attribute_type ON attribute_type.id = master_value.attribute_type_id
WHERE upper(item.item_name) IN ('LAB GROWN', 'LG SOLITAIRE')
  AND upper(attribute_type.type_name) = 'CUT'
ORDER BY item.item_name, btrim(master_value.master_name), master_value.source_row_number
ON CONFLICT (source_item, cut_name) DO NOTHING;

INSERT INTO lab_grown_gemstone_shapes (shape_name, source_row_number)
SELECT DISTINCT ON (btrim(master_value.master_name))
    btrim(master_value.master_name), master_value.source_row_number
FROM master_values AS master_value
JOIN master_items AS item ON item.id = master_value.item_id
JOIN master_attribute_types AS attribute_type ON attribute_type.id = master_value.attribute_type_id
WHERE upper(item.item_name) = 'GEMSTONE LAB GROWN'
  AND upper(attribute_type.type_name) = 'SHAPE'
ORDER BY btrim(master_value.master_name), master_value.source_row_number
ON CONFLICT (shape_name) DO NOTHING;

INSERT INTO lab_grown_gemstone_sizes (size_label, source_row_number)
SELECT DISTINCT ON (btrim(master_value.master_name))
    btrim(master_value.master_name), master_value.source_row_number
FROM master_values AS master_value
JOIN master_items AS item ON item.id = master_value.item_id
JOIN master_attribute_types AS attribute_type ON attribute_type.id = master_value.attribute_type_id
WHERE upper(item.item_name) = 'GEMSTONE LAB GROWN'
  AND upper(attribute_type.type_name) = 'SIZE'
  AND btrim(master_value.master_name) <> '-'
ORDER BY btrim(master_value.master_name), master_value.source_row_number
ON CONFLICT (size_label) DO NOTHING;

INSERT INTO lab_grown_gemstone_colors (color_name, source_row_number)
SELECT DISTINCT ON (btrim(master_value.master_name))
    btrim(master_value.master_name), master_value.source_row_number
FROM master_values AS master_value
JOIN master_items AS item ON item.id = master_value.item_id
JOIN master_attribute_types AS attribute_type ON attribute_type.id = master_value.attribute_type_id
WHERE upper(item.item_name) = 'GEMSTONE LAB GROWN'
  AND upper(attribute_type.type_name) = 'COLOR'
ORDER BY btrim(master_value.master_name), master_value.source_row_number
ON CONFLICT (color_name) DO NOTHING;

INSERT INTO lab_grown_gemstone_clarities (clarity_name, source_row_number)
SELECT DISTINCT ON (btrim(master_value.master_name))
    btrim(master_value.master_name), master_value.source_row_number
FROM master_values AS master_value
JOIN master_items AS item ON item.id = master_value.item_id
JOIN master_attribute_types AS attribute_type ON attribute_type.id = master_value.attribute_type_id
WHERE upper(item.item_name) = 'GEMSTONE LAB GROWN'
  AND upper(attribute_type.type_name) = 'CLARITY'
ORDER BY btrim(master_value.master_name), master_value.source_row_number
ON CONFLICT (clarity_name) DO NOTHING;

INSERT INTO lab_grown_gemstone_cuts (cut_name, source_row_number)
SELECT DISTINCT ON (btrim(master_value.master_name))
    btrim(master_value.master_name), master_value.source_row_number
FROM master_values AS master_value
JOIN master_items AS item ON item.id = master_value.item_id
JOIN master_attribute_types AS attribute_type ON attribute_type.id = master_value.attribute_type_id
WHERE upper(item.item_name) = 'GEMSTONE LAB GROWN'
  AND upper(attribute_type.type_name) = 'CUT'
ORDER BY btrim(master_value.master_name), master_value.source_row_number
ON CONFLICT (cut_name) DO NOTHING;
