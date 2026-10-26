SELECT 'raw_master_rows' AS table_name, count(*) AS row_count FROM raw_master_rows
UNION ALL
SELECT 'master_values', count(*) FROM master_values
UNION ALL
SELECT 'master_value_aliases', count(*) FROM master_value_aliases
UNION ALL
SELECT 'metal_types', count(*) FROM metal_types
UNION ALL
SELECT 'metal_colors', count(*) FROM metal_colors
UNION ALL
SELECT 'metal_purities', count(*) FROM metal_purities
UNION ALL
SELECT 'diamond_shapes', count(*) FROM diamond_shapes
UNION ALL
SELECT 'diamond_sizes', count(*) FROM diamond_sizes
UNION ALL
SELECT 'diamond_colors', count(*) FROM diamond_colors
UNION ALL
SELECT 'diamond_clarities', count(*) FROM diamond_clarities
UNION ALL
SELECT 'diamond_cuts', count(*) FROM diamond_cuts
UNION ALL
SELECT 'lab_grown_gemstone_shapes', count(*) FROM lab_grown_gemstone_shapes
UNION ALL
SELECT 'lab_grown_gemstone_sizes', count(*) FROM lab_grown_gemstone_sizes
UNION ALL
SELECT 'lab_grown_gemstone_colors', count(*) FROM lab_grown_gemstone_colors
UNION ALL
SELECT 'lab_grown_gemstone_clarities', count(*) FROM lab_grown_gemstone_clarities
UNION ALL
SELECT 'lab_grown_gemstone_cuts', count(*) FROM lab_grown_gemstone_cuts
ORDER BY table_name;

SELECT code, name, source_item
FROM metal_types
ORDER BY name;

SELECT metal.name AS metal, purity.purity_code, purity.karat_value
FROM metal_purities AS purity
JOIN metal_types AS metal ON metal.id = purity.metal_type_id
ORDER BY metal.name, purity.karat_value;

SELECT color_name
FROM metal_colors
JOIN metal_types AS metal ON metal.id = metal_type_id
WHERE metal.code = 'GOLD'
ORDER BY color_name;

SELECT 'shape' AS attribute, source_item, count(*) AS value_count FROM diamond_shapes GROUP BY source_item
UNION ALL
SELECT 'size', source_item, count(*) FROM diamond_sizes GROUP BY source_item
UNION ALL
SELECT 'color', source_item, count(*) FROM diamond_colors GROUP BY source_item
UNION ALL
SELECT 'clarity', source_item, count(*) FROM diamond_clarities GROUP BY source_item
UNION ALL
SELECT 'cut', source_item, count(*) FROM diamond_cuts GROUP BY source_item
ORDER BY attribute, source_item;
