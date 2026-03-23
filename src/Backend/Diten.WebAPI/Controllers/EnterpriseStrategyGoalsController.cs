using Asp.Versioning;
using Diten.Application.Commands.EnterpriseStrategyCommands;
using Diten.Application.Common.Models;
using Diten.Application.Dtos.EnterpriseStrategy;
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
    public async Task<ActionResult<ApiResponseEnvelope<GoalDto>>> Create([FromBody] GoalDto body, CancellationToken ct)
        => HandleResult(await _mediator.Send(new CreateGoalCommand
        {
            Goal = body,
            Actor = User?.Identity?.Name ?? "anonymous",
            CorrelationId = _correlation.CorrelationId
        }, ct), _correlation.CorrelationId);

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
}
