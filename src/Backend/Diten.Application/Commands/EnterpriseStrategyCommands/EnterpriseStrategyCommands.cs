using Diten.Application.Common.Models;
using Diten.Application.Dtos.EnterpriseStrategy;
using MediatR;

namespace Diten.Application.Commands.EnterpriseStrategyCommands;

public sealed class CreateGoalCommand : IRequest<Result<GoalDto>>
{
    public GoalDto Goal { get; set; } = new();
    public string Actor { get; set; } = "anonymous";
    public string CorrelationId { get; set; } = string.Empty;
}

public sealed class UpdateGoalCommand : IRequest<Result<GoalDto>>
{
    public string GoalId { get; set; } = string.Empty;
    public GoalDto Goal { get; set; } = new();
    public int ExpectedVersion { get; set; }
    public string Actor { get; set; } = "anonymous";
    public string CorrelationId { get; set; } = string.Empty;
}

public sealed class ChangeGoalStatusCommand : IRequest<Result<GoalDto>>
{
    public string GoalId { get; set; } = string.Empty;
    public string Status { get; set; } = string.Empty;
    public int ExpectedVersion { get; set; }
    public string Actor { get; set; } = "anonymous";
    public string CorrelationId { get; set; } = string.Empty;
}

public sealed class ArchiveGoalCommand : IRequest<Result<GoalDto>>
{
    public string GoalId { get; set; } = string.Empty;
    public int ExpectedVersion { get; set; }
    public bool ArchiveGuardEnabled { get; set; } = true;
    public string Actor { get; set; } = "anonymous";
    public string CorrelationId { get; set; } = string.Empty;
}

public sealed class RestoreGoalCommand : IRequest<Result<GoalDto>>
{
    public string GoalId { get; set; } = string.Empty;
    public int ExpectedVersion { get; set; }
    public string Actor { get; set; } = "anonymous";
    public string CorrelationId { get; set; } = string.Empty;
}

public sealed class CreateObjectiveCommand : IRequest<Result<ObjectiveDto>>
{
    public ObjectiveDto Objective { get; set; } = new();
    public string Actor { get; set; } = "anonymous";
    public string CorrelationId { get; set; } = string.Empty;
}

public sealed class UpdateObjectiveCommand : IRequest<Result<ObjectiveDto>>
{
    public string ObjectiveId { get; set; } = string.Empty;
    public ObjectiveDto Objective { get; set; } = new();
    public int ExpectedVersion { get; set; }
    public string Actor { get; set; } = "anonymous";
    public string CorrelationId { get; set; } = string.Empty;
}

public sealed class ChangeObjectiveStatusCommand : IRequest<Result<ObjectiveDto>>
{
    public string ObjectiveId { get; set; } = string.Empty;
    public string Status { get; set; } = string.Empty;
    public int ExpectedVersion { get; set; }
    public string Actor { get; set; } = "anonymous";
    public string CorrelationId { get; set; } = string.Empty;
}

public sealed class ArchiveObjectiveCommand : IRequest<Result<ObjectiveDto>>
{
    public string ObjectiveId { get; set; } = string.Empty;
    public int ExpectedVersion { get; set; }
    public string Actor { get; set; } = "anonymous";
    public string CorrelationId { get; set; } = string.Empty;
}

public sealed class RestoreObjectiveCommand : IRequest<Result<ObjectiveDto>>
{
    public string ObjectiveId { get; set; } = string.Empty;
    public int ExpectedVersion { get; set; }
    public string Actor { get; set; } = "anonymous";
    public string CorrelationId { get; set; } = string.Empty;
}

public sealed class CreateConnectionCommand : IRequest<Result<StrategyConnectionDto>>
{
    public StrategyConnectionDto Connection { get; set; } = new();
    public string Actor { get; set; } = "anonymous";
    public string CorrelationId { get; set; } = string.Empty;
}

public sealed class UpdateConnectionCommand : IRequest<Result<StrategyConnectionDto>>
{
    public string ConnectionId { get; set; } = string.Empty;
    public StrategyConnectionDto Connection { get; set; } = new();
    public int ExpectedVersion { get; set; }
    public string Actor { get; set; } = "anonymous";
    public string CorrelationId { get; set; } = string.Empty;
}

public sealed class ChangeConnectionStatusCommand : IRequest<Result<StrategyConnectionDto>>
{
    public string ConnectionId { get; set; } = string.Empty;
    public string Status { get; set; } = string.Empty;
    public int ExpectedVersion { get; set; }
    public string Actor { get; set; } = "anonymous";
    public string CorrelationId { get; set; } = string.Empty;
}

public sealed class DeleteConnectionCommand : IRequest<Result<bool>>
{
    public string ConnectionId { get; set; } = string.Empty;
}

public sealed class UpsertInitiativeStrategyLinkCommand : IRequest<Result<InitiativeStrategyLinkViewDto>>
{
    public string InitiativeId { get; set; } = string.Empty;
    public InitiativeStrategyLinkViewDto Link { get; set; } = new();
    public int ExpectedVersion { get; set; }
    public string Actor { get; set; } = "anonymous";
    public string CorrelationId { get; set; } = string.Empty;
}

public sealed class ChangeInitiativeStrategyLinkStatusCommand : IRequest<Result<InitiativeStrategyLinkViewDto>>
{
    public string InitiativeId { get; set; } = string.Empty;
    public string Status { get; set; } = string.Empty;
    public int ExpectedVersion { get; set; }
    public string Actor { get; set; } = "anonymous";
    public string CorrelationId { get; set; } = string.Empty;
}

public sealed class DeleteInitiativeStrategyLinkCommand : IRequest<Result<bool>>
{
    public string InitiativeId { get; set; } = string.Empty;
    public string Actor { get; set; } = "anonymous";
    public string CorrelationId { get; set; } = string.Empty;
}

public sealed class SyncInitiativesCommand : IRequest<Result<SyncResultDto>>
{
    public string CorrelationId { get; set; } = string.Empty;
    public string Actor { get; set; } = "anonymous";
}

public sealed class UpsertProjectStrategyLinkCommand : IRequest<Result<ProjectStrategyLinkViewDto>>
{
    public string ProjectId { get; set; } = string.Empty;
    public ProjectStrategyLinkViewDto Link { get; set; } = new();
    public int ExpectedVersion { get; set; }
    public string Actor { get; set; } = "anonymous";
    public string CorrelationId { get; set; } = string.Empty;
}

public sealed class ChangeProjectStrategyLinkStatusCommand : IRequest<Result<ProjectStrategyLinkViewDto>>
{
    public string ProjectId { get; set; } = string.Empty;
    public string Status { get; set; } = string.Empty;
    public int ExpectedVersion { get; set; }
    public string Actor { get; set; } = "anonymous";
    public string CorrelationId { get; set; } = string.Empty;
}

public sealed class DeleteProjectStrategyLinkCommand : IRequest<Result<bool>>
{
    public string ProjectId { get; set; } = string.Empty;
    public string Actor { get; set; } = "anonymous";
    public string CorrelationId { get; set; } = string.Empty;
}

public sealed class SyncProjectsCommand : IRequest<Result<SyncResultDto>>
{
    public string CorrelationId { get; set; } = string.Empty;
    public string Actor { get; set; } = "anonymous";
}
