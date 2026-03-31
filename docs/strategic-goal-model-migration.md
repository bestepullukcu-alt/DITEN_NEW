# Strategic Goal Model Migration Notes

## Scope
This migration separates Strategic Goal persistence/contract semantics into four bounded structures:
1. `StrategicGoal` (master data)
2. `StrategicGoalMetric` (goal metrics)
3. `StrategicGoalMetricYearlyTarget` (metric yearly targets)
4. `StrategicGoalBudgetEnvelope` (goal budget envelope)

Compatibility aliases are retained (`GoalAggregate`, `GoalMetric`, `GoalMetricYearValue`, `GoalYearlyBudgetEnvelope`, `GoalDto`, `GoalMetricDto`) so existing endpoints and UI payloads continue to work while adopting canonical fields.

## Old -> New Field Mapping

### Goal master
- `GoalAggregate.Id` -> `StrategicGoal.GoalId`
- `GoalAggregate.Name` -> `StrategicGoal.GoalTitle`
- `GoalAggregate.Statement` -> `StrategicGoal.GoalStatement`
- `GoalAggregate.PlanningHorizonStart` -> `StrategicGoal.StartDate`
- `GoalAggregate.PlanningHorizonEnd` -> `StrategicGoal.EndDate`
- `GoalAggregate.OwnerId/Owner` -> `StrategicGoal.OwnerRole`
- `GoalAggregate.PrimaryCompanyId` -> `StrategicGoal.OwnerCompanyId` (transitional)
- `GoalAggregate.OwnerDisplayName` -> `StrategicGoal.OwnerPersonId` (optional)
- `GoalAggregate.EntityScope` -> `StrategicGoal.RelatedEntityScope`
- `GoalAggregate.ScopeMode` -> `StrategicGoal.ApplicabilityMode`
- `GoalAggregate.AppliesToAllCompaniesFlag` -> `StrategicGoal.AppliesToAllCompanies`
- `GoalAggregate.ApplicableCompanyIds` -> `StrategicGoal.ApplicableCompanyIds`
- `GoalAggregate.EvidenceReference` -> `StrategicGoal.EvidenceLink`

### Metric definition
- `GoalMetric.MetricDefId` -> `StrategicGoalMetric.MetricDefinitionId`
- `GoalMetric.PolarityCode` -> `StrategicGoalMetric.DirectionPolarity`
- `GoalMetric.ThresholdModelCode` -> `StrategicGoalMetric.ThresholdModel`
- `GoalMetric.ReportingFrequencyCode` -> `StrategicGoalMetric.ReportingFrequency`

### Metric yearly targets
- `GoalMetricYearValue.Year` -> `StrategicGoalMetricYearlyTarget.Year`
- `GoalMetricYearValue.TargetValue` -> `StrategicGoalMetricYearlyTarget.TargetValue`
- `GoalMetricYearValue.ThresholdMin` -> `StrategicGoalMetricYearlyTarget.ThresholdMin`
- `GoalMetricYearValue.ThresholdMax` -> `StrategicGoalMetricYearlyTarget.ThresholdMax`
- `GoalMetricYearValue.Commentary/ThresholdCommentary` -> `StrategicGoalMetricYearlyTarget.Commentary`

### Budget envelope
- `GoalYearlyBudgetEnvelope.FundingPoolEnvelope` -> `StrategicGoalBudgetEnvelope.FundingPool`
- `GoalYearlyBudgetEnvelope.EbitdaTarget` -> `StrategicGoalBudgetEnvelope.EbitdaTarget`
- Budget rows now carry `GoalId` as part of canonical envelope shape.

## Rule Alignment
- KPI and budget remain nested under dedicated structures (`Metrics`, `YearlyBudgets` / `BudgetEnvelopes`), not flattened into goal master fields.
- Owner context is normalized as role + company (`OwnerRole`, `OwnerCompanyId`), with optional person (`OwnerPersonId`).
- `RelatedEntityScopeSummary` is treated as derived summary (computed from scope + applicability), not authoritative editable source data.
- `SaveAsTemplate` remains workflow-only in DTOs and is not persisted on domain aggregate.

## Data Migration Guidance (Mongo)
1. Backfill canonical goal master aliases if missing:
   - `GoalTitle` from `Name`
   - `GoalStatement` from `Statement`
   - `StartDate/EndDate` from `PlanningHorizonStart/PlanningHorizonEnd`
   - `OwnerRole` from `OwnerId` (or `Owner` fallback)
   - `OwnerCompanyId` from `PrimaryCompanyId` (or first applicable company)
2. Backfill metric alias fields:
   - `MetricDefinitionId` from `MetricDefId`
   - `DirectionPolarity` from `PolarityCode`
   - `ThresholdModel` from `ThresholdModelCode`
   - `ReportingFrequency` from `ReportingFrequencyCode`
3. Backfill budget alias fields:
   - `FundingPool` from `FundingPoolEnvelope`
4. Optional hard cutover phase:
   - Once all readers use canonical fields, drop legacy aliases from write pipeline.

## Backward Compatibility Window
During transition, both canonical and legacy property names are accepted on DTO input and exposed through alias properties, preventing API contract breaks for existing clients.
