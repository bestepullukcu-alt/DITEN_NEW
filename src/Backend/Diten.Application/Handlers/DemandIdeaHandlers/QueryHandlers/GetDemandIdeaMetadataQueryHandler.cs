using Diten.Application.Common.Models;
using Diten.Application.Dtos.DemandIdeas;
using Diten.Application.Queries.DemandIdeaQueries;
using MediatR;

namespace Diten.Application.Handlers.DemandIdeaHandlers.QueryHandlers;

public sealed class GetDemandIdeaMetadataQueryHandler : IRequestHandler<GetDemandIdeaMetadataQuery, Result<DemandIdeaMetadataDto>>
{
    public Task<Result<DemandIdeaMetadataDto>> Handle(GetDemandIdeaMetadataQuery request, CancellationToken cancellationToken)
    {
        return Task.FromResult(Result<DemandIdeaMetadataDto>.Success(DemandIdeaHandlerSupport.Metadata()));
    }
}
