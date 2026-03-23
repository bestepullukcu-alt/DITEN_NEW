using Asp.Versioning;
using Diten.Application.Dtos.Decomposition;
using Diten.Application.Services.Decomposition;
using Microsoft.AspNetCore.Mvc;

namespace Diten.WebUI.Controllers.Api;

[ApiController]
[ApiVersion("1.0")]
[Route("api/v{version:apiVersion}/decomposition-structures")]
public sealed class DecompositionStructuresController : ControllerBase
{
    private readonly IDecompositionService _service;

    public DecompositionStructuresController(IDecompositionService service)
    {
        _service = service;
    }

    [HttpGet("{id}")]
    public async Task<IActionResult> Get(string id, CancellationToken ct)
    {
        var dto = await _service.GetStructureAsync(id, ct);
        return dto == null ? NotFound(new { success = false, message = "Not found." }) : Ok(dto);
    }

    [HttpPost]
    public async Task<IActionResult> Create([FromBody] CreateStructureRequest body, CancellationToken ct)
    {
        var dto = await _service.CreateStructureAsync(body, User?.Identity?.Name, ct);
        return StatusCode(StatusCodes.Status201Created, dto);
    }

    [HttpPatch("{id}")]
    public async Task<IActionResult> Update(string id, [FromBody] UpdateStructureRequest body, CancellationToken ct)
    {
        var (dto, error) = await _service.UpdateStructureAsync(id, body, User?.Identity?.Name, ct);
        return ToActionResult(dto, error);
    }

    [HttpPost("{id}/validate")]
    public async Task<IActionResult> Validate(string id, CancellationToken ct)
    {
        var (dto, error) = await _service.ValidateStructureAsync(id, User?.Identity?.Name, ct);
        return ToActionResult(dto, error);
    }

    [HttpPost("{id}/approve")]
    public async Task<IActionResult> Approve(string id, [FromBody] ApproveStructureRequest body, CancellationToken ct)
    {
        var (dto, error) = await _service.ApproveStructureAsync(id, body.ExpectedVersion, User?.Identity?.Name, ct);
        return ToActionResult(dto, error);
    }

    [HttpGet("{id}/issues")]
    public async Task<IActionResult> Issues(string id, CancellationToken ct) => Ok(await _service.GetIssuesAsync(id, ct));

    [HttpGet("{id}/history")]
    public async Task<IActionResult> History(string id, CancellationToken ct) => Ok(await _service.GetHistoryAsync(id, ct));

    [HttpPost("{id}/nodes")]
    public async Task<IActionResult> CreateNode(string id, [FromBody] CreateNodeRequest body, CancellationToken ct)
    {
        var (dto, error) = await _service.CreateNodeAsync(id, body, User?.Identity?.Name, ct);
        return ToActionResult(dto, error);
    }

    [HttpPatch("/api/v1/decomposition-nodes/{nodeId}")]
    public async Task<IActionResult> UpdateNode(string nodeId, [FromBody] UpdateNodeRequest body, CancellationToken ct)
    {
        var (dto, error) = await _service.UpdateNodeAsync(nodeId, body, User?.Identity?.Name, ct);
        return ToActionResult(dto, error);
    }

    [HttpDelete("/api/v1/decomposition-nodes/{nodeId}")]
    public async Task<IActionResult> DeleteNode(string nodeId, [FromQuery] int expectedVersion, CancellationToken ct)
    {
        var (dto, error) = await _service.DeleteNodeAsync(nodeId, expectedVersion, User?.Identity?.Name, ct);
        return ToActionResult(dto, error);
    }

    [HttpPost("/api/v1/decomposition-nodes/{nodeId}/add-child")]
    public async Task<IActionResult> AddChild(string nodeId, [FromBody] CreateNodeRequest body, CancellationToken ct)
    {
        var (dto, error) = await _service.AddChildAsync(nodeId, body, User?.Identity?.Name, ct);
        return ToActionResult(dto, error);
    }

    [HttpPost("/api/v1/decomposition-nodes/{nodeId}/add-sibling")]
    public async Task<IActionResult> AddSibling(string nodeId, [FromBody] AddSiblingRequest body, CancellationToken ct)
    {
        var (dto, error) = await _service.AddSiblingAsync(nodeId, body, User?.Identity?.Name, ct);
        return ToActionResult(dto, error);
    }

    [HttpPost("/api/v1/decomposition-nodes/{nodeId}/move")]
    public async Task<IActionResult> MoveNode(string nodeId, [FromBody] MoveNodeRequest body, CancellationToken ct)
    {
        var (dto, error) = await _service.MoveNodeAsync(nodeId, body, User?.Identity?.Name, ct);
        return ToActionResult(dto, error);
    }

    [HttpPost("/api/v1/decomposition-nodes/{nodeId}/reorder")]
    public async Task<IActionResult> ReorderNode(string nodeId, [FromBody] ReorderNodeRequest body, CancellationToken ct)
    {
        var (dto, error) = await _service.ReorderNodeAsync(nodeId, body, User?.Identity?.Name, ct);
        return ToActionResult(dto, error);
    }

    [HttpPost("{id}/dependencies")]
    public async Task<IActionResult> AddDependency(string id, [FromBody] AddDependencyRequest body, CancellationToken ct)
    {
        var (dto, error) = await _service.AddDependencyAsync(id, body, User?.Identity?.Name, ct);
        return ToActionResult(dto, error);
    }

    [HttpDelete("/api/v1/decomposition-dependencies/{dependencyId}")]
    public async Task<IActionResult> DeleteDependency(string dependencyId, [FromQuery] int expectedVersion, CancellationToken ct)
    {
        var (dto, error) = await _service.DeleteDependencyAsync(dependencyId, expectedVersion, User?.Identity?.Name, ct);
        return ToActionResult(dto, error);
    }

    private IActionResult ToActionResult(DecompositionStructureDto? dto, string? error)
    {
        if (error == null) return Ok(dto);
        return error switch
        {
            "NotFound" => NotFound(new { success = false, message = "Not found." }),
            "VersionConflict" => Conflict(new { success = false, message = "Version conflict. Reload and retry." }),
            _ when error.StartsWith("BlockingIssues:", StringComparison.OrdinalIgnoreCase) => BadRequest(new { success = false, message = "Approval blocked by validation issues.", reasons = error["BlockingIssues:".Length..].Split("||", StringSplitOptions.RemoveEmptyEntries) }),
            "BlockingIssues" => BadRequest(new { success = false, message = "Approval blocked by validation issues." }),
            _ => BadRequest(new { success = false, message = error })
        };
    }
}
