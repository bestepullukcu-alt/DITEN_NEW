using System.Text.Json.Serialization;

namespace Diten.Application.Dtos.EnterpriseStrategy;

public sealed class CompanyReferenceDto
{
    public string CompanyId { get; set; } = string.Empty;
    public string CompanyCode { get; set; } = string.Empty;
    public string CompanyName { get; set; } = string.Empty;
    public string Status { get; set; } = "Active";
    public string? Region { get; set; }
    public string? BusinessUnit { get; set; }
    public string? Notes { get; set; }
}

public sealed class GoalMetricDto
{
    public string Id { get; set; } = string.Empty;
    public string MetricAssignmentId { get; set; } = string.Empty;
    public string GoalId { get; set; } = string.Empty;
    public string MetricDefId { get; set; } = string.Empty;
    public string MetricName { get; set; } = string.Empty;
    public string MetricType { get; set; } = string.Empty;
    public decimal BaselineValue { get; set; }
    public decimal TargetValue { get; set; }
    public string UnitOfMeasure { get; set; } = string.Empty;
    public string AggregationMethod { get; set; } = string.Empty;
    public string PolarityCode { get; set; } = string.Empty;
    public string ThresholdModelCode { get; set; } = string.Empty;
    public string ReportingFrequencyCode { get; set; } = string.Empty;
    /// <summary>Spec: cascade Enabled when true, Disabled when false.</summary>
    public bool CascadeMetric { get; set; } = true;
    /// <summary>Local | Inherited (separate from <see cref="MetricRole"/>).</summary>
    public string MetricOrigin { get; set; } = "Local";
    /// <summary>Strategic | Contribution | Benefit | Delivery | Local</summary>
    public string MetricRole { get; set; } = "Strategic";
    public string RestrictionMode { get; set; } = "GoalGovernedStructure";
    public bool RollupEligible { get; set; } = true;
    /// <summary>ESBP spec: yearly metric values (JSON: yearlyValues).</summary>
    [JsonPropertyName("yearlyValues")]
    public List<GoalMetricYearValueDto> YearlyValues { get; set; } = new();

    /// <summary>Legacy JSON name; coalesced into <see cref="YearlyValues"/> before validation.</summary>
    [JsonPropertyName("yearlyTargets")]
    [JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingDefault)]
    public List<GoalMetricYearValueDto>? LegacyYearlyTargets { get; set; }

    public int SortOrder { get; set; }
    public string MetricBindingStatus { get; set; } = "Unbound";
    public DateTime CreatedAt { get; set; }
    public DateTime UpdatedAt { get; set; }
}

public sealed class GoalMetricYearValueDto
{
    public int Year { get; set; }
    public decimal? BaselineValue { get; set; }
    public decimal? TargetValue { get; set; }
    public decimal? ActualValue { get; set; }
    public decimal? ForecastValue { get; set; }
    public decimal? ThresholdMin { get; set; }
    public decimal? ThresholdMax { get; set; }
    public string? Commentary { get; set; }
    /// <summary>ESBP spec field: ThresholdOrCommentary.</summary>
    public string? ThresholdCommentary { get; set; }
}

public sealed class GoalYearlyBudgetEnvelopeDto
{
    public int Year { get; set; }
    public decimal? RevenueTarget { get; set; }
    /// <summary>ESBP spec: EBITDA_Target (strategic goal-level envelope).</summary>
    public decimal? EbitdaTarget { get; set; }
    public decimal? CapexEnvelope { get; set; }
    public decimal? OpexEnvelope { get; set; }
    public decimal? SavingsTarget { get; set; }
    /// <summary>Spec: FundingPool (JSON may use fundingPoolEnvelope).</summary>
    public decimal? FundingPoolEnvelope { get; set; }
    public decimal? FundingPool { get => FundingPoolEnvelope; set => FundingPoolEnvelope = value; }
    public string? Commentary { get; set; }
}

/// <summary>Goal create/update and read model. <see cref="Version"/> is server-assigned on save.</summary>
public sealed class GoalDto
{
    public string Id { get; set; } = string.Empty;
    [JsonPropertyName("goal_id")]
    public string GoalId { get => Id; set => Id = value; }
    public string Name { get; set; } = string.Empty;
    [JsonPropertyName("goal_name")]
    public string GoalName { get => Name; set => Name = value; }
    public string Category { get; set; } = string.Empty;
    public string Statement { get; set; } = string.Empty;
    public string Status { get; set; } = "Draft";
    public string OwnerId { get; set; } = string.Empty;
    public string Owner { get; set; } = string.Empty;
    public string? OwnerDisplayName { get; set; }
    public DateTime? PlanningHorizonStart { get; set; }
    public DateTime? PlanningHorizonEnd { get; set; }
    public int? StartYear { get; set; }
    public int? EndYear { get; set; }
    public string Priority { get; set; } = "Medium";
    public string EntityScope { get; set; } = string.Empty;
    public string? EvidenceReference { get; set; }
    public string? StrategyPeriodId { get; set; }
    public string ScopeMode { get; set; } = "Enterprise";
    [JsonPropertyName("enterprise_scope_mode")]
    public string EnterpriseScopeMode { get => ScopeMode; set => ScopeMode = value; }
    public string? PrimaryCompanyId { get; set; }
    public bool AppliesToSelectedCompaniesFlag { get; set; }
    public bool AppliesToAllCompaniesFlag { get; set; }
    public List<string> ApplicableCompanyIds { get; set; } = new();
    public string? RelatedEntityScopeSummary { get; set; }
    /// <summary>System-managed optimistic concurrency; use If-Match on update.</summary>
    public int Version { get; set; }
    public string? DecisionReference { get; set; }
    public string? ChangeLogRef { get; set; }
    public DateTime CreatedAt { get; set; }
    public DateTime UpdatedAt { get; set; }
    public DateTime? ArchivedAt { get; set; }
    public string? CreatedBy { get; set; }
    public string? UpdatedBy { get; set; }
    public string? SourceTemplateType { get; set; }
    public string? SourceTemplateId { get; set; }
    public int? SourceTemplateVersion { get; set; }
    public string? SourceBlueprintPackId { get; set; }
    public string? InstantiationBatchId { get; set; }
    public bool CreatedFromLibrary { get; set; }
    public List<GoalMetricDto> Metrics { get; set; } = new();
    public List<GoalYearlyBudgetEnvelopeDto> YearlyBudgets { get; set; } = new();
    /// <summary>Transient: only used on create; not persisted on the aggregate.</summary>
    public bool SaveAsTemplate { get; set; }
    /// <summary>Transient: only used on create.</summary>
    public GoalTemplateSaveMetadataDto? TemplateSave { get; set; }
    /// <summary>Populated on API response when Save-as-template just wrote a new Goal library template snapshot.</summary>
    [System.Text.Json.Serialization.JsonIgnore(Condition = System.Text.Json.Serialization.JsonIgnoreCondition.WhenWritingDefault)]
    public string? SavedTemplateId { get; set; }
}

public sealed class ObjectiveMetricDto
{
    public string Id { get; set; } = string.Empty;
    public string ObjectiveId { get; set; } = string.Empty;
    public string? ParentMetricAssignmentId { get; set; }
    public string MetricDefId { get; set; } = string.Empty;
    public string MetricClass { get; set; } = "Local";
    public string MetricRole { get; set; } = "Contribution";
    public string MetricName { get; set; } = string.Empty;
    public decimal BaselineValue { get; set; }
    public DateTime? BaselineDate { get; set; }
    public decimal TargetValue { get; set; }
    public string TargetPeriod { get; set; } = string.Empty;
    public string Direction { get; set; } = string.Empty;
    public string AggregationMethod { get; set; } = string.Empty;
    public string ThresholdTolerance { get; set; } = string.Empty;
    public string UnitOfMeasure { get; set; } = string.Empty;
    public string PolarityCode { get; set; } = string.Empty;
    public string MetricBindingStatus { get; set; } = "Unbound";
    public bool RollupEligibleFlag { get; set; }
    public string ThresholdModelCode { get; set; } = string.Empty;
    public string ReportingFrequencyCode { get; set; } = string.Empty;
    public decimal? ContributionWeight { get; set; }
    public List<ObjectiveMetricYearValueDto> YearlyValues { get; set; } = new();
    public DateTime CreatedAt { get; set; }
    public DateTime UpdatedAt { get; set; }
    public DateTime? TargetDate { get; set; }
    public string? FiscalPeriodId { get; set; }
    public decimal? ThresholdValue { get; set; }
    public string? Tolerance { get => ThresholdTolerance; set => ThresholdTolerance = value ?? string.Empty; }
    public string Notes { get; set; } = string.Empty;
    public string MetricId { get => MetricName; set => MetricName = value; }
    public string UnitOfMeasureId { get => UnitOfMeasure; set => UnitOfMeasure = value; }
    public string AggregationMethodId { get => AggregationMethod; set => AggregationMethod = value; }
    public string MetricOriginCode { get => MetricClass; set => MetricClass = value; }
    public string MetricRoleCode { get => MetricRole; set => MetricRole = value; }
}

public sealed class ObjectiveMetricYearValueDto
{
    public int Year { get; set; }
    public decimal? TargetValue { get; set; }
    public decimal? ActualValue { get; set; }
    public decimal? ForecastValue { get; set; }
    public decimal? ThresholdMin { get; set; }
    public decimal? ThresholdMax { get; set; }
    public string? Commentary { get; set; }
}

public sealed class ObjectiveYearlyBudgetDto
{
    public int Year { get; set; }
    public decimal? RequestedBudget { get; set; }
    public decimal? ApprovedBudget { get; set; }
    public decimal? ForecastBudget { get; set; }
    public decimal? ActualBudget { get; set; }
    public decimal? VarianceAmount { get; set; }
    public string? Commentary { get; set; }
}

public sealed class ObjectiveDependencyLinkDto
{
    public string Id { get; set; } = string.Empty;
    public string DependencyTypeId { get; set; } = string.Empty;
    public string DependencyObjectType { get; set; } = string.Empty;
    public string? DependencyReferenceId { get; set; }
    public string? DependencyReferenceText { get; set; }
    public string? DependencyCriticality { get; set; }
}

public sealed class ObjectiveDto
{
    public string Id { get; set; } = string.Empty;
    public string ParentGoalId { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
    public string Statement { get; set; } = string.Empty;
    public string StrategicTheme { get; set; } = string.Empty;
    public string Status { get; set; } = "Draft";
    public string Type { get; set; } = string.Empty;
    public DateTime? TimeHorizonStart { get; set; }
    public DateTime? TimeHorizonEnd { get; set; }
    public string PlanningCycle { get; set; } = string.Empty;
    public string Priority { get; set; } = "Medium";
    public string ContributionType { get; set; } = "Supports";
    public decimal ContributionWeight { get; set; }
    public string DependencyType { get; set; } = string.Empty;
    public string EntityScope { get; set; } = string.Empty;
    public string? BusinessUnit { get; set; }
    public string? Region { get; set; }
    public string DependencyNotes { get; set; } = string.Empty;
    public string Owner { get; set; } = string.Empty;
    public string ExecutiveSponsor { get; set; } = string.Empty;
    public List<string> CoOwnerIds { get; set; } = new();
    public string? ApprovalGroup { get; set; }
    public string? ReviewOwner { get; set; }
    public string ApprovalRouteType { get; set; } = "IndividualApprover";
    public string ApprovalStatus { get; set; } = "Draft";
    public string PrimaryKpiMetric { get; set; } = string.Empty;
    public string UnitOfMeasure { get; set; } = string.Empty;
    public string DirectionOfPerformance { get; set; } = string.Empty;
    public string ReportingFrequency { get; set; } = string.Empty;
    public string? ThresholdModel { get; set; }
    public string? EvidenceReference { get; set; }
    public bool InheritCompanyScope { get; set; } = true;
    public string? PrimaryCompanyId { get; set; }
    public List<string> ApplicableCompanyIds { get; set; } = new();
    public List<string> LinkedInitiativeIds { get; set; } = new();
    public List<string> LinkedProjectIds { get; set; } = new();
    public List<string> LinkedRiskIssueIds { get; set; } = new();
    public List<string> LinkedDependencyIds { get; set; } = new();
    public List<ObjectiveDependencyLinkDto> DependencyLinks { get; set; } = new();
    public string? ApprovedBy { get; set; }
    public DateTime? ApprovedOn { get; set; }
    public DateTime? EffectiveDate { get; set; }
    public string? ReviewCadence { get; set; }
    public DateTime? NextReviewDate { get; set; }
    public string? ChangeReason { get; set; }
    public int Version { get; set; }
    public string? DecisionReference { get; set; }
    public DateTime CreatedAt { get; set; }
    public DateTime UpdatedAt { get; set; }
    public DateTime? ArchivedAt { get; set; }
    public string? CreatedBy { get; set; }
    public string? UpdatedBy { get; set; }
    public string? SourceTemplateType { get; set; }
    public string? SourceTemplateId { get; set; }
    public int? SourceTemplateVersion { get; set; }
    public string? SourceBlueprintPackId { get; set; }
    public string? InstantiationBatchId { get; set; }
    public bool CreatedFromLibrary { get; set; }
    public List<ObjectiveMetricDto> Metrics { get; set; } = new();
    public List<ObjectiveYearlyBudgetDto> YearlyBudgets { get; set; } = new();
    public bool AllowMultipleTargetMetrics { get; set; }
    public bool AllowRowThresholdOverrides { get; set; }

    // Canonical create contract aliases (ID-based payload names)
    public string ObjectiveId { get => Id; set => Id = value; }
    public string ObjectiveName { get => Name; set => Name = value; }
    public string ObjectiveStatement { get => Statement; set => Statement = value; }
    public string StrategicThemeId { get => StrategicTheme; set => StrategicTheme = value; }
    public string ObjectiveTypeId { get => Type; set => Type = value; }
    public string LifecycleState { get => Status; set => Status = value; }
    public string PlanningCycleId { get => PlanningCycle; set => PlanningCycle = value; }
    public string StrategyPeriodId { get => PlanningCycle; set => PlanningCycle = value; }
    public string OwnerId { get => Owner; set => Owner = value; }
    public string ExecutiveSponsorId { get => ExecutiveSponsor; set => ExecutiveSponsor = value; }
    public string? ApproverId { get; set; }
    public string? ApprovalGroupId { get => ApprovalGroup; set => ApprovalGroup = value; }
    public string? ReviewOwnerId { get => ReviewOwner; set => ReviewOwner = value; }
    public string ContributionTypeId { get => ContributionType; set => ContributionType = value; }
    public decimal ContributionWeightPct { get => ContributionWeight; set => ContributionWeight = value; }
    public DateTime? StartDate { get => TimeHorizonStart; set => TimeHorizonStart = value; }
    public DateTime? EndDate { get => TimeHorizonEnd; set => TimeHorizonEnd = value; }
    public string DependencyTypeId { get => DependencyType; set => DependencyType = value; }
    public bool InheritScopeFromParentGoal { get => InheritCompanyScope; set => InheritCompanyScope = value; }
    public string? BusinessUnitId { get => BusinessUnit; set => BusinessUnit = value; }
    public string? RegionId { get => Region; set => Region = value; }
    public string PrimaryMetricId { get => PrimaryKpiMetric; set => PrimaryKpiMetric = value; }
    public string UnitOfMeasureId { get => UnitOfMeasure; set => UnitOfMeasure = value; }
    public string PerformanceDirection { get => DirectionOfPerformance; set => DirectionOfPerformance = value; }
    public string ReportingFrequencyId { get => ReportingFrequency; set => ReportingFrequency = value; }
    public string? ThresholdModelId { get => ThresholdModel; set => ThresholdModel = value; }
    public List<string> LinkedRiskIds { get => LinkedRiskIssueIds; set => LinkedRiskIssueIds = value ?? new(); }
    public string? ReviewCadenceId { get => ReviewCadence; set => ReviewCadence = value; }
    public string? ApprovedById { get => ApprovedBy; set => ApprovedBy = value; }
    public List<ObjectiveMetricDto> Targets { get => Metrics; set => Metrics = value ?? new(); }
    public List<ObjectiveMetricDto> MetricAssignments { get => Metrics; set => Metrics = value ?? new(); }
    public List<ObjectiveYearlyBudgetDto> BudgetYearlyValues { get => YearlyBudgets; set => YearlyBudgets = value ?? new(); }
    public string GoalId { get => ParentGoalId; set => ParentGoalId = value; }
}

public sealed class StrategyConnectionDto
{
    public string Id { get; set; } = string.Empty;
    public string FromType { get; set; } = string.Empty;
    public string FromId { get; set; } = string.Empty;
    public string ToType { get; set; } = string.Empty;
    public string ToId { get; set; } = string.Empty;
    public string RelationshipType { get; set; } = "Supports";
    public string ContributionType { get; set; } = "Supports";
    public decimal ContributionWeight { get; set; }
    public string MetricBindingsJson { get; set; } = "[]";
    public string DecisionReferencesJson { get; set; } = "[]";
    public string EvidenceReferencesJson { get; set; } = "[]";
    public string CompanyScopeMode { get; set; } = "Derived";
    public string? CompanyId { get; set; }
    public string Status { get; set; } = "Draft";
    public int Version { get; set; }
    public DateTime CreatedAt { get; set; }
    public DateTime UpdatedAt { get; set; }
    public DateTime? RetiredAt { get; set; }
    public string? CreatedBy { get; set; }
    public string? UpdatedBy { get; set; }
}

public sealed class InitiativeStrategyLinkViewDto
{
    public string LinkId { get; set; } = string.Empty;
    public string InitiativeId { get; set; } = string.Empty;
    public string InitiativeName { get; set; } = string.Empty;
    public string Owner { get; set; } = string.Empty;
    public string Status { get; set; } = string.Empty;
    public string Type { get; set; } = string.Empty;
    public string WaveOrPhase { get; set; } = string.Empty;
    public string Priority { get; set; } = string.Empty;
    public string Complexity { get; set; } = string.Empty;
    public string PrimaryKpi { get; set; } = string.Empty;
    public string SourceSystem { get; set; } = "ppm";
    public string SourceRecordId { get; set; } = string.Empty;
    public string ParentObjectiveId { get; set; } = string.Empty;
    public string ParentGoalId { get; set; } = string.Empty;
    public string StrategyLinkStatus { get; set; } = "Unlinked";
    public string ContributionType { get; set; } = "Supports";
    public decimal ContributionWeight { get; set; }
    public string MetricBindingsJson { get; set; } = "[]";
    public string? DecisionReference { get; set; }
    public string? EvidenceReference { get; set; }
    public string SponsoringCompanyId { get; set; } = string.Empty;
    public List<string> ParticipatingCompanyIds { get; set; } = new();
    public string Notes { get; set; } = string.Empty;
    public int Version { get; set; }
    public DateTime? SyncedAt { get; set; }
    public string SyncFreshness { get; set; } = "Fresh";
    public IReadOnlyList<string> Warnings { get; set; } = Array.Empty<string>();
    public string? SourceTemplateType { get; set; }
    public string? SourceTemplateId { get; set; }
    public int? SourceTemplateVersion { get; set; }
    public string? SourceBlueprintPackId { get; set; }
    public string? InstantiationBatchId { get; set; }
    public bool CreatedFromLibrary { get; set; }
}

public sealed class ProjectStrategyLinkViewDto
{
    public string LinkId { get; set; } = string.Empty;
    public string ProjectId { get; set; } = string.Empty;
    public string ProjectName { get; set; } = string.Empty;
    public string OwnerPm { get; set; } = string.Empty;
    public string Sponsor { get; set; } = string.Empty;
    public string Status { get; set; } = string.Empty;
    public string Phase { get; set; } = string.Empty;
    public string DeliveryType { get; set; } = string.Empty;
    public string SuccessMetric { get; set; } = string.Empty;
    public string RiskRating { get; set; } = string.Empty;
    public string ReadinessStatus { get; set; } = string.Empty;
    public string SourceSystem { get; set; } = "ppm";
    public string SourceRecordId { get; set; } = string.Empty;
    public string ParentInitiativeId { get; set; } = string.Empty;
    public string ParentObjectiveId { get; set; } = string.Empty;
    public string ParentGoalId { get; set; } = string.Empty;
    public string StrategyLinkStatus { get; set; } = "Unlinked";
    public string ContributionNote { get; set; } = string.Empty;
    public string MetricBindingsJson { get; set; } = "[]";
    public string? DecisionReference { get; set; }
    public string? EvidenceReference { get; set; }
    public string DeliveryCompanyId { get; set; } = string.Empty;
    public string? FundingCompanyId { get; set; }
    public int Version { get; set; }
    public DateTime? SyncedAt { get; set; }
    public string SyncFreshness { get; set; } = "Fresh";
    public IReadOnlyList<string> Warnings { get; set; } = Array.Empty<string>();
    public string? SourceTemplateType { get; set; }
    public string? SourceTemplateId { get; set; }
    public int? SourceTemplateVersion { get; set; }
    public string? SourceBlueprintPackId { get; set; }
    public string? InstantiationBatchId { get; set; }
    public bool CreatedFromLibrary { get; set; }
}

public sealed class PpmInitiativeReadModelDto
{
    public string InitiativeId { get; set; } = string.Empty;
    public string InitiativeName { get; set; } = string.Empty;
    public string Description { get; set; } = string.Empty;
    public string Owner { get; set; } = string.Empty;
    public string Status { get; set; } = string.Empty;
    public string Type { get; set; } = string.Empty;
    public DateTime? StartDate { get; set; }
    public DateTime? EndDate { get; set; }
    public string WaveOrPhase { get; set; } = string.Empty;
    public string Priority { get; set; } = string.Empty;
    public string Complexity { get; set; } = string.Empty;
    public string PrimaryKpi { get; set; } = string.Empty;
    public string BudgetEnvelope { get; set; } = string.Empty;
    public string Maturity { get; set; } = string.Empty;
    public string SourceSystem { get; set; } = "ppm";
    public DateTime? SourceUpdatedAt { get; set; }
    public DateTime? CachedAt { get; set; }
    public bool DegradedMode { get; set; }
}

public sealed class PpmProjectReadModelDto
{
    public string ProjectId { get; set; } = string.Empty;
    public string ProjectName { get; set; } = string.Empty;
    public string Description { get; set; } = string.Empty;
    public string OwnerPm { get; set; } = string.Empty;
    public string Sponsor { get; set; } = string.Empty;
    public string Status { get; set; } = string.Empty;
    public string Phase { get; set; } = string.Empty;
    public DateTime? StartDate { get; set; }
    public DateTime? EndDate { get; set; }
    public string DeliveryType { get; set; } = string.Empty;
    public string SuccessMetric { get; set; } = string.Empty;
    public string RiskRating { get; set; } = string.Empty;
    public string ReadinessStatus { get; set; } = string.Empty;
    public string BudgetSummary { get; set; } = string.Empty;
    public string SourceSystem { get; set; } = "ppm";
    public DateTime? SourceUpdatedAt { get; set; }
    public DateTime? CachedAt { get; set; }
    public bool DegradedMode { get; set; }
}

public sealed class InitiativeDetailDto
{
    public PpmInitiativeReadModelDto Initiative { get; set; } = new();
    public InitiativeStrategyLinkViewDto? StrategyLink { get; set; }
    public IReadOnlyList<ProjectStrategyLinkViewDto> Projects { get; set; } = Array.Empty<ProjectStrategyLinkViewDto>();
    public string TraceabilitySummary { get; set; } = string.Empty;
}

public sealed class ProjectDetailDto
{
    public PpmProjectReadModelDto Project { get; set; } = new();
    public ProjectStrategyLinkViewDto? StrategyLink { get; set; }
    public string TraceabilitySummary { get; set; } = string.Empty;
    public string UpstreamLineage { get; set; } = string.Empty;
}

public sealed class SyncResultDto
{
    public string CorrelationId { get; set; } = string.Empty;
    public int ImportedCount { get; set; }
    public bool DegradedMode { get; set; }
    public string EventName { get; set; } = string.Empty;
}

public sealed class EnterpriseStrategyOverviewDto
{
    public int GoalsCount { get; set; }
    public int ObjectivesCount { get; set; }
    public int ActiveGoalsCount { get; set; }
    public int ActiveObjectivesCount { get; set; }
    public int ConnectionGapsCount { get; set; }
}

public sealed class GoalObjectivesSummaryDto
{
    public int TotalObjectives { get; set; }
    public int ActiveObjectives { get; set; }
    public int ArchivedObjectives { get; set; }
}

public sealed class GoalSummaryDto
{
    public string GoalId { get; set; } = string.Empty;
    public int MetricsCount { get; set; }
    public GoalObjectivesSummaryDto ChildObjectivesSummary { get; set; } = new();
    public int LinkedInitiativesCount { get; set; }
    public int LinkedProjectsCount { get; set; }
    public string? DecisionReference { get; set; }
    public string? EvidenceReference { get; set; }
    public int Version { get; set; }
    public string AuditSummary { get; set; } = string.Empty;
}

public sealed class GoalDetailDto
{
    public GoalDto Goal { get; set; } = new();
    public GoalObjectivesSummaryDto ChildObjectivesSummary { get; set; } = new();
    public int LinkedInitiativesCount { get; set; }
    public int LinkedProjectsCount { get; set; }
    public string AuditSummary { get; set; } = string.Empty;
}

public sealed class GoalPlanningContextDto
{
    public string StrategyPeriodId { get; set; } = string.Empty;
    public string StrategyPeriodStatus { get; set; } = string.Empty;
    public string PlanningCycleId { get; set; } = string.Empty;
    public DateTime StartDate { get; set; }
    public DateTime EndDate { get; set; }
    public string CompanyId { get; set; } = string.Empty;
    public string? BusinessUnitId { get; set; }
    public string? RegionId { get; set; }
    public string ReviewCadence { get; set; } = string.Empty;
}

public sealed class ObjectiveAlignmentSummaryDto
{
    public string ObjectiveId { get; set; } = string.Empty;
    public int LinkedInitiativesCount { get; set; }
    public int LinkedProjectsCount { get; set; }
    public bool HasCoverageGap { get; set; }
    public string AuditSummary { get; set; } = string.Empty;
}

public sealed class ObjectiveDetailDto
{
    public ObjectiveDto Objective { get; set; } = new();
    public GoalDto? ParentGoal { get; set; }
    public IReadOnlyList<InitiativeStrategyLinkViewDto> LinkedInitiatives { get; set; } = Array.Empty<InitiativeStrategyLinkViewDto>();
    public IReadOnlyList<ProjectStrategyLinkViewDto> LinkedProjects { get; set; } = Array.Empty<ProjectStrategyLinkViewDto>();
    public ObjectiveAlignmentSummaryDto AlignmentSummary { get; set; } = new();
    public string AuditSummary { get; set; } = string.Empty;
}

public sealed class ConnectionTreeNodeDto
{
    public string Type { get; set; } = string.Empty;
    public string Id { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
    public string Status { get; set; } = string.Empty;
    public List<ConnectionTreeNodeDto> Children { get; set; } = new();
}

public sealed class ConnectionGraphViewDto
{
    public IReadOnlyList<ConnectionNodeDto> Nodes { get; set; } = Array.Empty<ConnectionNodeDto>();
    public IReadOnlyList<ConnectionEdgeDto> Edges { get; set; } = Array.Empty<ConnectionEdgeDto>();
}

public sealed class ConnectionNodeDto
{
    public string Id { get; set; } = string.Empty;
    public string Type { get; set; } = string.Empty;
    public string Label { get; set; } = string.Empty;
}

public sealed class ConnectionEdgeDto
{
    public string Id { get; set; } = string.Empty;
    public string FromId { get; set; } = string.Empty;
    public string ToId { get; set; } = string.Empty;
    public string Status { get; set; } = string.Empty;
}

public sealed class ConnectionMatrixCellDto
{
    public string RowId { get; set; } = string.Empty;
    public string ColumnId { get; set; } = string.Empty;
    public string State { get; set; } = "not linked";
}

public sealed class CoverageGapDto
{
    public string GapType { get; set; } = string.Empty;
    public string EntityId { get; set; } = string.Empty;
    public string Message { get; set; } = string.Empty;
}

public sealed class PagedRequestDto
{
    public int Page { get; set; } = 1;
    public int PageSize { get; set; } = 20;
    public string? Search { get; set; }
    public string? SortBy { get; set; }
    public string? SortDirection { get; set; } = "desc";
    public Dictionary<string, string> Filters { get; set; } = new(StringComparer.OrdinalIgnoreCase);
}

public sealed class PagedResponseDto<T>
{
    public int Page { get; set; }
    public int PageSize { get; set; }
    public int TotalCount { get; set; }
    public IReadOnlyList<T> Items { get; set; } = Array.Empty<T>();
}

public sealed class MutationMetadataDto
{
    public string CorrelationId { get; set; } = string.Empty;
    public int ExpectedVersion { get; set; }
}

public sealed class StatusChangeRequestDto
{
    public string Status { get; set; } = string.Empty;
    public int ExpectedVersion { get; set; }
}
