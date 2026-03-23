namespace Diten.Application.Common.Models;

public sealed class ApiResponseEnvelope<T>
{
    public bool Success { get; set; }
    public string CorrelationId { get; set; } = string.Empty;
    public T? Data { get; set; }
    public ApiErrorModel? Error { get; set; }

    public static ApiResponseEnvelope<T> Ok(T data, string correlationId) =>
        new() { Success = true, CorrelationId = correlationId, Data = data };

    public static ApiResponseEnvelope<T> Fail(string correlationId, string errorCode, Dictionary<string, List<string>>? details = null) =>
        new()
        {
            Success = false,
            CorrelationId = correlationId,
            Error = new ApiErrorModel
            {
                Code = errorCode,
                Details = details ?? new Dictionary<string, List<string>>(StringComparer.OrdinalIgnoreCase)
            }
        };
}

public sealed class ApiErrorModel
{
    public string Code { get; set; } = string.Empty;
    public Dictionary<string, List<string>> Details { get; set; } = new(StringComparer.OrdinalIgnoreCase);
}
