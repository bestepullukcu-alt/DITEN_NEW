using Diten.Application.Common.Interfaces;
using Diten.Application.Common.Models;
using Diten.Application.Dtos.DemandIdeas;
using Diten.Application.Queries.DemandIdeaQueries;
using Diten.Domain.Aggregates.DemandIdea;
using MediatR;

namespace Diten.Application.Handlers.DemandIdeaHandlers.QueryHandlers;

public sealed class GetDemandIdeaByIdQueryHandler : IRequestHandler<GetDemandIdeaByIdQuery, Result<DemandIdeaResponseDto>>
{
    private readonly IRepository<DemandIdeaAggregate> _repository;

    public GetDemandIdeaByIdQueryHandler(IRepository<DemandIdeaAggregate> repository)
    {
        _repository = repository;
    }

    public async Task<Result<DemandIdeaResponseDto>> Handle(GetDemandIdeaByIdQuery request, CancellationToken cancellationToken)
    {
        var entity = await _repository.GetByIdAsync(request.Id);
        if (entity == null || entity.IsDeleted)
        {
            return Result<DemandIdeaResponseDto>.Failure(ResultErrorCodes.NotFound);
        }

        return Result<DemandIdeaResponseDto>.Success(DemandIdeaHandlerSupport.MapToDto(entity));
    }
}
