using System.Collections.Generic;

namespace Diten.Application.Common.Models;

public class ServiceResponse<T>
{
    public T? Data { get; set; }
    public bool Success { get; set; } = true;
    public string Message { get; set; } = string.Empty;
    public List<string> Errors { get; set; } = new List<string>();

    public static ServiceResponse<T> ReturnSuccess(T data, string message = "")
    {
        return new ServiceResponse<T> { Data = data, Success = true, Message = message };
    }

    public static ServiceResponse<T> ReturnError(string message, List<string>? errors = null)
    {
        return new ServiceResponse<T> { Success = false, Message = message, Errors = errors ?? new List<string>() };
    }
}
