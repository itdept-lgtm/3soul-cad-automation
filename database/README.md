# 3Soul master-data database

This PostgreSQL starter imports `MasterExcel.xlsx` from the `Table1` worksheet.
It contains 2,761 workbook data rows and keeps all 19 source columns in
`raw_master_rows`, with the original sheet and row numbers.
The normalized `master_items`, `master_attribute_types`, `master_values`, and
`master_value_aliases` tables keep the source taxonomy and aliases queryable.

Curated catalog tables are deliberately separate from the raw import:

- `metal_types` contains Gold, Silver, and Platinum.
- `metal_colors` and `metal_purities` use only clear Gold source values:
  `GOLD / COLOR` and karat-shaped `GOLD / SIZE` entries. Ambiguous
  `Metal / CLARITY`, `Metal / COLOR`, and other purity-like source fields are
  preserved raw but not silently mapped.
- Diamond shape, size, color, clarity, and cut lookups use only `LAB GROWN`
  and `LG SOLITAIRE` source groups. Their labels remain text as supplied,
  including mixed units and ranges in the size master.
- Lab-grown gemstone lookups are stored separately from diamond lookups.
- Natural-diamond master rows are preserved in the source tables, but are not
  copied into the curated lab-grown diamond tables.

No price/rate records are invented or loaded from this workbook.

The source contains 343 non-placeholder sizes in `LAB GROWN` (342 distinct
labels) and 50 in `LG SOLITAIRE`. These are stored as text so ranges, carat
bands, and millimetre dimensions are not incorrectly converted into a single
numeric measurement.

## Create and seed the local database

Install PostgreSQL for Windows and ensure its server is running. Open a
PowerShell terminal in the project root (`C:\Users\ADMIN\Downloads\CAD`) and run:

```powershell
psql -U postgres -d postgres -f database\setup.psql
```

The setup script creates the `threesoul` database if needed, creates the
tables, imports `master_excel_source.csv`, and seeds the normalized catalogs.
PostgreSQL will prompt for the `postgres` user's password if required. The
source CSV path is relative to the project root.

To review imported counts and the approved metal values:

```powershell
psql -U postgres -d threesoul -f database\verify.sql
```
