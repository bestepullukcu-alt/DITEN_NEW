using Diten.Application.Common.Models;
using Diten.Application.Queries.TaskQueries;
using Diten.Application.Repositories;
using Diten.Application.Responses;
using MediatR;
using System.Threading;
using System.Threading.Tasks;

namespace Diten.Application.Handlers.TaskHandlers.QueryHandlers;

public class GetTaskByIdHandler : IRequestHandler<GetTaskByIdQuery, ServiceResponse<TaskResponse>>
{
    private readonly ITaskRepository _taskRepository;

    public GetTaskByIdHandler(ITaskRepository taskRepository)
    {
        _taskRepository = taskRepository;
    }

    public async Task<ServiceResponse<TaskResponse>> Handle(GetTaskByIdQuery request, CancellationToken cancellationToken)
    {
        var task = await _taskRepository.GetByIdAsync(request.Id);

        if (task == null)
        {
            return ServiceResponse<TaskResponse>.ReturnError("Task not found.");
        }

        var response = new TaskResponse
        {
            Id = task.Id,
            Title = task.Title,
            Status = task.Status,
            CreatedDate = task.CreatedDate
        };

        return ServiceResponse<TaskResponse>.ReturnSuccess(response);
    }
}
