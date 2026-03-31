using Asp.Versioning;
using Diten.Application.Commands.EnterpriseStrategyCommands;
using Diten.Application.Common.Models;
using Diten.Application.Dtos.EnterpriseStrategy;
using Diten.Application.EnterpriseStrategy.Shared;
using Diten.Application.Queries.EnterpriseStrategyQueries;
using MediatR;
using Microsoft.AspNetCore.Mvc;

namespace Diten.WebUI.Controllers.Api;

[ApiController]
[ApiVersion("1.0")]
[Route("api/v{version:apiVersion}/delivery-execution/projects")]
// Legacy compatibility aliases during the ES&BP -> Delivery transition.
[Route("api/v{version:apiVersion}/delivery-execution-management/projects")]
[Route("api/v{version:apiVersion}/enterprise-strategy/projects")]
public sealed class DeliveryExecutionManagementProjectsController : EnterpriseStrategyApiControllerBase
{
    private readonly IMediator _mediator;
    private readonly ICorrelationContextAccessor _correlation;

    public DeliveryExecutionManagementProjectsController(IMediator mediator, ICorrelationContextAccessor correlation)
    {
        _mediator = mediator;
        _correlation = correlation;
    }

    [HttpGet]
    public async Task<ActionResult<ApiResponseEnvelope<PagedResponseDto<ProjectStrategyLinkViewDto>>>> List([FromQuery] PagedRequestDto request, CancellationToken ct)
        => HandleResult(await _mediator.Send(new ListProjectsQuery { Request = request }, ct), _correlation.CorrelationId);

    [HttpGet("{projectId}")]
    public async Task<ActionResult<ApiResponseEnvelope<ProjectDetailDto>>> Get(string projectId, CancellationToken ct)
        => HandleResult(await _mediator.Send(new GetProjectByIdQuery { ProjectId = projectId }, ct), _correlation.CorrelationId);

    [HttpGet("templates/compatible")]
    public async Task<ActionResult<ApiResponseEnvelope<IReadOnlyList<ProjectCreationTemplateDto>>>> CompatibleTemplates([FromQuery] string parentType, [FromQuery] string entityScope, CancellationToken ct)
        => HandleResult(await _mediator.Send(new GetCompatibleProjectTemplatesQuery { ParentType = parentType, EntityScope = entityScope }, ct), _correlation.CorrelationId);

    [HttpGet("{projectId}/audit-trail")]
    public async Task<ActionResult<ApiResponseEnvelope<IReadOnlyList<EnterpriseStrategyAuditEventDto>>>> AuditTrail(string projectId, CancellationToken ct)
        => HandleResult(await _mediator.Send(new GetProjectAuditTrailQuery { ProjectId = projectId }, ct), _correlation.CorrelationId);

    [HttpPost]
    public async Task<ActionResult<ApiResponseEnvelope<ProjectStrategyLinkViewDto>>> Create([FromBody] ProjectStrategyLinkViewDto body, CancellationToken ct)
        => HandleResult(await _mediator.Send(new CreateProjectCommand { Project = body, Actor = User?.Identity?.Name ?? "anonymous", CorrelationId = _correlation.CorrelationId }, ct), _correlation.CorrelationId);

    [HttpPut("{projectId}")]
    public async Task<ActionResult<ApiResponseEnvelope<ProjectStrategyLinkViewDto>>> Update(string projectId, [FromBody] ProjectStrategyLinkViewDto body, [FromHeader(Name = "If-Match")] int expectedVersion, CancellationToken ct)
        => HandleResult(await _mediator.Send(new UpdateProjectCommand { ProjectId = projectId, Project = body, ExpectedVersion = expectedVersion, Actor = User?.Identity?.Name ?? "anonymous", CorrelationId = _correlation.CorrelationId }, ct), _correlation.CorrelationId);

    [HttpPut("{projectId}/strategy-link")]
    public async Task<ActionResult<ApiResponseEnvelope<ProjectStrategyLinkViewDto>>> Upsert(string projectId, [FromBody] ProjectStrategyLinkViewDto body, [FromHeader(Name = "If-Match")] int expectedVersion, CancellationToken ct)
        => HandleResult(await _mediator.Send(new UpsertProjectStrategyLinkCommand { ProjectId = projectId, Link = body, ExpectedVersion = expectedVersion, Actor = User?.Identity?.Name ?? "anonymous", CorrelationId = _correlation.CorrelationId }, ct), _correlation.CorrelationId);

    [HttpPatch("{projectId}/strategy-link/status")]
    public async Task<ActionResult<ApiResponseEnvelope<ProjectStrategyLinkViewDto>>> Status(string projectId, [FromBody] StatusChangeRequestDto body, CancellationToken ct)
        => HandleResult(await _mediator.Send(new ChangeProjectStrategyLinkStatusCommand { ProjectId = projectId, Status = body.Status, ExpectedVersion = body.ExpectedVersion, Actor = User?.Identity?.Name ?? "anonymous", CorrelationId = _correlation.CorrelationId }, ct), _correlation.CorrelationId);

    [HttpDelete("{projectId}/strategy-link")]
    public async Task<ActionResult<ApiResponseEnvelope<bool>>> Delete(string projectId, CancellationToken ct)
        => HandleResult(await _mediator.Send(new DeleteProjectStrategyLinkCommand { ProjectId = projectId, Actor = User?.Identity?.Name ?? "anonymous", CorrelationId = _correlation.CorrelationId }, ct), _correlation.CorrelationId);

    [HttpPost("sync")]
    public async Task<ActionResult<ApiResponseEnvelope<SyncResultDto>>> Sync(CancellationToken ct)
        => HandleResult(await _mediator.Send(new SyncProjectsCommand { CorrelationId = _correlation.CorrelationId, Actor = User?.Identity?.Name ?? "anonymous" }, ct), _correlation.CorrelationId);

    [HttpGet("{projectId}/traceability")]
    public async Task<ActionResult<ApiResponseEnvelope<string>>> Traceability(string projectId, CancellationToken ct)
        => HandleResult(await _mediator.Send(new GetProjectTraceabilityQuery { ProjectId = projectId }, ct), _correlation.CorrelationId);

    [HttpGet("{projectId}/upstream-lineage")]
    public async Task<ActionResult<ApiResponseEnvelope<string>>> Upstream(string projectId, CancellationToken ct)
        => HandleResult(await _mediator.Send(new GetProjectUpstreamLineageQuery { ProjectId = projectId }, ct), _correlation.CorrelationId);

    [HttpPost("strategy-linked")]
    public async Task<ActionResult<ApiResponseEnvelope<ProjectStrategyLinkViewDto>>> CreateStrategyLinked([FromBody] CreateStrategyLinkedProjectCommand command, CancellationToken ct)
    {
        command.Actor = User?.Identity?.Name ?? "anonymous";
        command.CorrelationId = _correlation.CorrelationId;
        return HandleResult(await _mediator.Send(command, ct), _correlation.CorrelationId);
    }
}
