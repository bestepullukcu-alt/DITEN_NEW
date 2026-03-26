using Asp.Versioning;
using Diten.Application.Commands.EnterpriseStrategyCommands;
using Diten.Application.Common.Models;
using Diten.Application.Dtos.EnterpriseStrategy;
using Diten.Application.EnterpriseStrategy.Services;
using Diten.Application.EnterpriseStrategy.Shared;
using Diten.Application.Queries.EnterpriseStrategyQueries;
using Diten.WebAPI.Security;
using MediatR;
using Microsoft.AspNetCore.Mvc;

namespace Diten.WebAPI.Controllers;

[ApiController]
[ApiVersion("1.0")]
[Route("api/v{version:apiVersion}/enterprise-strategy/goals")]
public sealed class EnterpriseStrategyGoalsController : EnterpriseStrategyApiControllerBase
{
    private readonly IMediator _mediator;
    private readonly ICorrelationContextAccessor _correlation;

    public EnterpriseStrategyGoalsController(IMediator mediator, ICorrelationContextAccessor correlation)
    {
        _mediator = mediator;
        _correlation = correlation;
    }

    [HttpGet]
    [EnterpriseStrategyPermission(EnterpriseStrategyPermissions.GoalView)]
    public async Task<ActionResult<ApiResponseEnvelope<PagedResponseDto<GoalDto>>>> List([FromQuery] PagedRequestDto request, CancellationToken ct)
        => HandleResult(await _mediator.Send(new ListGoalsQuery { Request = request }, ct), _correlation.CorrelationId);

    [HttpPost]
    [EnterpriseStrategyPermission(EnterpriseStrategyPermissions.GoalCreate)]
    public async Task<ActionResult<ApiResponseEnvelope<CreateGoalResponseDto>>> Create([FromBody] CreateGoalRequestDto body, CancellationToken ct)
    {
        var mapped = ToGoalDto(body);
        var result = await _mediator.Send(new CreateGoalCommand
        {
            Goal = mapped,
            Actor = User?.Identity?.Name ?? "anonymous",
            CorrelationId = _correlation.CorrelationId
        }, ct);
        if (!result.IsSuccess)
            return HandleResult(Result<CreateGoalResponseDto>.Failure(result.ErrorCode ?? EnterpriseStrategyErrorCodes.ValidationError, result.Errors), _correlation.CorrelationId);

        var response = ToCreateResponse(result.Value!);
        return HandleResult(Result<CreateGoalResponseDto>.Success(response), _correlation.CorrelationId);
    }

    [HttpGet("{goalId}")]
    [EnterpriseStrategyPermission(EnterpriseStrategyPermissions.GoalView)]
    public async Task<ActionResult<ApiResponseEnvelope<GoalDetailDto>>> Get(string goalId, CancellationToken ct)
        => HandleResult(await _mediator.Send(new GetGoalByIdQuery { GoalId = goalId }, ct), _correlation.CorrelationId);

    [HttpPut("{goalId}")]
    [EnterpriseStrategyPermission(EnterpriseStrategyPermissions.GoalEdit)]
    public async Task<ActionResult<ApiResponseEnvelope<GoalDto>>> Update(string goalId, [FromBody] GoalDto body, [FromHeader(Name = "If-Match")] int expectedVersion, CancellationToken ct)
        => HandleResult(await _mediator.Send(new UpdateGoalCommand
        {
            GoalId = goalId,
            Goal = body,
            ExpectedVersion = expectedVersion,
            Actor = User?.Identity?.Name ?? "anonymous",
            CorrelationId = _correlation.CorrelationId
        }, ct), _correlation.CorrelationId);

    [HttpPatch("{goalId}/status")]
    [EnterpriseStrategyPermission(EnterpriseStrategyPermissions.GoalActivate)]
    public async Task<ActionResult<ApiResponseEnvelope<GoalDto>>> ChangeStatus(string goalId, [FromBody] StatusChangeRequestDto body, CancellationToken ct)
        => HandleResult(await _mediator.Send(new ChangeGoalStatusCommand
        {
            GoalId = goalId,
            Status = body.Status,
            ExpectedVersion = body.ExpectedVersion,
            Actor = User?.Identity?.Name ?? "anonymous",
            CorrelationId = _correlation.CorrelationId
        }, ct), _correlation.CorrelationId);

    [HttpPost("{goalId}/archive")]
    [EnterpriseStrategyPermission(EnterpriseStrategyPermissions.GoalArchive)]
    public async Task<ActionResult<ApiResponseEnvelope<GoalDto>>> Archive(string goalId, [FromBody] MutationMetadataDto body, CancellationToken ct)
        => HandleResult(await _mediator.Send(new ArchiveGoalCommand
        {
            GoalId = goalId,
            ExpectedVersion = body.ExpectedVersion,
            Actor = User?.Identity?.Name ?? "anonymous",
            CorrelationId = _correlation.CorrelationId
        }, ct), _correlation.CorrelationId);

    [HttpPost("{goalId}/restore")]
    [EnterpriseStrategyPermission(EnterpriseStrategyPermissions.GoalEdit)]
    public async Task<ActionResult<ApiResponseEnvelope<GoalDto>>> Restore(string goalId, [FromBody] MutationMetadataDto body, CancellationToken ct)
        => HandleResult(await _mediator.Send(new RestoreGoalCommand
        {
            GoalId = goalId,
            ExpectedVersion = body.ExpectedVersion,
            Actor = User?.Identity?.Name ?? "anonymous",
            CorrelationId = _correlation.CorrelationId
        }, ct), _correlation.CorrelationId);

    [HttpGet("{goalId}/objectives")]
    [EnterpriseStrategyPermission(EnterpriseStrategyPermissions.ObjectiveView)]
    public async Task<ActionResult<ApiResponseEnvelope<IReadOnlyList<ObjectiveDto>>>> Objectives(string goalId, CancellationToken ct)
        => HandleResult(await _mediator.Send(new GetGoalObjectivesQuery { GoalId = goalId }, ct), _correlation.CorrelationId);

    [HttpGet("{goalId}/summary")]
    [EnterpriseStrategyPermission(EnterpriseStrategyPermissions.GoalView)]
    public async Task<ActionResult<ApiResponseEnvelope<GoalSummaryDto>>> Summary(string goalId, CancellationToken ct)
        => HandleResult(await _mediator.Send(new GetGoalSummaryQuery { GoalId = goalId }, ct), _correlation.CorrelationId);

    private static GoalDto ToGoalDto(CreateGoalRequestDto request)
    {
        var scope = request.CompanyScope ?? new CreateGoalCompanyScopeDto();
        var planning = request.Planning ?? new CreateGoalPlanningDto();
        var governance = request.Governance ?? new CreateGoalGovernanceDto();
        var planningStart = planning.StartDate.HasValue
            ? DateTime.SpecifyKind(planning.StartDate.Value.Date, DateTimeKind.Utc)
            : (planning.StartYear.HasValue
                ? DateTime.SpecifyKind(new DateTime(planning.StartYear.Value, 1, 1), DateTimeKind.Utc)
                : (DateTime?)null);
        var planningEnd = planning.EndDate.HasValue
            ? DateTime.SpecifyKind(planning.EndDate.Value.Date, DateTimeKind.Utc)
            : (planning.EndYear.HasValue
                ? DateTime.SpecifyKind(new DateTime(planning.EndYear.Value, 12, 31), DateTimeKind.Utc)
                : (DateTime?)null);
        var startYear = planningStart?.Year ?? planning.StartYear;
        var endYear = planningEnd?.Year ?? planning.EndYear;
        var scopeMode = NormalizeScopeMode(scope.ScopeModeCode);
        var ownerDisplay = EnterpriseStrategyLookupCatalog.OwnerReferences
            .FirstOrDefault(x => string.Equals(x.OwnerId, request.OwnerId, StringComparison.OrdinalIgnoreCase))
            ?.DisplayName ?? request.OwnerId;

        return new GoalDto
        {
            Id = string.Empty,
            Name = request.Goal?.Trim() ?? string.Empty,
            Category = request.CategoryCode?.Trim() ?? string.Empty,
            OwnerId = request.OwnerId?.Trim() ?? string.Empty,
            Owner = ownerDisplay,
            OwnerDisplayName = ownerDisplay,
            Status = request.StatusCode?.Trim() ?? string.Empty,
            Priority = request.PriorityCode?.Trim() ?? string.Empty,
            Statement = request.GoalStatement?.Trim() ?? string.Empty,
            PlanningHorizonStart = planningStart,
            PlanningHorizonEnd = planningEnd,
            StrategyPeriodId = string.IsNullOrWhiteSpace(planning.StrategyPeriodId) ? null : planning.StrategyPeriodId.Trim(),
            StartYear = startYear,
            EndYear = endYear,
            EntityScope = planning.RelatedEntityScope?.Trim() ?? string.Empty,
            RelatedEntityScopeSummary = scope.RelatedEntityScopeSummary?.Trim() ?? planning.RelatedEntityScope?.Trim(),
            ChangeLogRef = planning.ChangeLogRef?.Trim(),
            ScopeMode = scopeMode,
            AppliesToAllCompaniesFlag = scope.AppliesToAllCompaniesFlag || string.Equals(scopeMode, "Enterprise", StringComparison.OrdinalIgnoreCase),
            AppliesToSelectedCompaniesFlag = scope.AppliesToSelectedCompaniesFlag || (scope.ApplicableCompanyIds?.Count > 0),
            PrimaryCompanyId = string.IsNullOrWhiteSpace(scope.PrimaryCompanyId) ? null : scope.PrimaryCompanyId.Trim(),
            ApplicableCompanyIds = (scope.ApplicableCompanyIds ?? new()).Where(x => !string.IsNullOrWhiteSpace(x)).Select(x => x.Trim()).Distinct(StringComparer.OrdinalIgnoreCase).ToList(),
            DecisionReference = governance.DecisionReference?.Trim(),
            EvidenceReference = governance.EvidenceLink?.Trim(),
            Version = 1,
            YearlyBudgets = (request.YearlyBudgets ?? new()).Select(x => new GoalYearlyBudgetEnvelopeDto
            {
                Year = x.Year,
                RevenueTarget = x.RevenueTarget,
                EbitdaTarget = x.EbitdaTarget,
                CapexEnvelope = x.CapexEnvelope,
                OpexEnvelope = x.OpexEnvelope,
                SavingsTarget = x.SavingsTarget,
                FundingPoolEnvelope = x.FundingPoolEnvelope ?? x.FundingPool,
                Commentary = x.Commentary
            }).ToList(),
            SourceTemplateType = string.IsNullOrWhiteSpace(request.CreationModeCode) ? null : request.CreationModeCode.Trim(),
            SourceTemplateId = string.IsNullOrWhiteSpace(request.SourceTemplateId) ? null : request.SourceTemplateId.Trim(),
            SourceTemplateVersion = request.SourceTemplateVersion,
            SourceBlueprintPackId = string.IsNullOrWhiteSpace(request.SourceBlueprintPackId) ? null : request.SourceBlueprintPackId.Trim(),
            CreatedFromLibrary = !string.IsNullOrWhiteSpace(request.SourceTemplateId) || !string.IsNullOrWhiteSpace(request.SourceBlueprintPackId),
            SaveAsTemplate = request.SaveAsTemplate,
            TemplateSave = request.TemplateSave,
            Metrics = (request.Metrics ?? new()).Select((m, i) => new GoalMetricDto
            {
                // Yearly targets are the authoritative metric-value model.
                // Baseline/target are derived for backward compatibility.
                // They are still persisted for legacy reads/exports.
                // This keeps create payloads deterministic across old/new clients.
                Id = string.Empty,
                MetricAssignmentId = string.IsNullOrWhiteSpace(m.MetricAssignmentId) ? string.Empty : m.MetricAssignmentId.Trim(),
                MetricDefId = m.MetricDefId?.Trim() ?? string.Empty,
                MetricName = m.MetricName?.Trim() ?? string.Empty,
                MetricType = m.MetricTypeCode?.Trim() ?? string.Empty,
                BaselineValue = ResolveBaselineValue(m),
                TargetValue = ResolveTargetValue(m),
                UnitOfMeasure = m.UnitOfMeasureCode?.Trim() ?? string.Empty,
                AggregationMethod = m.AggregationMethodCode?.Trim() ?? string.Empty,
                PolarityCode = m.PolarityCode?.Trim() ?? string.Empty,
                ThresholdModelCode = m.ThresholdModelCode?.Trim() ?? string.Empty,
                ReportingFrequencyCode = m.ReportingFrequencyCode?.Trim() ?? string.Empty,
                CascadeMetric = m.CascadeMetric,
                MetricOrigin = string.IsNullOrWhiteSpace(m.MetricOrigin) ? "Local" : m.MetricOrigin.Trim(),
                MetricRole = string.IsNullOrWhiteSpace(m.MetricRole) ? "Strategic" : m.MetricRole.Trim(),
                RestrictionMode = string.IsNullOrWhiteSpace(m.RestrictionMode) ? "GoalGovernedStructure" : m.RestrictionMode.Trim(),
                RollupEligible = m.RollupEligible,
                YearlyValues = GoalContractNormalizer.CoalesceCreateMetricYears(m).Select(y => new GoalMetricYearValueDto
                {
                    Year = y.Year,
                    BaselineValue = y.BaselineValue,
                    TargetValue = y.TargetValue,
                    ActualValue = y.ActualValue,
                    ForecastValue = y.ForecastValue,
                    ThresholdMin = y.ThresholdMin,
                    ThresholdMax = y.ThresholdMax,
                    Commentary = y.Commentary,
                    ThresholdCommentary = y.ThresholdCommentary
                }).OrderBy(y => y.Year).ToList(),
                SortOrder = m.SortOrder <= 0 ? i + 1 : m.SortOrder,
                MetricBindingStatus = "Bound"
            }).ToList()
        };
    }

    private static CreateGoalResponseDto ToCreateResponse(GoalDto goal)
    {
        var startYear = goal.PlanningHorizonStart?.Year;
        var endYear = goal.PlanningHorizonEnd?.Year;
        return new CreateGoalResponseDto
        {
            GoalId = goal.Id,
            Goal = goal.Name,
            CreationModeCode = goal.SourceTemplateType,
            SourceTemplateId = goal.SourceTemplateId,
            SourceTemplateVersion = goal.SourceTemplateVersion,
            SourceBlueprintPackId = goal.SourceBlueprintPackId,
            CategoryCode = goal.Category,
            OwnerId = string.IsNullOrWhiteSpace(goal.OwnerId) ? goal.Owner : goal.OwnerId,
            OwnerDisplayName = string.IsNullOrWhiteSpace(goal.OwnerDisplayName) ? goal.Owner : goal.OwnerDisplayName,
            StatusCode = goal.Status,
            PriorityCode = goal.Priority,
            GoalStatement = goal.Statement,
            Planning = new CreateGoalPlanningDto
            {
                StartDate = goal.PlanningHorizonStart?.Date,
                EndDate = goal.PlanningHorizonEnd?.Date,
                StartYear = startYear,
                EndYear = endYear,
                StrategyPeriodId = goal.StrategyPeriodId,
                RelatedEntityScope = goal.EntityScope,
                ChangeLogRef = goal.ChangeLogRef
            },
            CompanyScope = new CreateGoalCompanyScopeDto
            {
                ScopeModeCode = goal.ScopeMode,
                AppliesToSelectedCompaniesFlag = goal.AppliesToSelectedCompaniesFlag,
                AppliesToAllCompaniesFlag = goal.AppliesToAllCompaniesFlag,
                RelatedEntityScopeSummary = goal.RelatedEntityScopeSummary,
                PrimaryCompanyId = goal.PrimaryCompanyId,
                ApplicableCompanyIds = goal.ApplicableCompanyIds
            },
            YearlyBudgets = (goal.YearlyBudgets ?? new()).Select(x => new CreateGoalYearlyBudgetDto
            {
                Year = x.Year,
                RevenueTarget = x.RevenueTarget,
                EbitdaTarget = x.EbitdaTarget,
                CapexEnvelope = x.CapexEnvelope,
                OpexEnvelope = x.OpexEnvelope,
                SavingsTarget = x.SavingsTarget,
                FundingPoolEnvelope = x.FundingPoolEnvelope,
                FundingPool = x.FundingPoolEnvelope,
                Commentary = x.Commentary
            }).ToList(),
            Metrics = goal.Metrics.Select((m, i) => new CreateGoalResponseMetricDto
            {
                MetricId = m.Id,
                MetricAssignmentId = string.IsNullOrWhiteSpace(m.MetricAssignmentId) ? m.Id : m.MetricAssignmentId,
                GoalId = goal.Id,
                MetricDefId = m.MetricDefId,
                MetricName = m.MetricName,
                MetricTypeCode = m.MetricType,
                BaselineValue = m.BaselineValue,
                TargetValue = m.TargetValue,
                UnitOfMeasureCode = m.UnitOfMeasure,
                AggregationMethodCode = m.AggregationMethod,
                PolarityCode = m.PolarityCode,
                ThresholdModelCode = m.ThresholdModelCode,
                ReportingFrequencyCode = m.ReportingFrequencyCode,
                CascadeMetric = m.CascadeMetric,
                MetricOrigin = m.MetricOrigin,
                MetricRole = m.MetricRole,
                RestrictionMode = m.RestrictionMode,
                RollupEligible = m.RollupEligible,
                YearlyValues = (m.YearlyValues ?? new()).OrderBy(y => y.Year).Select(y => new CreateGoalMetricYearDto
                {
                    Year = y.Year,
                    BaselineValue = y.BaselineValue,
                    TargetValue = y.TargetValue,
                    ActualValue = y.ActualValue,
                    ForecastValue = y.ForecastValue,
                    ThresholdMin = y.ThresholdMin,
                    ThresholdMax = y.ThresholdMax,
                    Commentary = y.Commentary,
                    ThresholdCommentary = y.ThresholdCommentary
                }).ToList(),
                SortOrder = m.SortOrder <= 0 ? i + 1 : m.SortOrder
            }).ToList(),
            Governance = new CreateGoalGovernanceDto
            {
                DecisionReference = goal.DecisionReference,
                EvidenceLink = goal.EvidenceReference
            },
            Version = goal.Version,
            CreatedAtUtc = goal.CreatedAt,
            CreatedBy = goal.CreatedBy ?? string.Empty,
            SavedTemplateId = goal.SavedTemplateId
        };
    }

    private static string NormalizeScopeMode(string? code)
    {
        var value = (code ?? string.Empty).Trim();
        if (value.Equals("SINGLE_COMPANY", StringComparison.OrdinalIgnoreCase)) return "SingleCompany";
        if (value.Equals("MULTI_COMPANY", StringComparison.OrdinalIgnoreCase)) return "MultiCompany";
        if (value.Equals("ENTERPRISE", StringComparison.OrdinalIgnoreCase)) return "Enterprise";
        return value;
    }

    private static decimal ResolveBaselineValue(CreateGoalMetricDto metric)
    {
        var yearly = GoalContractNormalizer.CoalesceCreateMetricYears(metric).OrderBy(x => x.Year).ToList();
        return yearly.Count > 0 ? (yearly[0].TargetValue ?? 0m) : (metric.BaselineValue ?? 0m);
    }

    private static decimal ResolveTargetValue(CreateGoalMetricDto metric)
    {
        var yearly = GoalContractNormalizer.CoalesceCreateMetricYears(metric).OrderBy(x => x.Year).ToList();
        return yearly.Count > 0 ? (yearly[^1].TargetValue ?? 0m) : (metric.TargetValue ?? 0m);
    }
}
