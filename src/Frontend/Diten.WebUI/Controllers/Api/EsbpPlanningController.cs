using Diten.Application.Common.Models;
using Diten.Application.Dtos.EnterpriseStrategy;
using Diten.Application.EnterpriseStrategy.Services;
using Diten.Application.EnterpriseStrategy.Shared;
using Diten.Application.Queries.EnterpriseStrategyQueries;
using MediatR;
using Microsoft.AspNetCore.Mvc;

namespace Diten.WebUI.Controllers.Api;

[ApiController]
[Route("api/esbp")]
public sealed class EsbpPlanningController : EnterpriseStrategyApiControllerBase
{
    private readonly IMediator _mediator;
    private readonly ICorrelationContextAccessor _correlation;

    public EsbpPlanningController(IMediator mediator, ICorrelationContextAccessor correlation)
    {
        _mediator = mediator;
        _correlation = correlation;
    }

    [HttpGet("strategy-periods/active-by-scope")]
    public async Task<ActionResult<ApiResponseEnvelope<IReadOnlyList<StrategyPeriodListItemDto>>>> ActiveByScope(
        [FromQuery] string? companyId,
        [FromQuery] string? businessUnitId,
        [FromQuery] string? regionId,
        [FromQuery] string? search,
        CancellationToken ct)
    {
        var periodsResult = await _mediator.Send(new ListStrategyPeriodsQuery { Status = "Active", Search = search }, ct);
        if (!periodsResult.IsSuccess)
            return HandleResult(Result<IReadOnlyList<StrategyPeriodListItemDto>>.Failure(periodsResult.ErrorCode ?? EnterpriseStrategyErrorCodes.InternalError, periodsResult.Errors), _correlation.CorrelationId);

        var cyclesResult = await _mediator.Send(new ListPlanningCyclesQuery(), ct);
        if (!cyclesResult.IsSuccess)
            return HandleResult(Result<IReadOnlyList<StrategyPeriodListItemDto>>.Failure(cyclesResult.ErrorCode ?? EnterpriseStrategyErrorCodes.InternalError, cyclesResult.Errors), _correlation.CorrelationId);

        var cycleMap = (cyclesResult.Value ?? Array.Empty<PlanningCycleDto>())
            .ToDictionary(x => x.Id, x => x, StringComparer.OrdinalIgnoreCase);

        IEnumerable<StrategyPeriodDto> rows = periodsResult.Value ?? Array.Empty<StrategyPeriodDto>();
        if (!string.IsNullOrWhiteSpace(companyId))
            rows = rows.Where(x => string.Equals(x.CompanyId, companyId.Trim(), StringComparison.OrdinalIgnoreCase));
        if (!string.IsNullOrWhiteSpace(businessUnitId))
            rows = rows.Where(x => string.Equals(x.BusinessUnitId, businessUnitId.Trim(), StringComparison.OrdinalIgnoreCase));
        if (!string.IsNullOrWhiteSpace(regionId))
            rows = rows.Where(x => string.Equals(x.RegionId, regionId.Trim(), StringComparison.OrdinalIgnoreCase));

        var response = rows.Select(x => ToListItem(x, cycleMap)).ToList();
        return HandleResult(Result<IReadOnlyList<StrategyPeriodListItemDto>>.Success(response), _correlation.CorrelationId);
    }

    private static StrategyPeriodListItemDto ToListItem(StrategyPeriodDto dto, IReadOnlyDictionary<string, PlanningCycleDto> cycleMap)
    {
        cycleMap.TryGetValue(dto.PlanningCycleId, out var cycle);
        return new StrategyPeriodListItemDto
        {
            Id = dto.Id,
            PlanningCycleId = dto.PlanningCycleId,
            PlanningCycleCode = cycle?.Code ?? string.Empty,
            PlanningCycleName = cycle?.Name ?? string.Empty,
            Code = dto.Code,
            Name = dto.Name,
            OwnerCompanyId = dto.OwnerCompanyId,
            OwnerEmployeeId = dto.OwnerEmployeeId,
            OwnerPositionId = dto.OwnerPositionId,
            CurrentOwnerPersonId = dto.CurrentOwnerPersonId,
            CompanyId = dto.CompanyId,
            BusinessUnitId = dto.BusinessUnitId,
            RegionId = dto.RegionId,
            StartDate = dto.StartDate,
            EndDate = dto.EndDate,
            ReviewCadence = dto.ReviewCadence,
            Status = dto.Status,
            IsDefaultForScope = dto.IsDefaultForScope
        };
    }
}
