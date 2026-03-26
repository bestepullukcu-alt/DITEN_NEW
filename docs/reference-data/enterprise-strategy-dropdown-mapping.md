# Enterprise Strategy Dropdown Mapping

Source workbook: `docs/reference-data/Reference & Data configuration v2.xlsx`

Reviewed workbook sheets and mapped values into the app lookup catalog for enterprise-strategy create/edit flows.

Current mappings:

- `04_Taxonomies`
  - `Goal Type` -> goal category / objective type / KPI category options
  - `Initiative Type` -> initiative type options
  - `Strategic Theme` -> objective strategic theme options
  - `Priority` -> priority options
  - `Criticality / Complexity / Sensitivity` -> initiative/project complexity and risk options
- `05_Master_Reference_Data`
  - `Business Unit` -> business unit options
  - `Region / Location` -> region options
  - `Currency` -> project currency options
  - `Fiscal Calendar` -> fiscal period fallback options
- `06_Measurement_Reporting`
  - `Unit of Measure` -> KPI / metric UOM options
  - `Aggregation Type` -> aggregation method options
  - `Reporting Frequency` -> cadence options
  - `Threshold Model` -> threshold model options
- `07_Lifecycle_Statuses`
  - `Initiative / Project Status` -> initiative/project status options
  - `Approval Status` -> approval status options
- `11_System_Defaults`
  - `PROJ-YYYY-NNNN` -> project numbering scheme hint

Values that do not exist in the workbook yet remain application-governed fallbacks until they are added to the source workbook.
