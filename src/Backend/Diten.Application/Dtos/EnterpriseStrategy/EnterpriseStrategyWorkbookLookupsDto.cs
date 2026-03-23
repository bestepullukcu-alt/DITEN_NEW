namespace Diten.Application.Dtos.EnterpriseStrategy;

/// <summary>
/// Server-driven governed values for ES&amp;BP workbook / modal selectors (replaces static JS-only lists).
/// </summary>
public sealed class EnterpriseStrategyWorkbookLookupsDto
{
    public IReadOnlyList<string> Owners { get; init; } = Array.Empty<string>();
    public IReadOnlyList<string> Priorities { get; init; } = Array.Empty<string>();
    public IReadOnlyList<string> ComplexityRiskScale { get; init; } = Array.Empty<string>();
    public IReadOnlyList<string> LifecycleStatus { get; init; } = Array.Empty<string>();
    public IReadOnlyList<string> GoalObjectiveTypes { get; init; } = Array.Empty<string>();
    public IReadOnlyList<string> EntityScopes { get; init; } = Array.Empty<string>();
    public IReadOnlyList<string> UnitOfMeasure { get; init; } = Array.Empty<string>();
    public IReadOnlyList<string> GoalMetricType { get; init; } = Array.Empty<string>();
    public IReadOnlyList<string> ObjectiveMetricType { get; init; } = Array.Empty<string>();
    public IReadOnlyList<string> InitiativeMetricType { get; init; } = Array.Empty<string>();
    public IReadOnlyList<string> ProjectMetricType { get; init; } = Array.Empty<string>();
    public IReadOnlyList<string> GoalAggregation { get; init; } = Array.Empty<string>();
    public IReadOnlyList<string> ConnectionAggregation { get; init; } = Array.Empty<string>();
    public IReadOnlyList<string> ObjectiveTargetAggregation { get; init; } = Array.Empty<string>();
    public IReadOnlyList<string> WaveValues { get; init; } = Array.Empty<string>();
    public IReadOnlyList<string> MaturityValues { get; init; } = Array.Empty<string>();
    public IReadOnlyList<string> ProjectOwnerValues { get; init; } = Array.Empty<string>();
    public IReadOnlyList<string> ProjectSponsorValues { get; init; } = Array.Empty<string>();
    public IReadOnlyList<string> ProjectStageValues { get; init; } = Array.Empty<string>();
    public IReadOnlyList<string> ProjectDeliveryValues { get; init; } = Array.Empty<string>();
    public IReadOnlyList<string> ReadinessValues { get; init; } = Array.Empty<string>();
    public IReadOnlyList<CompanyReferenceDto> Companies { get; init; } = Array.Empty<CompanyReferenceDto>();
}

public sealed class EnterpriseStrategyRuntimeIdPreviewDto
{
    public string GoalId { get; init; } = string.Empty;
    public string ObjectiveId { get; init; } = string.Empty;
    public string InitiativeId { get; init; } = string.Empty;
    public string ProjectId { get; init; } = string.Empty;
}
