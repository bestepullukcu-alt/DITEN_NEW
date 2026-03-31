# Strategic Goal Data Migration Runbook

## 1) Migration strategy

The migration is implemented as a backend Mongo job:

- `StrategicGoalMongoMigration.EnsureAppliedAsync(...)`
- file: `src/Backend/Diten.Persistence/EnterpriseStrategy/StrategicGoalMongoMigration.cs`

Execution:

- called from `DbInitializer.SeedData(...)`
- file: `src/Backend/Diten.Persistence/DbInitializer.cs`
- default behavior: run once (tracked in `EnterpriseStrategyMigrationState`)
- rerun options:
  - config: `EnterpriseStrategy:Migrations:StrategicGoal:Force=true`
  - env: `ESBP_STRATEGIC_GOAL_MIGRATION_FORCE=true`
- dry-run options:
  - config: `EnterpriseStrategy:Migrations:StrategicGoal:DryRun=true`
  - env: `ESBP_STRATEGIC_GOAL_MIGRATION_DRY_RUN=true`

Safety characteristics:

- source rows are backed up before destructive actions (delete/overwrite) into `StrategicGoalMigrationBackup`
- manual-review anomalies are persisted into `StrategicGoalMigrationManualReview`
- run-level summary is persisted into `EnterpriseStrategyMigrationReport`
- migration state is persisted into `EnterpriseStrategyMigrationState`
- duplicate prevention indexes are created after cleanup

## 2) Exact mappings

### Goal master (GoalAggregate)

Canonical target fields:

- `GoalId` <= `GoalId | Id | id | _id`
- `GoalTitle` <= `GoalTitle | Name | Goal`
- `GoalStatement` <= `GoalStatement | Statement`
- `Category` <= `Category | CategoryCode`
- `Status` <= `Status | StatusCode`
- `Priority` <= `Priority | PriorityCode`
- `StrategyPeriodId` <= `StrategyPeriodId`
- `StartDate` <= `StartDate | PlanningHorizonStart | StartYear(01/01)`
- `EndDate` <= `EndDate | PlanningHorizonEnd | EndYear(31/12)`
- `OwnerRole` <= `OwnerRole | OwnerId | Owner`
- `OwnerCompanyId` <= `OwnerCompanyId | PrimaryCompanyId | first(ApplicableCompanyIds)`
- `OwnerPersonId` <= `OwnerPersonId | OwnerDisplayName`
- `RelatedEntityScope` <= `RelatedEntityScope | EntityScope`
- `ApplicabilityMode` <= `ApplicabilityMode | ScopeMode | ScopeModeCode`
- `AppliesToAllCompanies` <= `AppliesToAllCompanies | AppliesToAllCompaniesFlag`
- `ApplicableCompanyIds` <= `ApplicableCompanyIds`
- `ChangeLogRef`, `DecisionReference`, `EvidenceLink`, `Version` canonicalized from aliases

Legacy aliases are also synchronized for compatibility (`Id`, `Name`, `Statement`, `OwnerId`, `Owner`, `PrimaryCompanyId`, `PlanningHorizonStart`, `PlanningHorizonEnd`, etc).

### KPI structure (StrategicGoalMetric)

Sources:

- existing `StrategicGoalMetric` rows
- embedded `Metrics|GoalMetrics|goalMetrics|StrategicGoalMetrics` from `GoalAggregate`
- top-level mixed KPI fields from `GoalAggregate` (if present)

Canonical metric fields:

- `MetricDefinitionId` <= `MetricDefinitionId | MetricDefId`
- `DirectionPolarity` <= `DirectionPolarity | PolarityCode`
- `ThresholdModel` <= `ThresholdModel | ThresholdModelCode`
- `ReportingFrequency` <= `ReportingFrequency | ReportingFrequencyCode`
- plus `MetricName`, `MetricType`, `UnitOfMeasure`, `AggregationMethod`, `BaselineValue`, `TargetValue`, governance flags

### KPI yearly targets (StrategicGoalMetricYearlyTarget)

Sources:

- existing yearly target collection rows
- embedded metric yearly arrays (`YearlyTargets|YearlyValues`)
- top-level goal yearly arrays (`YearlyTargets|YearlyValues`)

Canonical yearly fields:

- `GoalMetricId`
- `Year`
- `TargetValue`
- `ThresholdMin`
- `ThresholdMax`
- `Commentary` <= `Commentary | ThresholdCommentary`

### Budget envelope (StrategicGoalBudgetEnvelope)

Sources:

- existing budget collection rows
- embedded goal arrays (`YearlyBudgets|BudgetEnvelopes|goalYearlyBudgets|yearlyBudgets`)
- top-level goal budget fields (mapped to inferred year when available)

Canonical budget fields:

- `GoalId`
- `Year`
- `RevenueTarget`
- `EbitdaTarget`
- `CapexEnvelope`
- `OpexEnvelope`
- `SavingsTarget`
- `FundingPool` <= `FundingPool | FundingPoolEnvelope`
- `Commentary`

## 3) Files/scripts created

- Added executable migration job:
  - `src/Backend/Diten.Persistence/EnterpriseStrategy/StrategicGoalMongoMigration.cs`
- Wired job into startup initializer:
  - `src/Backend/Diten.Persistence/DbInitializer.cs`
- Added this runbook:
  - `docs/strategic-goal-data-migration-runbook.md`

## 4) Pre-migration validation checks

Collected and persisted in report (`PreMigration`):

- total `GoalAggregate` row count
- total `StrategicGoalMetric` row count
- total `StrategicGoalMetricYearlyTarget` row count
- total `StrategicGoalBudgetEnvelope` row count
- orphan metrics (`GoalId` missing or no matching goal)
- orphan yearly rows (`GoalMetricId` missing or no matching metric)
- orphan budget rows (`GoalId` missing or no matching goal)
- duplicate metrics (same semantic key per goal)
- duplicate yearly rows (same `GoalMetricId + Year`)
- duplicate budget rows (same `GoalId + Year`)
- goals missing owner role after alias coalescing
- goals missing owner company after alias/fallback coalescing

## 5) Post-migration data-quality checks

Collected and persisted in report (`PostMigration`) with same metrics as pre-check:

- orphan metrics/yearly/budgets
- duplicate metrics/yearly/budgets
- owner role/company missing counts
- overall row counts

This gives direct before/after deltas per migration run.

## 6) Duplicate detection / prevention logic

During migration:

- metrics deduped per goal by semantic key (definition/name/type/uom/aggregation/polarity/threshold/frequency)
- yearly rows deduped by (`GoalMetricId`, `Year`) with richest-row selection
- budget rows deduped by (`GoalId`, `Year`) with richest-row selection
- obsolete duplicates are deleted only after backup capture

After migration:

- attempts to create unique index on `StrategicGoalMetricYearlyTarget(GoalMetricId, Year)`
- attempts to create unique index on `StrategicGoalBudgetEnvelope(GoalId, Year)`
- index creation failures are recorded in migration report notes

## 7) Rollback plan

Rollback strategy is document-level restore from backup collection:

1. identify `runId` from `EnterpriseStrategyMigrationReport`
2. read all backup rows from `StrategicGoalMigrationBackup` where `runId=<target>`
3. replay documents by `Collection` and source `_id`
4. restore deleted duplicates and overwritten masters
5. re-run post-checks and compare with pre-check snapshot

Important:

- migration intentionally preserves traceability by backing up source docs before destructive operations
- rollback can be scoped by goal (`GoalId`) or full run (`runId`)

## 8) Manual-review outputs (ambiguous mappings)

Rows requiring analyst review are written to `StrategicGoalMigrationManualReview`, including:

- conflicting owner aliases (`OwnerRole` vs `OwnerId` vs `Owner`)
- missing/ambiguous owner company mapping
- KPI field conflicts (`MetricDefinitionId` vs `MetricDefId`)
- duplicate yearly metric rows merged by heuristic
- top-level mixed KPI fields migrated into KPI child structures
- applicability inconsistencies

These records are non-blocking but must be reviewed before final hard deprecation of aliases.
