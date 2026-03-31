# Strategic Goal API Contract (Canonical)

## 1) Canonical contract definition

### `GoalDto` / `StrategicGoalDto` (goal-level only)
- `goalId`
- `goalTitle`
- `category`
- `goalStatement`
- `status`
- `priority`
- `strategyPeriodId`
- `startDate`
- `endDate`
- `ownerRole`
- `ownerCompanyId`
- `ownerPersonId` (optional)
- `relatedEntityScope`
- `applicabilityMode`
- `appliesToAllCompanies`
- `applicableCompanyIds[]`
- `changeLogRef`
- `decisionReference`
- `evidenceLink`
- `version`
- `metrics[]` (`StrategicGoalMetricDto`)
- `budgetEnvelopes[]` (`StrategicGoalBudgetEnvelopeDto`)

### `StrategicGoalMetricDto` (KPI definition/governance)
- `id`
- `goalId`
- `metricDefinitionId`
- `metricName`
- `metricType`
- `unitOfMeasure`
- `aggregationMethod`
- `directionPolarity`
- `thresholdModel`
- `reportingFrequency`
- `baselineValue`
- `targetValue`
- `cascadeMetric`
- `metricOrigin`
- `metricRole`
- `restrictionMode`
- `rollupEligible`
- `yearlyValues[]` (`StrategicGoalMetricYearlyTargetDto`)

### `StrategicGoalMetricYearlyTargetDto` (yearly KPI rows)
- `goalMetricId`
- `year`
- `targetValue`
- `thresholdMin`
- `thresholdMax`
- `commentary`

### `StrategicGoalBudgetEnvelopeDto` (optional, separate from KPI)
- `goalId`
- `year`
- `revenueTarget`
- `ebitdaTarget`
- `capexEnvelope`
- `opexEnvelope`
- `savingsTarget`
- `fundingPool`
- `commentary`

### Create API (`CreateGoalRequestDto`)
Canonical request field groups:
- top-level: `goalTitle`, `category`, `ownerRole`, `ownerCompanyId`, `ownerPersonId`, `status`, `priority`, `goalStatement`, `metrics[]`, `budgetEnvelopes[]`
- `planning`: `strategyPeriodId`, `startDate`, `endDate`, `relatedEntityScope`, `changeLogRef`
- `companyScope`: `applicabilityMode`, `appliesToAllCompanies`, `applicableCompanyIds[]`
- `governance`: `decisionReference`, `evidenceLink`

## 2) Legacy aliases still accepted (temporary)

### Goal-level aliases
- `id` -> `goalId`
- `name` / `goalName` -> `goalTitle`
- `statement` -> `goalStatement`
- `ownerId` / `owner` -> `ownerRole`
- `ownerDisplayName` -> `ownerPersonId`
- `planningHorizonStart` -> `startDate`
- `planningHorizonEnd` -> `endDate`
- `startYear` / `endYear` -> derived date aliases
- `scopeMode` / `enterpriseScopeMode` -> `applicabilityMode`
- `primaryCompanyId` -> `ownerCompanyId`
- `yearlyBudgets` -> `budgetEnvelopes`

### Create request aliases
- `goal` -> `goalTitle`
- `categoryCode` -> `category`
- `statusCode` -> `status`
- `priorityCode` -> `priority`
- `yearlyBudgets` -> `budgetEnvelopes`
- `companyScope.scopeModeCode` -> `companyScope.applicabilityMode`
- `companyScope.appliesToAllCompaniesFlag` -> `companyScope.appliesToAllCompanies`
- `companyScope.appliesToSelectedCompaniesFlag` -> derived from applicability + selected companies

### Metric aliases
- `metricDefId` -> `metricDefinitionId`
- `metricTypeCode` -> `metricType`
- `unitOfMeasureCode` -> `unitOfMeasure`
- `aggregationMethodCode` -> `aggregationMethod`
- `polarityCode` -> `directionPolarity`
- `thresholdModelCode` -> `thresholdModel`
- `reportingFrequencyCode` -> `reportingFrequency`
- `yearlyTargets` -> `yearlyValues`

### Yearly/budget aliases
- `thresholdCommentary` -> `commentary`
- `fundingPoolEnvelope` -> `fundingPool`

## 3) Deprecated fields list

All aliases above are now explicitly marked with `[Obsolete]` + `[EditorBrowsable(EditorBrowsableState.Never)]` in goal DTO contracts.

Deprecated but still readable/writable during compatibility window:
- owner/date/year aliases
- scope/company aliases
- metric `*Code` aliases
- `yearlyTargets` metric alias
- budget `yearlyBudgets` and `fundingPoolEnvelope`

## 4) Contract cleanup changes implemented

- Canonical-first mapping in both Goal API controllers:
  - [`src/Backend/Diten.WebAPI/Controllers/EnterpriseStrategyGoalsController.cs`](/Users/natig/Documents/DITEN_NEW AG/src/Backend/Diten.WebAPI/Controllers/EnterpriseStrategyGoalsController.cs)
  - [`src/Frontend/Diten.WebUI/Controllers/Api/EnterpriseStrategyGoalsController.cs`](/Users/natig/Documents/DITEN_NEW AG/src/Frontend/Diten.WebUI/Controllers/Api/EnterpriseStrategyGoalsController.cs)
- Create DTOs updated to canonical names with temporary alias wrappers:
  - [`src/Backend/Diten.Application/Dtos/EnterpriseStrategy/GoalCreateDtos.cs`](/Users/natig/Documents/DITEN_NEW AG/src/Backend/Diten.Application/Dtos/EnterpriseStrategy/GoalCreateDtos.cs)
- Goal DTOs/metric DTOs deprecation annotations and canonical yearly shape:
  - [`src/Backend/Diten.Application/Dtos/EnterpriseStrategy/EnterpriseStrategyDtos.cs`](/Users/natig/Documents/DITEN_NEW AG/src/Backend/Diten.Application/Dtos/EnterpriseStrategy/EnterpriseStrategyDtos.cs)
- Goal normalizer now canonicalizes contract shape first:
  - [`src/Backend/Diten.Application/EnterpriseStrategy/Services/GoalContractNormalizer.cs`](/Users/natig/Documents/DITEN_NEW AG/src/Backend/Diten.Application/EnterpriseStrategy/Services/GoalContractNormalizer.cs)
- Mapper/domain service alignment to canonical fields:
  - [`src/Backend/Diten.Application/EnterpriseStrategy/Mappers/EnterpriseStrategyMappers.cs`](/Users/natig/Documents/DITEN_NEW AG/src/Backend/Diten.Application/EnterpriseStrategy/Mappers/EnterpriseStrategyMappers.cs)
  - [`src/Backend/Diten.Application/EnterpriseStrategy/Services/EnterpriseStrategyDomainServices.cs`](/Users/natig/Documents/DITEN_NEW AG/src/Backend/Diten.Application/EnterpriseStrategy/Services/EnterpriseStrategyDomainServices.cs)
  - [`src/Backend/Diten.Application/EnterpriseStrategy/Validators/EnterpriseStrategyValidators.cs`](/Users/natig/Documents/DITEN_NEW AG/src/Backend/Diten.Application/EnterpriseStrategy/Validators/EnterpriseStrategyValidators.cs)

## 5) Migration impact

- Existing clients sending old fields continue to work.
- API now persists and validates canonical fields as source-of-truth.
- Goal master remains clean: KPI/yearly/budget are consumed through child structures.
- `RelatedEntityScopeSummary` remains derived/read-model only.

## 6) Recommended deprecation/removal timeline

1. **Now (vCurrent):** canonical-first + accept legacy aliases (done).
2. **Next minor (vNext):** log alias usage in API telemetry and warn consumers.
3. **+1 minor:** stop emitting legacy aliases from responses by default.
4. **Next major:** remove legacy alias properties and old field parsing paths.
