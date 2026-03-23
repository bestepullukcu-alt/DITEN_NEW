using Diten.Application.Common.Models;
using Diten.Application.EnterpriseStrategy.Shared;
using Microsoft.AspNetCore.Mvc;

namespace Diten.WebAPI.Controllers;

public abstract class EnterpriseStrategyApiControllerBase : ControllerBase
{
    protected static ActionResult<ApiResponseEnvelope<T>> HandleResult<T>(Result<T> result, string correlationId)
    {
        if (result.IsSuccess)
            return new OkObjectResult(ApiResponseEnvelope<T>.Ok(result.Value!, correlationId));

        var payload = ApiResponseEnvelope<T>.Fail(correlationId, result.ErrorCode ?? EnterpriseStrategyErrorCodes.InternalError, result.Errors);
        return (result.ErrorCode ?? string.Empty) switch
        {
            EnterpriseStrategyErrorCodes.ValidationError => new BadRequestObjectResult(payload),
            EnterpriseStrategyErrorCodes.NotFound => new NotFoundObjectResult(payload),
            EnterpriseStrategyErrorCodes.Forbidden => new ObjectResult(payload) { StatusCode = StatusCodes.Status403Forbidden },
            EnterpriseStrategyErrorCodes.StaleVersion => new ConflictObjectResult(payload),
            EnterpriseStrategyErrorCodes.DependencyUnavailable => new ObjectResult(payload) { StatusCode = StatusCodes.Status503ServiceUnavailable },
            EnterpriseStrategyErrorCodes.Conflict => new ConflictObjectResult(payload),
            _ => new ObjectResult(payload) { StatusCode = StatusCodes.Status500InternalServerError }
        };
    }
}
