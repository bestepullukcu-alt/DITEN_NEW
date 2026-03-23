using Diten.Application.Common.Models;
using Diten.Application.Dtos.DemandIdeas;
using Diten.Application.Queries.DemandIdeaQueries;
using MediatR;

namespace Diten.Application.Handlers.DemandIdeaHandlers.QueryHandlers;

public sealed class GetStrategicThemesQueryHandler : IRequestHandler<GetStrategicThemesQuery, Result<IReadOnlyList<StrategicThemeDto>>>
{
    public Task<Result<IReadOnlyList<StrategicThemeDto>>> Handle(GetStrategicThemesQuery request, CancellationToken cancellationToken)
    {
        return Task.FromResult(Result<IReadOnlyList<StrategicThemeDto>>.Success(DemandIdeaHandlerSupport.StrategicThemes()));
    }
}
