using Diten.Application.Commands.EnterpriseStrategyCommands;
using Diten.Application.Common.Models;
using Diten.Application.Dtos.EnterpriseStrategy;
using Diten.Application.EnterpriseStrategy.Services;
using MediatR;

namespace Diten.Application.Handlers.EnterpriseStrategyHandlers.CommandHandlers;

public sealed class CreateGoalCommandHandler : IRequestHandler<CreateGoalCommand, Result<GoalDto>>
{
    private readonly IGoalService _service;

    public CreateGoalCommandHandler(IGoalService service)
    {
        _service = service;
    }

    public Task<Result<GoalDto>> Handle(CreateGoalCommand request, CancellationToken cancellationToken) =>
        _service.CreateAsync(request.Goal, request.Actor, request.CorrelationId, cancellationToken);
}

public sealed class UpdateGoalCommandHandler : IRequestHandler<UpdateGoalCommand, Result<GoalDto>>
{
    private readonly IGoalService _service;

    public UpdateGoalCommandHandler(IGoalService service)
    {
        _service = service;
    }

    public Task<Result<GoalDto>> Handle(UpdateGoalCommand request, CancellationToken cancellationToken) =>
        _service.UpdateAsync(request.GoalId, request.Goal, request.ExpectedVersion, request.Actor, request.CorrelationId, cancellationToken);
}

public sealed class ChangeGoalStatusCommandHandler : IRequestHandler<ChangeGoalStatusCommand, Result<GoalDto>>
{
    private readonly IGoalService _service;

    public ChangeGoalStatusCommandHandler(IGoalService service)
    {
        _service = service;
    }

    public Task<Result<GoalDto>> Handle(ChangeGoalStatusCommand request, CancellationToken cancellationToken) =>
        _service.ChangeStatusAsync(request.GoalId, request.Status, request.ExpectedVersion, request.Actor, request.CorrelationId, cancellationToken);
}

public sealed class ArchiveGoalCommandHandler : IRequestHandler<ArchiveGoalCommand, Result<GoalDto>>
{
    private readonly IGoalService _service;
    public ArchiveGoalCommandHandler(IGoalService service) => _service = service;
    public Task<Result<GoalDto>> Handle(ArchiveGoalCommand request, CancellationToken cancellationToken) =>
        _service.ArchiveAsync(request.GoalId, request.ExpectedVersion, request.ArchiveGuardEnabled, request.Actor, request.CorrelationId, cancellationToken);
}

public sealed class RestoreGoalCommandHandler : IRequestHandler<RestoreGoalCommand, Result<GoalDto>>
{
    private readonly IGoalService _service;
    public RestoreGoalCommandHandler(IGoalService service) => _service = service;
    public Task<Result<GoalDto>> Handle(RestoreGoalCommand request, CancellationToken cancellationToken) =>
        _service.RestoreAsync(request.GoalId, request.ExpectedVersion, request.Actor, request.CorrelationId, cancellationToken);
}

public sealed class CreateObjectiveCommandHandler : IRequestHandler<CreateObjectiveCommand, Result<ObjectiveDto>>
{
    private readonly IObjectiveService _service;
    public CreateObjectiveCommandHandler(IObjectiveService service) => _service = service;
    public Task<Result<ObjectiveDto>> Handle(CreateObjectiveCommand request, CancellationToken cancellationToken) =>
        _service.CreateAsync(request.Objective, request.Actor, request.CorrelationId, cancellationToken);
}

public sealed class UpdateObjectiveCommandHandler : IRequestHandler<UpdateObjectiveCommand, Result<ObjectiveDto>>
{
    private readonly IObjectiveService _service;
    public UpdateObjectiveCommandHandler(IObjectiveService service) => _service = service;
    public Task<Result<ObjectiveDto>> Handle(UpdateObjectiveCommand request, CancellationToken cancellationToken) =>
        _service.UpdateAsync(request.ObjectiveId, request.Objective, request.ExpectedVersion, request.Actor, request.CorrelationId, cancellationToken);
}

public sealed class ChangeObjectiveStatusCommandHandler : IRequestHandler<ChangeObjectiveStatusCommand, Result<ObjectiveDto>>
{
    private readonly IObjectiveService _service;
    public ChangeObjectiveStatusCommandHandler(IObjectiveService service) => _service = service;
    public Task<Result<ObjectiveDto>> Handle(ChangeObjectiveStatusCommand request, CancellationToken cancellationToken) =>
        _service.ChangeStatusAsync(request.ObjectiveId, request.Status, request.ExpectedVersion, request.Actor, request.CorrelationId, cancellationToken);
}

public sealed class ArchiveObjectiveCommandHandler : IRequestHandler<ArchiveObjectiveCommand, Result<ObjectiveDto>>
{
    private readonly IObjectiveService _service;
    public ArchiveObjectiveCommandHandler(IObjectiveService service) => _service = service;
    public Task<Result<ObjectiveDto>> Handle(ArchiveObjectiveCommand request, CancellationToken cancellationToken) =>
        _service.ArchiveAsync(request.ObjectiveId, request.ExpectedVersion, request.Actor, request.CorrelationId, cancellationToken);
}

public sealed class RestoreObjectiveCommandHandler : IRequestHandler<RestoreObjectiveCommand, Result<ObjectiveDto>>
{
    private readonly IObjectiveService _service;
    public RestoreObjectiveCommandHandler(IObjectiveService service) => _service = service;
    public Task<Result<ObjectiveDto>> Handle(RestoreObjectiveCommand request, CancellationToken cancellationToken) =>
        _service.RestoreAsync(request.ObjectiveId, request.ExpectedVersion, request.Actor, request.CorrelationId, cancellationToken);
}

public sealed class CreateConnectionCommandHandler : IRequestHandler<CreateConnectionCommand, Result<StrategyConnectionDto>>
{
    private readonly IConnectionService _service;
    public CreateConnectionCommandHandler(IConnectionService service) => _service = service;
    public Task<Result<StrategyConnectionDto>> Handle(CreateConnectionCommand request, CancellationToken cancellationToken) =>
        _service.CreateAsync(request.Connection, request.Actor, request.CorrelationId, cancellationToken);
}

public sealed class UpdateConnectionCommandHandler : IRequestHandler<UpdateConnectionCommand, Result<StrategyConnectionDto>>
{
    private readonly IConnectionService _service;
    public UpdateConnectionCommandHandler(IConnectionService service) => _service = service;
    public Task<Result<StrategyConnectionDto>> Handle(UpdateConnectionCommand request, CancellationToken cancellationToken) =>
        _service.UpdateAsync(request.ConnectionId, request.Connection, request.ExpectedVersion, request.Actor, request.CorrelationId, cancellationToken);
}

public sealed class ChangeConnectionStatusCommandHandler : IRequestHandler<ChangeConnectionStatusCommand, Result<StrategyConnectionDto>>
{
    private readonly IConnectionService _service;
    public ChangeConnectionStatusCommandHandler(IConnectionService service) => _service = service;
    public Task<Result<StrategyConnectionDto>> Handle(ChangeConnectionStatusCommand request, CancellationToken cancellationToken) =>
        _service.ChangeStatusAsync(request.ConnectionId, request.Status, request.ExpectedVersion, request.Actor, request.CorrelationId, cancellationToken);
}

public sealed class DeleteConnectionCommandHandler : IRequestHandler<DeleteConnectionCommand, Result<bool>>
{
    private readonly IConnectionService _service;
    public DeleteConnectionCommandHandler(IConnectionService service) => _service = service;
    public Task<Result<bool>> Handle(DeleteConnectionCommand request, CancellationToken cancellationToken) =>
        _service.DeleteAsync(request.ConnectionId, cancellationToken);
}

public sealed class CreateInitiativeCommandHandler : IRequestHandler<CreateInitiativeCommand, Result<InitiativeStrategyLinkViewDto>>
{
    private readonly IInitiativeOrchestrationService _service;
    public CreateInitiativeCommandHandler(IInitiativeOrchestrationService service) => _service = service;
    public Task<Result<InitiativeStrategyLinkViewDto>> Handle(CreateInitiativeCommand request, CancellationToken cancellationToken) =>
        _service.CreateAsync(request.Initiative, request.Actor, request.CorrelationId, cancellationToken);
}

public sealed class UpdateInitiativeCommandHandler : IRequestHandler<UpdateInitiativeCommand, Result<InitiativeStrategyLinkViewDto>>
{
    private readonly IInitiativeOrchestrationService _service;
    public UpdateInitiativeCommandHandler(IInitiativeOrchestrationService service) => _service = service;
    public Task<Result<InitiativeStrategyLinkViewDto>> Handle(UpdateInitiativeCommand request, CancellationToken cancellationToken) =>
        _service.UpdateAsync(request.InitiativeId, request.Initiative, request.ExpectedVersion, request.Actor, request.CorrelationId, cancellationToken);
}

public sealed class UpsertInitiativeStrategyLinkCommandHandler : IRequestHandler<UpsertInitiativeStrategyLinkCommand, Result<InitiativeStrategyLinkViewDto>>
{
    private readonly IInitiativeOrchestrationService _service;
    public UpsertInitiativeStrategyLinkCommandHandler(IInitiativeOrchestrationService service) => _service = service;
    public Task<Result<InitiativeStrategyLinkViewDto>> Handle(UpsertInitiativeStrategyLinkCommand request, CancellationToken cancellationToken) =>
        _service.UpsertStrategyLinkAsync(request.InitiativeId, request.Link, request.ExpectedVersion, request.Actor, request.CorrelationId, cancellationToken);
}

public sealed class ChangeInitiativeStrategyLinkStatusCommandHandler : IRequestHandler<ChangeInitiativeStrategyLinkStatusCommand, Result<InitiativeStrategyLinkViewDto>>
{
    private readonly IInitiativeOrchestrationService _service;
    public ChangeInitiativeStrategyLinkStatusCommandHandler(IInitiativeOrchestrationService service) => _service = service;
    public Task<Result<InitiativeStrategyLinkViewDto>> Handle(ChangeInitiativeStrategyLinkStatusCommand request, CancellationToken cancellationToken) =>
        _service.ChangeStrategyLinkStatusAsync(request.InitiativeId, request.Status, request.ExpectedVersion, request.Actor, request.CorrelationId, cancellationToken);
}

public sealed class DeleteInitiativeStrategyLinkCommandHandler : IRequestHandler<DeleteInitiativeStrategyLinkCommand, Result<bool>>
{
    private readonly IInitiativeOrchestrationService _service;
    public DeleteInitiativeStrategyLinkCommandHandler(IInitiativeOrchestrationService service) => _service = service;
    public Task<Result<bool>> Handle(DeleteInitiativeStrategyLinkCommand request, CancellationToken cancellationToken) =>
        _service.DeleteStrategyLinkAsync(request.InitiativeId, request.Actor, request.CorrelationId, cancellationToken);
}

public sealed class SyncInitiativesCommandHandler : IRequestHandler<SyncInitiativesCommand, Result<SyncResultDto>>
{
    private readonly IInitiativeOrchestrationService _service;
    public SyncInitiativesCommandHandler(IInitiativeOrchestrationService service) => _service = service;
    public Task<Result<SyncResultDto>> Handle(SyncInitiativesCommand request, CancellationToken cancellationToken) =>
        _service.SyncAsync(request.CorrelationId, request.Actor, cancellationToken);
}

public sealed class CreateProjectCommandHandler : IRequestHandler<CreateProjectCommand, Result<ProjectStrategyLinkViewDto>>
{
    private readonly IProjectOrchestrationService _service;
    public CreateProjectCommandHandler(IProjectOrchestrationService service) => _service = service;
    public Task<Result<ProjectStrategyLinkViewDto>> Handle(CreateProjectCommand request, CancellationToken cancellationToken) =>
        _service.CreateAsync(request.Project, request.Actor, request.CorrelationId, cancellationToken);
}

public sealed class UpdateProjectCommandHandler : IRequestHandler<UpdateProjectCommand, Result<ProjectStrategyLinkViewDto>>
{
    private readonly IProjectOrchestrationService _service;
    public UpdateProjectCommandHandler(IProjectOrchestrationService service) => _service = service;
    public Task<Result<ProjectStrategyLinkViewDto>> Handle(UpdateProjectCommand request, CancellationToken cancellationToken) =>
        _service.UpdateAsync(request.ProjectId, request.Project, request.ExpectedVersion, request.Actor, request.CorrelationId, cancellationToken);
}

public sealed class UpsertProjectStrategyLinkCommandHandler : IRequestHandler<UpsertProjectStrategyLinkCommand, Result<ProjectStrategyLinkViewDto>>
{
    private readonly IProjectOrchestrationService _service;
    public UpsertProjectStrategyLinkCommandHandler(IProjectOrchestrationService service) => _service = service;
    public Task<Result<ProjectStrategyLinkViewDto>> Handle(UpsertProjectStrategyLinkCommand request, CancellationToken cancellationToken) =>
        _service.UpsertStrategyLinkAsync(request.ProjectId, request.Link, request.ExpectedVersion, request.Actor, request.CorrelationId, cancellationToken);
}

public sealed class ChangeProjectStrategyLinkStatusCommandHandler : IRequestHandler<ChangeProjectStrategyLinkStatusCommand, Result<ProjectStrategyLinkViewDto>>
{
    private readonly IProjectOrchestrationService _service;
    public ChangeProjectStrategyLinkStatusCommandHandler(IProjectOrchestrationService service) => _service = service;
    public Task<Result<ProjectStrategyLinkViewDto>> Handle(ChangeProjectStrategyLinkStatusCommand request, CancellationToken cancellationToken) =>
        _service.ChangeStrategyLinkStatusAsync(request.ProjectId, request.Status, request.ExpectedVersion, request.Actor, request.CorrelationId, cancellationToken);
}

public sealed class DeleteProjectStrategyLinkCommandHandler : IRequestHandler<DeleteProjectStrategyLinkCommand, Result<bool>>
{
    private readonly IProjectOrchestrationService _service;
    public DeleteProjectStrategyLinkCommandHandler(IProjectOrchestrationService service) => _service = service;
    public Task<Result<bool>> Handle(DeleteProjectStrategyLinkCommand request, CancellationToken cancellationToken) =>
        _service.DeleteStrategyLinkAsync(request.ProjectId, request.Actor, request.CorrelationId, cancellationToken);
}

public sealed class SyncProjectsCommandHandler : IRequestHandler<SyncProjectsCommand, Result<SyncResultDto>>
{
    private readonly IProjectOrchestrationService _service;
    public SyncProjectsCommandHandler(IProjectOrchestrationService service) => _service = service;
    public Task<Result<SyncResultDto>> Handle(SyncProjectsCommand request, CancellationToken cancellationToken) =>
        _service.SyncAsync(request.CorrelationId, request.Actor, cancellationToken);
}

public sealed class CreateStrategyLinkedProjectCommandHandler : IRequestHandler<CreateStrategyLinkedProjectCommand, Result<ProjectStrategyLinkViewDto>>
{
    private readonly IProjectOrchestrationService _service;
    public CreateStrategyLinkedProjectCommandHandler(IProjectOrchestrationService service) => _service = service;
    public Task<Result<ProjectStrategyLinkViewDto>> Handle(CreateStrategyLinkedProjectCommand request, CancellationToken cancellationToken) =>
        _service.CreateStrategyLinkedAsync(request.Project, request.StrategyContext, request.Actor, request.CorrelationId, cancellationToken);
}

public sealed class CreatePlanningCycleCommandHandler : IRequestHandler<CreatePlanningCycleCommand, Result<PlanningCycleDto>>
{
    private readonly IPlanningCycleService _service;
    public CreatePlanningCycleCommandHandler(IPlanningCycleService service) => _service = service;
    public Task<Result<PlanningCycleDto>> Handle(CreatePlanningCycleCommand request, CancellationToken cancellationToken) =>
        _service.CreatePlanningCycleAsync(request.PlanningCycle, request.Actor, cancellationToken);
}

public sealed class UpdatePlanningCycleCommandHandler : IRequestHandler<UpdatePlanningCycleCommand, Result<PlanningCycleDto>>
{
    private readonly IPlanningCycleService _service;
    public UpdatePlanningCycleCommandHandler(IPlanningCycleService service) => _service = service;
    public Task<Result<PlanningCycleDto>> Handle(UpdatePlanningCycleCommand request, CancellationToken cancellationToken) =>
        _service.UpdatePlanningCycleAsync(request.PlanningCycleId, request.PlanningCycle, request.Actor, cancellationToken);
}

public sealed class ChangePlanningCycleStatusCommandHandler : IRequestHandler<ChangePlanningCycleStatusCommand, Result<PlanningCycleDto>>
{
    private readonly IPlanningCycleService _service;
    public ChangePlanningCycleStatusCommandHandler(IPlanningCycleService service) => _service = service;
    public Task<Result<PlanningCycleDto>> Handle(ChangePlanningCycleStatusCommand request, CancellationToken cancellationToken) =>
        _service.ChangePlanningCycleStatusAsync(request.PlanningCycleId, request.Status, request.Actor, cancellationToken);
}

public sealed class CreateStrategyPeriodCommandHandler : IRequestHandler<CreateStrategyPeriodCommand, Result<StrategyPeriodDto>>
{
    private readonly IPlanningCycleService _service;
    public CreateStrategyPeriodCommandHandler(IPlanningCycleService service) => _service = service;
    public Task<Result<StrategyPeriodDto>> Handle(CreateStrategyPeriodCommand request, CancellationToken cancellationToken) =>
        _service.CreateStrategyPeriodAsync(request.StrategyPeriod, request.Actor, cancellationToken);
}

public sealed class UpdateStrategyPeriodCommandHandler : IRequestHandler<UpdateStrategyPeriodCommand, Result<StrategyPeriodDto>>
{
    private readonly IPlanningCycleService _service;
    public UpdateStrategyPeriodCommandHandler(IPlanningCycleService service) => _service = service;
    public Task<Result<StrategyPeriodDto>> Handle(UpdateStrategyPeriodCommand request, CancellationToken cancellationToken) =>
        _service.UpdateStrategyPeriodAsync(request.StrategyPeriodId, request.StrategyPeriod, request.Actor, cancellationToken);
}

public sealed class ChangeStrategyPeriodStatusCommandHandler : IRequestHandler<ChangeStrategyPeriodStatusCommand, Result<StrategyPeriodDto>>
{
    private readonly IPlanningCycleService _service;
    public ChangeStrategyPeriodStatusCommandHandler(IPlanningCycleService service) => _service = service;
    public Task<Result<StrategyPeriodDto>> Handle(ChangeStrategyPeriodStatusCommand request, CancellationToken cancellationToken) =>
        _service.ChangeStrategyPeriodStatusAsync(request.StrategyPeriodId, request.Status, request.Actor, cancellationToken);
}
