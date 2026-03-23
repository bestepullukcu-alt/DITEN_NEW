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
    public string GoalId { get; set; } = string.Empty;
    public string MetricName { get; set; } = string.Empty;
    public string MetricType { get; set; } = string.Empty;
    public decimal BaselineValue { get; set; }
    public decimal TargetValue { get; set; }
    public string UnitOfMeasure { get; set; } = string.Empty;
    public string AggregationMethod { get; set; } = string.Empty;
    public string MetricBindingStatus { get; set; } = "Unbound";
    public DateTime CreatedAt { get; set; }
    public DateTime UpdatedAt { get; set; }
}

public sealed class GoalDto
{
    public string Id { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
    public string Category { get; set; } = string.Empty;
    public string Statement { get; set; } = string.Empty;
    public string Status { get; set; } = "Draft";
    public string Owner { get; set; } = string.Empty;
    public DateTime? PlanningHorizonStart { get; set; }
    public DateTime? PlanningHorizonEnd { get; set; }
    public string Priority { get; set; } = "Medium";
    public string EntityScope { get; set; } = string.Empty;
    public string? EvidenceReference { get; set; }
    public string ScopeMode { get; set; } = "Enterprise";
    public string? PrimaryCompanyId { get; set; }
    public List<string> ApplicableCompanyIds { get; set; } = new();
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
}

public sealed class ObjectiveMetricDto
{
    public string Id { get; set; } = string.Empty;
    public string ObjectiveId { get; set; } = string.Empty;
    public string MetricName { get; set; } = string.Empty;
    public decimal BaselineValue { get; set; }
    public decimal TargetValue { get; set; }
    public string AggregationMethod { get; set; } = string.Empty;
    public string UnitOfMeasure { get; set; } = string.Empty;
    public string MetricBindingStatus { get; set; } = "Unbound";
    public DateTime CreatedAt { get; set; }
    public DateTime UpdatedAt { get; set; }
}

public sealed class ObjectiveDto
{
    public string Id { get; set; } = string.Empty;
    public string ParentGoalId { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
    public string Statement { get; set; } = string.Empty;
    public string Status { get; set; } = "Draft";
    public string Type { get; set; } = string.Empty;
    public DateTime? TimeHorizonStart { get; set; }
    public DateTime? TimeHorizonEnd { get; set; }
    public string Priority { get; set; } = "Medium";
    public string ContributionType { get; set; } = "Supports";
    public decimal ContributionWeight { get; set; }
    public string EntityScope { get; set; } = string.Empty;
    public string DependencyNotes { get; set; } = string.Empty;
    public string Owner { get; set; } = string.Empty;
    public string? EvidenceReference { get; set; }
    public bool InheritCompanyScope { get; set; } = true;
    public string? PrimaryCompanyId { get; set; }
    public List<string> ApplicableCompanyIds { get; set; } = new();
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
