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

public sealed class CreateInitiativeCommand : IRequest<Result<InitiativeStrategyLinkViewDto>>
{
    public InitiativeStrategyLinkViewDto Initiative { get; set; } = new();
    public string Actor { get; set; } = "anonymous";
    public string CorrelationId { get; set; } = string.Empty;
}

public sealed class UpdateInitiativeCommand : IRequest<Result<InitiativeStrategyLinkViewDto>>
{
    public string InitiativeId { get; set; } = string.Empty;
    public InitiativeStrategyLinkViewDto Initiative { get; set; } = new();
    public int ExpectedVersion { get; set; }
    public string Actor { get; set; } = "anonymous";
    public string CorrelationId { get; set; } = string.Empty;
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

public sealed class CreateProjectCommand : IRequest<Result<ProjectStrategyLinkViewDto>>
{
    public ProjectStrategyLinkViewDto Project { get; set; } = new();
    public string Actor { get; set; } = "anonymous";
    public string CorrelationId { get; set; } = string.Empty;
}

public sealed class UpdateProjectCommand : IRequest<Result<ProjectStrategyLinkViewDto>>
{
    public string ProjectId { get; set; } = string.Empty;
    public ProjectStrategyLinkViewDto Project { get; set; } = new();
    public int ExpectedVersion { get; set; }
    public string Actor { get; set; } = "anonymous";
    public string CorrelationId { get; set; } = string.Empty;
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

public sealed class CreateStrategyLinkedProjectCommand : IRequest<Result<ProjectStrategyLinkViewDto>>
{
    public CreateStrategyLinkedProjectPayloadDto Project { get; set; } = new();
    public CreateStrategyLinkedContextDto StrategyContext { get; set; } = new();
    public string Actor { get; set; } = "anonymous";
    public string CorrelationId { get; set; } = string.Empty;
}

public sealed class CreatePlanningCycleCommand : IRequest<Result<PlanningCycleDto>>
{
    public PlanningCycleDto PlanningCycle { get; set; } = new();
    public string Actor { get; set; } = "anonymous";
    public string CorrelationId { get; set; } = string.Empty;
}

public sealed class UpdatePlanningCycleCommand : IRequest<Result<PlanningCycleDto>>
{
    public string PlanningCycleId { get; set; } = string.Empty;
    public PlanningCycleDto PlanningCycle { get; set; } = new();
    public string Actor { get; set; } = "anonymous";
    public string CorrelationId { get; set; } = string.Empty;
}

public sealed class ChangePlanningCycleStatusCommand : IRequest<Result<PlanningCycleDto>>
{
    public string PlanningCycleId { get; set; } = string.Empty;
    public string Status { get; set; } = string.Empty;
    public string Actor { get; set; } = "anonymous";
    public string CorrelationId { get; set; } = string.Empty;
}

public sealed class CreateStrategyPeriodCommand : IRequest<Result<StrategyPeriodDto>>
{
    public StrategyPeriodDto StrategyPeriod { get; set; } = new();
    public string Actor { get; set; } = "anonymous";
    public string CorrelationId { get; set; } = string.Empty;
}

public sealed class UpdateStrategyPeriodCommand : IRequest<Result<StrategyPeriodDto>>
{
    public string StrategyPeriodId { get; set; } = string.Empty;
    public StrategyPeriodDto StrategyPeriod { get; set; } = new();
    public string Actor { get; set; } = "anonymous";
    public string CorrelationId { get; set; } = string.Empty;
}

public sealed class ChangeStrategyPeriodStatusCommand : IRequest<Result<StrategyPeriodDto>>
{
    public string StrategyPeriodId { get; set; } = string.Empty;
    public string Status { get; set; } = string.Empty;
    public string Actor { get; set; } = "anonymous";
    public string CorrelationId { get; set; } = string.Empty;
}

public sealed class CreateStrategyLinkedProjectPayloadDto
{
    public string ProjectName { get; set; } = string.Empty;
    public string Description { get; set; } = string.Empty;
    public string OwnerPm { get; set; } = string.Empty;
    public string Sponsor { get; set; } = string.Empty;
    public string Status { get; set; } = "Planned";
    public string Phase { get; set; } = string.Empty;
    public string DeliveryType { get; set; } = string.Empty;
    public string? PriorityCode { get; set; }
    public string? StartDate { get; set; }
    public string? EndDate { get; set; }
    public string? SuccessMetric { get; set; }
    public string? MetricBaseline { get; set; }
    public string? MetricTarget { get; set; }
    public string? EntityScopeCode { get; set; }
    public decimal? BudgetAmount { get; set; }
    public string? BudgetTypeCode { get; set; }
    public string? CurrencyCode { get; set; }
    public string? BudgetBasisCode { get; set; }
    public decimal? CapexAmount { get; set; }
    public decimal? OpexAmount { get; set; }
    public string? BudgetSummary { get; set; }
    public string? RiskRating { get; set; }
    public string? ReadinessStatus { get; set; }
    public string? DeliveryCompanyId { get; set; }
    public string? FundingCompanyId { get; set; }
    public string? ScopeModeCode { get; set; }
    public List<string> ApplicableCompanyIds { get; set; } = new();
    public string? Notes { get; set; }
}

public sealed class CreateStrategyLinkedContextDto
{
    public string ParentInitiativeId { get; set; } = string.Empty;
    public string? ParentObjectiveId { get; set; }
    public string? ParentGoalId { get; set; }
    public string? ScopeModeCode { get; set; }
    public string? PrimaryStrategyCompanyId { get; set; }
    public List<string> ApplicableCompanyIds { get; set; } = new();
    public string? StrategyTraceabilityNote { get; set; }
    public decimal ContributionWeight { get; set; }
    public string? SourceTemplateId { get; set; }
    public int? SourceTemplateVersion { get; set; }
    public bool CreateProjectTemplate { get; set; }
}
