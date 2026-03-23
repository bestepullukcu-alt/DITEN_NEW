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
[Route("api/v{version:apiVersion}/enterprise-strategy/initiatives")]
public sealed class EnterpriseStrategyInitiativesController : EnterpriseStrategyApiControllerBase
{
    private readonly IMediator _mediator;
    private readonly ICorrelationContextAccessor _correlation;

    public EnterpriseStrategyInitiativesController(IMediator mediator, ICorrelationContextAccessor correlation)
    {
        _mediator = mediator;
        _correlation = correlation;
    }

    [HttpGet]
    [EnterpriseStrategyPermission(EnterpriseStrategyPermissions.InitiativeView)]
    public async Task<ActionResult<ApiResponseEnvelope<PagedResponseDto<InitiativeStrategyLinkViewDto>>>> List([FromQuery] PagedRequestDto request, CancellationToken ct)
        => HandleResult(await _mediator.Send(new ListInitiativesQuery { Request = request }, ct), _correlation.CorrelationId);

    [HttpGet("{initiativeId}")]
    [EnterpriseStrategyPermission(EnterpriseStrategyPermissions.InitiativeView)]
    public async Task<ActionResult<ApiResponseEnvelope<InitiativeDetailDto>>> Get(string initiativeId, CancellationToken ct)
        => HandleResult(await _mediator.Send(new GetInitiativeByIdQuery { InitiativeId = initiativeId }, ct), _correlation.CorrelationId);

    [HttpPut("{initiativeId}/strategy-link")]
    [EnterpriseStrategyPermission(EnterpriseStrategyPermissions.InitiativeLink)]
    public async Task<ActionResult<ApiResponseEnvelope<InitiativeStrategyLinkViewDto>>> UpsertLink(string initiativeId, [FromBody] InitiativeStrategyLinkViewDto body, [FromHeader(Name = "If-Match")] int expectedVersion, CancellationToken ct)
        => HandleResult(await _mediator.Send(new UpsertInitiativeStrategyLinkCommand
        {
            InitiativeId = initiativeId,
            Link = body,
            ExpectedVersion = expectedVersion,
            Actor = User?.Identity?.Name ?? "anonymous",
            CorrelationId = _correlation.CorrelationId
        }, ct), _correlation.CorrelationId);

    [HttpPatch("{initiativeId}/strategy-link/status")]
    [EnterpriseStrategyPermission(EnterpriseStrategyPermissions.InitiativeLink)]
    public async Task<ActionResult<ApiResponseEnvelope<InitiativeStrategyLinkViewDto>>> ChangeLinkStatus(string initiativeId, [FromBody] StatusChangeRequestDto body, CancellationToken ct)
        => HandleResult(await _mediator.Send(new ChangeInitiativeStrategyLinkStatusCommand
        {
            InitiativeId = initiativeId,
            Status = body.Status,
            ExpectedVersion = body.ExpectedVersion,
            Actor = User?.Identity?.Name ?? "anonymous",
            CorrelationId = _correlation.CorrelationId
        }, ct), _correlation.CorrelationId);

    [HttpDelete("{initiativeId}/strategy-link")]
    [EnterpriseStrategyPermission(EnterpriseStrategyPermissions.InitiativeUnlink)]
    public async Task<ActionResult<ApiResponseEnvelope<bool>>> DeleteLink(string initiativeId, CancellationToken ct)
        => HandleResult(await _mediator.Send(new DeleteInitiativeStrategyLinkCommand
        {
            InitiativeId = initiativeId,
            Actor = User?.Identity?.Name ?? "anonymous",
            CorrelationId = _correlation.CorrelationId
        }, ct), _correlation.CorrelationId);

    [HttpPost("sync")]
    [EnterpriseStrategyPermission(EnterpriseStrategyPermissions.InitiativeSync)]
    public async Task<ActionResult<ApiResponseEnvelope<SyncResultDto>>> Sync(CancellationToken ct)
        => HandleResult(await _mediator.Send(new SyncInitiativesCommand
        {
            CorrelationId = _correlation.CorrelationId,
            Actor = User?.Identity?.Name ?? "anonymous"
        }, ct), _correlation.CorrelationId);

    [HttpGet("{initiativeId}/projects")]
    [EnterpriseStrategyPermission(EnterpriseStrategyPermissions.ProjectView)]
    public async Task<ActionResult<ApiResponseEnvelope<IReadOnlyList<ProjectStrategyLinkViewDto>>>> Projects(string initiativeId, CancellationToken ct)
        => HandleResult(await _mediator.Send(new GetInitiativeProjectsQuery { InitiativeId = initiativeId }, ct), _correlation.CorrelationId);

    [HttpGet("{initiativeId}/traceability")]
    [EnterpriseStrategyPermission(EnterpriseStrategyPermissions.InitiativeView)]
    public async Task<ActionResult<ApiResponseEnvelope<string>>> Traceability(string initiativeId, CancellationToken ct)
        => HandleResult(await _mediator.Send(new GetInitiativeTraceabilityQuery { InitiativeId = initiativeId }, ct), _correlation.CorrelationId);
}
