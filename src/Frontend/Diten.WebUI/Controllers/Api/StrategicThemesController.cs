using Asp.Versioning;
using Diten.Application.Dtos.DemandIdeas;
using Diten.Application.Queries.DemandIdeaQueries;
using MediatR;
using Microsoft.AspNetCore.Mvc;

namespace Diten.WebUI.Controllers.Api;

[ApiController]
[ApiVersion("1.0")]
[Route("api/v{version:apiVersion}/strategic-themes")]
public sealed class StrategicThemesController : ControllerBase
{
    private readonly IMediator _mediator;

    public StrategicThemesController(IMediator mediator)
    {
        _mediator = mediator;
    }

    [HttpGet]
    public async Task<ActionResult<IReadOnlyList<StrategicThemeDto>>> Get(CancellationToken ct)
    {
        var result = await _mediator.Send(new GetStrategicThemesQuery(), ct);
        return result.IsSuccess ? Ok(result.Value) : BadRequest();
    }
}
