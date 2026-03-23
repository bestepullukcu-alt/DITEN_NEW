using Diten.Application.Commands.TaskCommands;
using Diten.Application.Common.Models;
using Diten.Application.Repositories;
using MediatR;
using System.Threading;
using System.Threading.Tasks;

namespace Diten.Application.Handlers.TaskHandlers.CommandHandlers;

public class DeleteTaskHandler : IRequestHandler<DeleteTaskCommand, ServiceResponse<bool>>
{
    private readonly ITaskRepository _taskRepository;

    public DeleteTaskHandler(ITaskRepository taskRepository)
    {
        _taskRepository = taskRepository;
    }

    public async Task<ServiceResponse<bool>> Handle(DeleteTaskCommand request, CancellationToken cancellationToken)
    {
        var task = await _taskRepository.GetByIdAsync(request.Id);

        if (task == null)
        {
            return ServiceResponse<bool>.ReturnError("Task not found.");
        }

        await _taskRepository.DeleteAsync(task);

        return ServiceResponse<bool>.ReturnSuccess(true, "Task deleted successfully.");
    }
}
