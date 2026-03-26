using System.Text.Json.Serialization;

namespace Diten.Application.Dtos.EnterpriseStrategy;

public sealed class CreateGoalRequestDto
{
    public string Goal { get; set; } = string.Empty;
    public string CategoryCode { get; set; } = string.Empty;
    public string OwnerId { get; set; } = string.Empty;
    public string StatusCode { get; set; } = string.Empty;
    public string PriorityCode { get; set; } = string.Empty;
    public string GoalStatement { get; set; } = string.Empty;
    public CreateGoalPlanningDto Planning { get; set; } = new();
    public CreateGoalCompanyScopeDto CompanyScope { get; set; } = new();
    public List<CreateGoalMetricDto> Metrics { get; set; } = new();
    public List<CreateGoalYearlyBudgetDto> YearlyBudgets { get; set; } = new();
    public CreateGoalGovernanceDto Governance { get; set; } = new();
    /// <summary>Blank | Template | BlueprintPack — informational; also set source ids when applicable.</summary>
    public string? CreationModeCode { get; set; }
    public string? SourceTemplateId { get; set; }
    public int? SourceTemplateVersion { get; set; }
    public string? SourceBlueprintPackId { get; set; }
    public bool SaveAsTemplate { get; set; }
    public GoalTemplateSaveMetadataDto? TemplateSave { get; set; }
}

public sealed class GoalTemplateSaveMetadataDto
{
    public string TemplateName { get; set; } = string.Empty;
    public string? TemplateDescription { get; set; }
    public string? TemplateCategoryOrTags { get; set; }
    public bool PublishReady { get; set; }
}

public sealed class CreateGoalYearlyBudgetDto
{
    public int Year { get; set; }
    public decimal? RevenueTarget { get; set; }
    public decimal? EbitdaTarget { get; set; }
    public decimal? CapexEnvelope { get; set; }
    public decimal? OpexEnvelope { get; set; }
    public decimal? SavingsTarget { get; set; }
    public decimal? FundingPoolEnvelope { get; set; }
    public decimal? FundingPool { get => FundingPoolEnvelope; set => FundingPoolEnvelope = value; }
    public string? Commentary { get; set; }
}

public sealed class CreateGoalPlanningDto
{
    public DateTime? StartDate { get; set; }
    public DateTime? EndDate { get; set; }
    public int? StartYear { get; set; }
    public int? EndYear { get; set; }
    public string? StrategyPeriodId { get; set; }
    public string? RelatedEntityScope { get; set; }
    public string? ChangeLogRef { get; set; }
}

public sealed class CreateGoalCompanyScopeDto
{
    public string ScopeModeCode { get; set; } = string.Empty;
    public bool AppliesToSelectedCompaniesFlag { get; set; }
    public bool AppliesToAllCompaniesFlag { get; set; }
    public string? RelatedEntityScopeSummary { get; set; }
    public string? PrimaryCompanyId { get; set; }
    public List<string> ApplicableCompanyIds { get; set; } = new();
}

public sealed class CreateGoalMetricDto
{
    public string? MetricAssignmentId { get; set; }
    public string? GoalId { get; set; }
    public string? MetricDefId { get; set; }
    public string MetricName { get; set; } = string.Empty;
    public string MetricTypeCode { get; set; } = string.Empty;
    public decimal? BaselineValue { get; set; }
    public decimal? TargetValue { get; set; }
    public string UnitOfMeasureCode { get; set; } = string.Empty;
    public string AggregationMethodCode { get; set; } = string.Empty;
    public string PolarityCode { get; set; } = string.Empty;
    public string ThresholdModelCode { get; set; } = string.Empty;
    public string ReportingFrequencyCode { get; set; } = string.Empty;
    public bool CascadeMetric { get; set; } = true;
    public string MetricOrigin { get; set; } = "Local";
    public string MetricRole { get; set; } = "Strategic";
    public string RestrictionMode { get; set; } = "GoalGovernedStructure";
    public bool RollupEligible { get; set; } = true;
    [JsonPropertyName("yearlyValues")]
    public List<CreateGoalMetricYearDto> YearlyValues { get; set; } = new();
    [JsonPropertyName("yearlyTargets")]
    [JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingDefault)]
    public List<CreateGoalMetricYearDto>? LegacyYearlyTargets { get; set; }
    public int SortOrder { get; set; }
}

public sealed class CreateGoalGovernanceDto
{
    public string? DecisionReference { get; set; }
    public string? EvidenceLink { get; set; }
}

public sealed class CreateGoalResponseDto
{
    public string GoalId { get; set; } = string.Empty;
    public string Goal { get; set; } = string.Empty;
    public string CategoryCode { get; set; } = string.Empty;
    public string OwnerId { get; set; } = string.Empty;
    public string OwnerDisplayName { get; set; } = string.Empty;
    public string StatusCode { get; set; } = string.Empty;
    public string PriorityCode { get; set; } = string.Empty;
    public string GoalStatement { get; set; } = string.Empty;
    public CreateGoalPlanningDto Planning { get; set; } = new();
    public CreateGoalCompanyScopeDto CompanyScope { get; set; } = new();
    public List<CreateGoalResponseMetricDto> Metrics { get; set; } = new();
    public List<CreateGoalYearlyBudgetDto> YearlyBudgets { get; set; } = new();
    public CreateGoalGovernanceDto Governance { get; set; } = new();
    public int Version { get; set; }
    public DateTime CreatedAtUtc { get; set; }
    public string CreatedBy { get; set; } = string.Empty;
    /// <summary>When <see cref="CreateGoalRequestDto.SaveAsTemplate"/> succeeded, id of the new Goal template in the Strategy Library.</summary>
    public string? SavedTemplateId { get; set; }
    /// <summary>Echo of creation mode / source references stored on the goal.</summary>
    public string? CreationModeCode { get; set; }
    public string? SourceTemplateId { get; set; }
    public int? SourceTemplateVersion { get; set; }
    public string? SourceBlueprintPackId { get; set; }
}

public sealed class CreateGoalResponseMetricDto
{
    public string MetricId { get; set; } = string.Empty;
    public string MetricAssignmentId { get; set; } = string.Empty;
    public string GoalId { get; set; } = string.Empty;
    public string MetricDefId { get; set; } = string.Empty;
    public string MetricName { get; set; } = string.Empty;
    public string MetricTypeCode { get; set; } = string.Empty;
    public decimal? BaselineValue { get; set; }
    public decimal? TargetValue { get; set; }
    public string UnitOfMeasureCode { get; set; } = string.Empty;
    public string AggregationMethodCode { get; set; } = string.Empty;
    public string PolarityCode { get; set; } = string.Empty;
    public string ThresholdModelCode { get; set; } = string.Empty;
    public string ReportingFrequencyCode { get; set; } = string.Empty;
    public bool CascadeMetric { get; set; }
    public string MetricOrigin { get; set; } = string.Empty;
    public string MetricRole { get; set; } = string.Empty;
    public string RestrictionMode { get; set; } = string.Empty;
    public bool RollupEligible { get; set; }
    [JsonPropertyName("yearlyValues")]
    public List<CreateGoalMetricYearDto> YearlyValues { get; set; } = new();
    public int SortOrder { get; set; }
}

public sealed class CreateGoalMetricYearDto
{
    public int Year { get; set; }
    public decimal? BaselineValue { get; set; }
    public decimal? TargetValue { get; set; }
    public decimal? ActualValue { get; set; }
    public decimal? ForecastValue { get; set; }
    public decimal? ThresholdMin { get; set; }
    public decimal? ThresholdMax { get; set; }
    public string? Commentary { get; set; }
    public string? ThresholdCommentary { get; set; }
}
