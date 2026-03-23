using Diten.Application.Common.Models;
using Diten.Application.EnterpriseStrategy.Shared;
using Microsoft.AspNetCore.Mvc;

namespace Diten.WebUI.Controllers.Api;

public abstract class EnterpriseStrategyApiControllerBase : ControllerBase
{
    protected ActionResult<ApiResponseEnvelope<T>> HandleResult<T>(Result<T> result, string correlationId)
    {
        if (result.IsSuccess)
            return Ok(ApiResponseEnvelope<T>.Ok(result.Value!, correlationId));

        var payload = ApiResponseEnvelope<T>.Fail(correlationId, result.ErrorCode ?? EnterpriseStrategyErrorCodes.InternalError, result.Errors);
        return (result.ErrorCode ?? string.Empty) switch
        {
            EnterpriseStrategyErrorCodes.ValidationError => BadRequest(payload),
            EnterpriseStrategyErrorCodes.NotFound => NotFound(payload),
            EnterpriseStrategyErrorCodes.Forbidden => StatusCode(StatusCodes.Status403Forbidden, payload),
            EnterpriseStrategyErrorCodes.StaleVersion => Conflict(payload),
            EnterpriseStrategyErrorCodes.DependencyUnavailable => StatusCode(StatusCodes.Status503ServiceUnavailable, payload),
            EnterpriseStrategyErrorCodes.Conflict => Conflict(payload),
            _ => StatusCode(StatusCodes.Status500InternalServerError, payload)
        };
    }
}
