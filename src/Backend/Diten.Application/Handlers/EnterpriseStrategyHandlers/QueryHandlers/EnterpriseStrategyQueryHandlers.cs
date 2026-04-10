using Diten.Application.Common.Models;
using Diten.Application.Dtos.EnterpriseStrategy;
using Diten.Application.EnterpriseStrategy.Services;
using Diten.Application.Queries.EnterpriseStrategyQueries;
using MediatR;

namespace Diten.Application.Handlers.EnterpriseStrategyHandlers.QueryHandlers;

public sealed class GetEnterpriseStrategyOverviewQueryHandler
    : IRequestHandler<GetEnterpriseStrategyOverviewQuery, Result<EnterpriseStrategyOverviewDto>>
{
    private readonly IGoalService _goals;
    private readonly IObjectiveService _objectives;
    private readonly IConnectionService _connections;

    public GetEnterpriseStrategyOverviewQueryHandler(IGoalService goals, IObjectiveService objectives, IConnectionService connections)
    {
        _goals = goals;
        _objectives = objectives;
        _connections = connections;
    }

    public async Task<Result<EnterpriseStrategyOverviewDto>> Handle(GetEnterpriseStrategyOverviewQuery request, CancellationToken cancellationToken)
    {
        var goals = await _goals.ListAsync(new PagedRequestDto { Page = 1, PageSize = 200 }, cancellationToken);
        var objectives = await _objectives.ListAsync(new PagedRequestDto { Page = 1, PageSize = 500 }, cancellationToken);
        var gaps = await _connections.CoverageGapsAsync(cancellationToken);

        var dto = new EnterpriseStrategyOverviewDto
        {
            GoalsCount = goals.Value?.TotalCount ?? 0,
            ObjectivesCount = objectives.Value?.TotalCount ?? 0,
            ActiveGoalsCount = goals.Value?.Items.Count(x => string.Equals(x.Status, "Active", StringComparison.OrdinalIgnoreCase)) ?? 0,
            ActiveObjectivesCount = objectives.Value?.Items.Count(x => string.Equals(x.Status, "Active", StringComparison.OrdinalIgnoreCase)) ?? 0,
            ConnectionGapsCount = gaps.Value?.Count ?? 0
        };
        return Result<EnterpriseStrategyOverviewDto>.Success(dto);
    }
}

public sealed class ListGoalsQueryHandler
    : IRequestHandler<ListGoalsQuery, Result<PagedResponseDto<GoalDto>>>
{
    private readonly IGoalService _service;
    public ListGoalsQueryHandler(IGoalService service) => _service = service;
    public Task<Result<PagedResponseDto<GoalDto>>> Handle(ListGoalsQuery request, CancellationToken cancellationToken) => _service.ListAsync(request.Request, cancellationToken);
}

public sealed class ListObjectivesQueryHandler
    : IRequestHandler<ListObjectivesQuery, Result<PagedResponseDto<ObjectiveDto>>>
{
    private readonly IObjectiveService _service;
    public ListObjectivesQueryHandler(IObjectiveService service) => _service = service;
    public Task<Result<PagedResponseDto<ObjectiveDto>>> Handle(ListObjectivesQuery request, CancellationToken cancellationToken) => _service.ListAsync(request.Request, cancellationToken);
}

public sealed class ListConnectionsQueryHandler
    : IRequestHandler<ListConnectionsQuery, Result<PagedResponseDto<StrategyConnectionDto>>>
{
    private readonly IConnectionService _service;
    public ListConnectionsQueryHandler(IConnectionService service) => _service = service;
    public Task<Result<PagedResponseDto<StrategyConnectionDto>>> Handle(ListConnectionsQuery request, CancellationToken cancellationToken) => _service.ListAsync(request.Request, cancellationToken);
}

public sealed class ListInitiativeStrategyLinksQueryHandler
    : IRequestHandler<ListInitiativeStrategyLinksQuery, Result<PagedResponseDto<InitiativeStrategyLinkViewDto>>>
{
    private readonly IObjectiveService _service;

    public ListInitiativeStrategyLinksQueryHandler(IObjectiveService service)
    {
        _service = service;
    }

    public async Task<Result<PagedResponseDto<InitiativeStrategyLinkViewDto>>> Handle(ListInitiativeStrategyLinksQuery request, CancellationToken cancellationToken)
    {
        var list = await _service.GetInitiativesAsync(request.Request.Filters.TryGetValue("objectiveId", out var objectiveId) ? objectiveId : string.Empty, cancellationToken);
        var items = list.Value ?? Array.Empty<InitiativeStrategyLinkViewDto>();

        return Result<PagedResponseDto<InitiativeStrategyLinkViewDto>>.Success(new PagedResponseDto<InitiativeStrategyLinkViewDto>
        {
            Page = request.Request.Page,
            PageSize = request.Request.PageSize,
            TotalCount = items.Count,
            Items = items
        });
    }
}

public sealed class ListProjectStrategyLinksQueryHandler
    : IRequestHandler<ListProjectStrategyLinksQuery, Result<PagedResponseDto<ProjectStrategyLinkViewDto>>>
{
    private readonly IObjectiveService _service;

    public ListProjectStrategyLinksQueryHandler(IObjectiveService service)
    {
        _service = service;
    }

    public async Task<Result<PagedResponseDto<ProjectStrategyLinkViewDto>>> Handle(ListProjectStrategyLinksQuery request, CancellationToken cancellationToken)
    {
        var list = await _service.GetProjectsAsync(request.Request.Filters.TryGetValue("objectiveId", out var objectiveId) ? objectiveId : string.Empty, cancellationToken);
        var items = list.Value ?? Array.Empty<ProjectStrategyLinkViewDto>();

        return Result<PagedResponseDto<ProjectStrategyLinkViewDto>>.Success(new PagedResponseDto<ProjectStrategyLinkViewDto>
        {
            Page = request.Request.Page,
            PageSize = request.Request.PageSize,
            TotalCount = items.Count,
            Items = items
        });
    }
}

public sealed class GetGoalByIdQueryHandler : IRequestHandler<GetGoalByIdQuery, Result<GoalDetailDto>>
{
    private readonly IGoalService _service;
    public GetGoalByIdQueryHandler(IGoalService service) => _service = service;
    public Task<Result<GoalDetailDto>> Handle(GetGoalByIdQuery request, CancellationToken cancellationToken) => _service.GetAsync(request.GoalId, cancellationToken);
}

public sealed class GetGoalObjectivesQueryHandler : IRequestHandler<GetGoalObjectivesQuery, Result<IReadOnlyList<ObjectiveDto>>>
{
    private readonly IGoalService _service;
    public GetGoalObjectivesQueryHandler(IGoalService service) => _service = service;
    public Task<Result<IReadOnlyList<ObjectiveDto>>> Handle(GetGoalObjectivesQuery request, CancellationToken cancellationToken) => _service.GetObjectivesAsync(request.GoalId, cancellationToken);
}

public sealed class GetGoalSummaryQueryHandler : IRequestHandler<GetGoalSummaryQuery, Result<GoalSummaryDto>>
{
    private readonly IGoalService _service;
    public GetGoalSummaryQueryHandler(IGoalService service) => _service = service;
    public Task<Result<GoalSummaryDto>> Handle(GetGoalSummaryQuery request, CancellationToken cancellationToken) => _service.GetSummaryAsync(request.GoalId, cancellationToken);
}

public sealed class GetObjectiveByIdQueryHandler : IRequestHandler<GetObjectiveByIdQuery, Result<ObjectiveDetailDto>>
{
    private readonly IObjectiveService _service;
    public GetObjectiveByIdQueryHandler(IObjectiveService service) => _service = service;
    public Task<Result<ObjectiveDetailDto>> Handle(GetObjectiveByIdQuery request, CancellationToken cancellationToken) => _service.GetAsync(request.ObjectiveId, cancellationToken);
}

public sealed class GetObjectiveInitiativesQueryHandler : IRequestHandler<GetObjectiveInitiativesQuery, Result<IReadOnlyList<InitiativeStrategyLinkViewDto>>>
{
    private readonly IObjectiveService _service;
    public GetObjectiveInitiativesQueryHandler(IObjectiveService service) => _service = service;
    public Task<Result<IReadOnlyList<InitiativeStrategyLinkViewDto>>> Handle(GetObjectiveInitiativesQuery request, CancellationToken cancellationToken) => _service.GetInitiativesAsync(request.ObjectiveId, cancellationToken);
}

public sealed class GetObjectiveProjectsQueryHandler : IRequestHandler<GetObjectiveProjectsQuery, Result<IReadOnlyList<ProjectStrategyLinkViewDto>>>
{
    private readonly IObjectiveService _service;
    public GetObjectiveProjectsQueryHandler(IObjectiveService service) => _service = service;
    public Task<Result<IReadOnlyList<ProjectStrategyLinkViewDto>>> Handle(GetObjectiveProjectsQuery request, CancellationToken cancellationToken) => _service.GetProjectsAsync(request.ObjectiveId, cancellationToken);
}

public sealed class GetObjectiveAlignmentSummaryQueryHandler : IRequestHandler<GetObjectiveAlignmentSummaryQuery, Result<ObjectiveAlignmentSummaryDto>>
{
    private readonly IObjectiveService _service;
    public GetObjectiveAlignmentSummaryQueryHandler(IObjectiveService service) => _service = service;
    public Task<Result<ObjectiveAlignmentSummaryDto>> Handle(GetObjectiveAlignmentSummaryQuery request, CancellationToken cancellationToken) => _service.GetAlignmentSummaryAsync(request.ObjectiveId, cancellationToken);
}

public sealed class GetConnectionByIdQueryHandler : IRequestHandler<GetConnectionByIdQuery, Result<StrategyConnectionDto>>
{
    private readonly IConnectionService _service;
    public GetConnectionByIdQueryHandler(IConnectionService service) => _service = service;
    public Task<Result<StrategyConnectionDto>> Handle(GetConnectionByIdQuery request, CancellationToken cancellationToken) => _service.GetAsync(request.ConnectionId, cancellationToken);
}

public sealed class GetConnectionTreeQueryHandler : IRequestHandler<GetConnectionTreeQuery, Result<IReadOnlyList<ConnectionTreeNodeDto>>>
{
    private readonly IConnectionService _service;
    public GetConnectionTreeQueryHandler(IConnectionService service) => _service = service;
    public Task<Result<IReadOnlyList<ConnectionTreeNodeDto>>> Handle(GetConnectionTreeQuery request, CancellationToken cancellationToken) => _service.TreeAsync(cancellationToken);
}

public sealed class GetConnectionGraphQueryHandler : IRequestHandler<GetConnectionGraphQuery, Result<ConnectionGraphViewDto>>
{
    private readonly IConnectionService _service;
    public GetConnectionGraphQueryHandler(IConnectionService service) => _service = service;
    public Task<Result<ConnectionGraphViewDto>> Handle(GetConnectionGraphQuery request, CancellationToken cancellationToken) => _service.GraphAsync(cancellationToken);
}

public sealed class GetConnectionMatrixQueryHandler : IRequestHandler<GetConnectionMatrixQuery, Result<IReadOnlyList<ConnectionMatrixCellDto>>>
{
    private readonly IConnectionService _service;
    public GetConnectionMatrixQueryHandler(IConnectionService service) => _service = service;
    public Task<Result<IReadOnlyList<ConnectionMatrixCellDto>>> Handle(GetConnectionMatrixQuery request, CancellationToken cancellationToken) => _service.MatrixAsync(request.Mode, cancellationToken);
}

public sealed class GetConnectionCoverageGapsQueryHandler : IRequestHandler<GetConnectionCoverageGapsQuery, Result<IReadOnlyList<CoverageGapDto>>>
{
    private readonly IConnectionService _service;
    public GetConnectionCoverageGapsQueryHandler(IConnectionService service) => _service = service;
    public Task<Result<IReadOnlyList<CoverageGapDto>>> Handle(GetConnectionCoverageGapsQuery request, CancellationToken cancellationToken) => _service.CoverageGapsAsync(cancellationToken);
}

public sealed class ValidateConnectionGraphQueryHandler : IRequestHandler<ValidateConnectionGraphQuery, Result<ConnectionGraphViewDto>>
{
    private readonly IConnectionService _service;
    public ValidateConnectionGraphQueryHandler(IConnectionService service) => _service = service;
    public Task<Result<ConnectionGraphViewDto>> Handle(ValidateConnectionGraphQuery request, CancellationToken cancellationToken) => _service.ValidateGraphAsync(cancellationToken);
}

public sealed class ListInitiativesQueryHandler : IRequestHandler<ListInitiativesQuery, Result<PagedResponseDto<InitiativeStrategyLinkViewDto>>>
{
    private readonly IInitiativeOrchestrationService _service;
    public ListInitiativesQueryHandler(IInitiativeOrchestrationService service) => _service = service;
    public Task<Result<PagedResponseDto<InitiativeStrategyLinkViewDto>>> Handle(ListInitiativesQuery request, CancellationToken cancellationToken) =>
        _service.ListAsync(request.Request, cancellationToken);
}

public sealed class GetInitiativeByIdQueryHandler : IRequestHandler<GetInitiativeByIdQuery, Result<InitiativeDetailDto>>
{
    private readonly IInitiativeOrchestrationService _service;
    public GetInitiativeByIdQueryHandler(IInitiativeOrchestrationService service) => _service = service;
    public Task<Result<InitiativeDetailDto>> Handle(GetInitiativeByIdQuery request, CancellationToken cancellationToken) =>
        _service.GetAsync(request.InitiativeId, cancellationToken);
}

public sealed class GetInitiativeProjectsQueryHandler : IRequestHandler<GetInitiativeProjectsQuery, Result<IReadOnlyList<ProjectStrategyLinkViewDto>>>
{
    private readonly IInitiativeOrchestrationService _service;
    public GetInitiativeProjectsQueryHandler(IInitiativeOrchestrationService service) => _service = service;
    public Task<Result<IReadOnlyList<ProjectStrategyLinkViewDto>>> Handle(GetInitiativeProjectsQuery request, CancellationToken cancellationToken) =>
        _service.ProjectsAsync(request.InitiativeId, cancellationToken);
}

public sealed class GetInitiativeTraceabilityQueryHandler : IRequestHandler<GetInitiativeTraceabilityQuery, Result<string>>
{
    private readonly IInitiativeOrchestrationService _service;
    public GetInitiativeTraceabilityQueryHandler(IInitiativeOrchestrationService service) => _service = service;
    public Task<Result<string>> Handle(GetInitiativeTraceabilityQuery request, CancellationToken cancellationToken) =>
        _service.TraceabilityAsync(request.InitiativeId, cancellationToken);
}

public sealed class ListProjectsQueryHandler : IRequestHandler<ListProjectsQuery, Result<PagedResponseDto<ProjectStrategyLinkViewDto>>>
{
    private readonly IProjectOrchestrationService _service;
    public ListProjectsQueryHandler(IProjectOrchestrationService service) => _service = service;
    public Task<Result<PagedResponseDto<ProjectStrategyLinkViewDto>>> Handle(ListProjectsQuery request, CancellationToken cancellationToken) =>
        _service.ListAsync(request.Request, cancellationToken);
}

public sealed class GetProjectByIdQueryHandler : IRequestHandler<GetProjectByIdQuery, Result<ProjectDetailDto>>
{
    private readonly IProjectOrchestrationService _service;
    public GetProjectByIdQueryHandler(IProjectOrchestrationService service) => _service = service;
    public Task<Result<ProjectDetailDto>> Handle(GetProjectByIdQuery request, CancellationToken cancellationToken) =>
        _service.GetAsync(request.ProjectId, cancellationToken);
}

public sealed class GetProjectAuditTrailQueryHandler : IRequestHandler<GetProjectAuditTrailQuery, Result<IReadOnlyList<EnterpriseStrategyAuditEventDto>>>
{
    private readonly IProjectOrchestrationService _service;
    public GetProjectAuditTrailQueryHandler(IProjectOrchestrationService service) => _service = service;
    public Task<Result<IReadOnlyList<EnterpriseStrategyAuditEventDto>>> Handle(GetProjectAuditTrailQuery request, CancellationToken cancellationToken) =>
        _service.GetAuditTrailAsync(request.ProjectId, cancellationToken);
}

public sealed class GetCompatibleProjectTemplatesQueryHandler : IRequestHandler<GetCompatibleProjectTemplatesQuery, Result<IReadOnlyList<ProjectCreationTemplateDto>>>
{
    private readonly IProjectOrchestrationService _service;
    public GetCompatibleProjectTemplatesQueryHandler(IProjectOrchestrationService service) => _service = service;
    public Task<Result<IReadOnlyList<ProjectCreationTemplateDto>>> Handle(GetCompatibleProjectTemplatesQuery request, CancellationToken cancellationToken) =>
        _service.GetCompatibleTemplatesAsync(request.ParentType, request.EntityScope, cancellationToken);
}

public sealed class GetProjectTraceabilityQueryHandler : IRequestHandler<GetProjectTraceabilityQuery, Result<string>>
{
    private readonly IProjectOrchestrationService _service;
    public GetProjectTraceabilityQueryHandler(IProjectOrchestrationService service) => _service = service;
    public Task<Result<string>> Handle(GetProjectTraceabilityQuery request, CancellationToken cancellationToken) =>
        _service.TraceabilityAsync(request.ProjectId, cancellationToken);
}

public sealed class GetProjectUpstreamLineageQueryHandler : IRequestHandler<GetProjectUpstreamLineageQuery, Result<string>>
{
    private readonly IProjectOrchestrationService _service;
    public GetProjectUpstreamLineageQueryHandler(IProjectOrchestrationService service) => _service = service;
    public Task<Result<string>> Handle(GetProjectUpstreamLineageQuery request, CancellationToken cancellationToken) =>
        _service.UpstreamLineageAsync(request.ProjectId, cancellationToken);
}

public sealed class ListPlanningCyclesQueryHandler : IRequestHandler<ListPlanningCyclesQuery, Result<IReadOnlyList<PlanningCycleDto>>>
{
    private readonly IPlanningCycleService _service;
    public ListPlanningCyclesQueryHandler(IPlanningCycleService service) => _service = service;
    public Task<Result<IReadOnlyList<PlanningCycleDto>>> Handle(ListPlanningCyclesQuery request, CancellationToken cancellationToken) =>
        _service.ListPlanningCyclesAsync(request.Search, request.Status, cancellationToken);
}

public sealed class GetPlanningCycleByIdQueryHandler : IRequestHandler<GetPlanningCycleByIdQuery, Result<PlanningCycleDto>>
{
    private readonly IPlanningCycleService _service;
    public GetPlanningCycleByIdQueryHandler(IPlanningCycleService service) => _service = service;
    public Task<Result<PlanningCycleDto>> Handle(GetPlanningCycleByIdQuery request, CancellationToken cancellationToken) =>
        _service.GetPlanningCycleAsync(request.PlanningCycleId, cancellationToken);
}

public sealed class ListStrategyPeriodsQueryHandler : IRequestHandler<ListStrategyPeriodsQuery, Result<IReadOnlyList<StrategyPeriodDto>>>
{
    private readonly IPlanningCycleService _service;
    public ListStrategyPeriodsQueryHandler(IPlanningCycleService service) => _service = service;
    public Task<Result<IReadOnlyList<StrategyPeriodDto>>> Handle(ListStrategyPeriodsQuery request, CancellationToken cancellationToken) =>
        _service.ListStrategyPeriodsAsync(request.PlanningCycleId, request.Search, request.Status, cancellationToken);
}

public sealed class GetStrategyPeriodByIdQueryHandler : IRequestHandler<GetStrategyPeriodByIdQuery, Result<StrategyPeriodDto>>
{
    private readonly IPlanningCycleService _service;
    public GetStrategyPeriodByIdQueryHandler(IPlanningCycleService service) => _service = service;
    public Task<Result<StrategyPeriodDto>> Handle(GetStrategyPeriodByIdQuery request, CancellationToken cancellationToken) =>
        _service.GetStrategyPeriodAsync(request.StrategyPeriodId, cancellationToken);
}
public sealed class ResolveDefaultStrategyPeriodQueryHandler : IRequestHandler<ResolveDefaultStrategyPeriodQuery, Result<StrategyPeriodDto>>
{
    private readonly IPlanningCycleService _service;
    public ResolveDefaultStrategyPeriodQueryHandler(IPlanningCycleService service) => _service = service;
    public Task<Result<StrategyPeriodDto>> Handle(ResolveDefaultStrategyPeriodQuery request, CancellationToken cancellationToken) =>
        _service.ResolveDefaultForScopeAsync(request.CompanyId, request.BusinessUnitId, request.RegionId, cancellationToken);
}

public sealed class GetStrategyPeriodUsageSummaryQueryHandler : IRequestHandler<GetStrategyPeriodUsageSummaryQuery, Result<StrategyPeriodUsageSummaryDto>>
{
    private readonly IPlanningCycleService _service;
    public GetStrategyPeriodUsageSummaryQueryHandler(IPlanningCycleService service) => _service = service;
    public Task<Result<StrategyPeriodUsageSummaryDto>> Handle(GetStrategyPeriodUsageSummaryQuery request, CancellationToken cancellationToken) =>
        _service.GetStrategyPeriodUsageSummaryAsync(request.StrategyPeriodId, cancellationToken);
}
