using Diten.Application.Common.Models;
using Diten.Application.Dtos.EnterpriseStrategy;
using MediatR;

namespace Diten.Application.Queries.EnterpriseStrategyQueries;

public sealed class GetEnterpriseStrategyOverviewQuery : IRequest<Result<EnterpriseStrategyOverviewDto>>
{
}

public sealed class ListGoalsQuery : IRequest<Result<PagedResponseDto<GoalDto>>>
{
    public PagedRequestDto Request { get; set; } = new();
}

public sealed class GetGoalByIdQuery : IRequest<Result<GoalDetailDto>>
{
    public string GoalId { get; set; } = string.Empty;
}

public sealed class GetGoalObjectivesQuery : IRequest<Result<IReadOnlyList<ObjectiveDto>>>
{
    public string GoalId { get; set; } = string.Empty;
}

public sealed class GetGoalSummaryQuery : IRequest<Result<GoalSummaryDto>>
{
    public string GoalId { get; set; } = string.Empty;
}

public sealed class ListObjectivesQuery : IRequest<Result<PagedResponseDto<ObjectiveDto>>>
{
    public PagedRequestDto Request { get; set; } = new();
}

public sealed class GetObjectiveByIdQuery : IRequest<Result<ObjectiveDetailDto>>
{
    public string ObjectiveId { get; set; } = string.Empty;
}

public sealed class GetObjectiveInitiativesQuery : IRequest<Result<IReadOnlyList<InitiativeStrategyLinkViewDto>>>
{
    public string ObjectiveId { get; set; } = string.Empty;
}

public sealed class GetObjectiveProjectsQuery : IRequest<Result<IReadOnlyList<ProjectStrategyLinkViewDto>>>
{
    public string ObjectiveId { get; set; } = string.Empty;
}

public sealed class GetObjectiveAlignmentSummaryQuery : IRequest<Result<ObjectiveAlignmentSummaryDto>>
{
    public string ObjectiveId { get; set; } = string.Empty;
}

public sealed class ListConnectionsQuery : IRequest<Result<PagedResponseDto<StrategyConnectionDto>>>
{
    public PagedRequestDto Request { get; set; } = new();
}

public sealed class GetConnectionByIdQuery : IRequest<Result<StrategyConnectionDto>>
{
    public string ConnectionId { get; set; } = string.Empty;
}

public sealed class GetConnectionTreeQuery : IRequest<Result<IReadOnlyList<ConnectionTreeNodeDto>>>
{
}

public sealed class GetConnectionGraphQuery : IRequest<Result<ConnectionGraphViewDto>>
{
}

public sealed class GetConnectionMatrixQuery : IRequest<Result<IReadOnlyList<ConnectionMatrixCellDto>>>
{
    public string Mode { get; set; } = "goals-vs-objectives";
}

public sealed class GetConnectionCoverageGapsQuery : IRequest<Result<IReadOnlyList<CoverageGapDto>>>
{
}

public sealed class ValidateConnectionGraphQuery : IRequest<Result<ConnectionGraphViewDto>>
{
}

public sealed class ListInitiativeStrategyLinksQuery : IRequest<Result<PagedResponseDto<InitiativeStrategyLinkViewDto>>>
{
    public PagedRequestDto Request { get; set; } = new();
}

public sealed class ListProjectStrategyLinksQuery : IRequest<Result<PagedResponseDto<ProjectStrategyLinkViewDto>>>
{
    public PagedRequestDto Request { get; set; } = new();
}

public sealed class ListInitiativesQuery : IRequest<Result<PagedResponseDto<InitiativeStrategyLinkViewDto>>>
{
    public PagedRequestDto Request { get; set; } = new();
}

public sealed class GetInitiativeByIdQuery : IRequest<Result<InitiativeDetailDto>>
{
    public string InitiativeId { get; set; } = string.Empty;
}

public sealed class GetInitiativeProjectsQuery : IRequest<Result<IReadOnlyList<ProjectStrategyLinkViewDto>>>
{
    public string InitiativeId { get; set; } = string.Empty;
}

public sealed class GetInitiativeTraceabilityQuery : IRequest<Result<string>>
{
    public string InitiativeId { get; set; } = string.Empty;
}

public sealed class ListProjectsQuery : IRequest<Result<PagedResponseDto<ProjectStrategyLinkViewDto>>>
{
    public PagedRequestDto Request { get; set; } = new();
}

public sealed class GetProjectByIdQuery : IRequest<Result<ProjectDetailDto>>
{
    public string ProjectId { get; set; } = string.Empty;
}

public sealed class GetProjectAuditTrailQuery : IRequest<Result<IReadOnlyList<EnterpriseStrategyAuditEventDto>>>
{
    public string ProjectId { get; set; } = string.Empty;
}

public sealed class GetCompatibleProjectTemplatesQuery : IRequest<Result<IReadOnlyList<ProjectCreationTemplateDto>>>
{
    public string ParentType { get; set; } = string.Empty;
    public string EntityScope { get; set; } = string.Empty;
}

public sealed class GetProjectTraceabilityQuery : IRequest<Result<string>>
{
    public string ProjectId { get; set; } = string.Empty;
}

public sealed class GetProjectUpstreamLineageQuery : IRequest<Result<string>>
{
    public string ProjectId { get; set; } = string.Empty;
}

public sealed class ListPlanningCyclesQuery : IRequest<Result<IReadOnlyList<PlanningCycleDto>>>
{
    public string? Search { get; set; }
    public string? Status { get; set; }
}

public sealed class GetPlanningCycleByIdQuery : IRequest<Result<PlanningCycleDto>>
{
    public string PlanningCycleId { get; set; } = string.Empty;
}

public sealed class ListStrategyPeriodsQuery : IRequest<Result<IReadOnlyList<StrategyPeriodDto>>>
{
    public string? PlanningCycleId { get; set; }
    public string? Search { get; set; }
    public string? Status { get; set; }
}

public sealed class GetStrategyPeriodByIdQuery : IRequest<Result<StrategyPeriodDto>>
{
    public string StrategyPeriodId { get; set; } = string.Empty;
}

public sealed class ResolveDefaultStrategyPeriodQuery : IRequest<Result<StrategyPeriodDto>>
{
    public string CompanyId { get; set; } = string.Empty;
    public string? BusinessUnitId { get; set; }
    public string? RegionId { get; set; }
}

public sealed class GetStrategyPeriodUsageSummaryQuery : IRequest<Result<StrategyPeriodUsageSummaryDto>>
{
    public string StrategyPeriodId { get; set; } = string.Empty;
}
