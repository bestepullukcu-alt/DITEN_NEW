using System;
using System.Threading;
using System.Threading.Tasks;
using Diten.Application.Common.Models;
using MediatR;

namespace Diten.Application.Features.System.Queries.Ping;

public class PingHandler : IRequestHandler<PingQuery, ServiceResponse<string>>
{
    public Task<ServiceResponse<string>> Handle(PingQuery request, CancellationToken cancellationToken)
    {
        return Task.FromResult(ServiceResponse<string>.ReturnSuccess("Pong! System is up and running.", "Pinger success"));
    }
}
