namespace Diten.Application.Common.Models;

public sealed class Result<T>
{
    public bool IsSuccess { get; init; }
    public T? Value { get; init; }
    public string? ErrorCode { get; init; }
    public Dictionary<string, List<string>> Errors { get; init; } = new(StringComparer.OrdinalIgnoreCase);

    public static Result<T> Success(T value) =>
        new()
        {
            IsSuccess = true,
            Value = value
        };

    public static Result<T> Failure(string errorCode, Dictionary<string, List<string>>? errors = null) =>
        new()
        {
            IsSuccess = false,
            ErrorCode = errorCode,
            Errors = errors ?? new Dictionary<string, List<string>>(StringComparer.OrdinalIgnoreCase)
        };
}

public static class ResultErrorCodes
{
    public const string NotFound = "NotFound";
    public const string Validation = "ValidationFailed";
    public const string Conflict = "Conflict";
}
