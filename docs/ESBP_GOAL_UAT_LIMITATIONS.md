# ES&BP Goal Create/Edit — UAT / known limitations

## Save as Template (Edit flow)

- **Current behavior:** Choosing **Save as Template** on **Edit Goal** (or after an update) invokes the library snapshot writer with a **new** generated Goal template id on each save. It does **not** update an existing library template in place.
- **Status:** Accepted for current UAT; treat as a **known limitation**.
- **Future enhancement:** Optional “link to existing Goal template” or “bump version of template X” workflow, plus explicit UX for template identity when updating.

## API vs Web UI (yearly budget grid)

- **Web UI:** When valid **Start Year** and **End Year** are set, the form **must** submit a full **yearly budget** row set (one row per year in the inclusive horizon). Client-side validation enforces this.
- **Legacy / non-UI API clients:** May still omit `yearlyBudgets` entirely; server validation remains permissive when the collection is omitted (backward compatibility). Partial rows sent by API clients are still validated when any rows are present.
