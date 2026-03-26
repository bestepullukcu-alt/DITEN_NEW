using Diten.Application.EnterpriseStrategy.Repositories;
using Diten.Domain.Aggregates.EnterpriseStrategy;
using Diten.Persistence.Context;
using MongoDB.Driver;

namespace Diten.Persistence.Repositories;

public sealed class GoalRepository : IGoalRepository
{
    private readonly IMongoCollection<GoalAggregate> _collection;

    public GoalRepository(MongoDbContext context)
    {
        _collection = context.GetCollection<GoalAggregate>(nameof(GoalAggregate));
    }

    public async Task<GoalAggregate?> GetByIdAsync(string id, CancellationToken cancellationToken = default) =>
        await _collection.Find(x => x.Id == id).FirstOrDefaultAsync(cancellationToken);

    public async Task<bool> ExistsAsync(string id, CancellationToken cancellationToken = default) =>
        await _collection.Find(x => x.Id == id).AnyAsync(cancellationToken);

    public async Task<IReadOnlyList<GoalAggregate>> ListAsync(CancellationToken cancellationToken = default) =>
        await _collection.Find(_ => true).ToListAsync(cancellationToken);

    public Task AddAsync(GoalAggregate aggregate, CancellationToken cancellationToken = default) =>
        _collection.InsertOneAsync(aggregate, cancellationToken: cancellationToken);

    public Task UpdateAsync(GoalAggregate aggregate, CancellationToken cancellationToken = default) =>
        _collection.ReplaceOneAsync(x => x.Id == aggregate.Id, aggregate, cancellationToken: cancellationToken);
}

public sealed class ObjectiveRepository : IObjectiveRepository
{
    private readonly IMongoCollection<ObjectiveAggregate> _collection;

    public ObjectiveRepository(MongoDbContext context)
    {
        _collection = context.GetCollection<ObjectiveAggregate>(nameof(ObjectiveAggregate));
    }

    public async Task<ObjectiveAggregate?> GetByIdAsync(string id, CancellationToken cancellationToken = default) =>
        await _collection.Find(x => x.Id == id).FirstOrDefaultAsync(cancellationToken);

    public async Task<IReadOnlyList<ObjectiveAggregate>> ListAsync(CancellationToken cancellationToken = default) =>
        await _collection.Find(_ => true).ToListAsync(cancellationToken);

    public Task AddAsync(ObjectiveAggregate aggregate, CancellationToken cancellationToken = default) =>
        _collection.InsertOneAsync(aggregate, cancellationToken: cancellationToken);

    public Task UpdateAsync(ObjectiveAggregate aggregate, CancellationToken cancellationToken = default) =>
        _collection.ReplaceOneAsync(x => x.Id == aggregate.Id, aggregate, cancellationToken: cancellationToken);
}

public sealed class StrategyConnectionRepository : IStrategyConnectionRepository
{
    private readonly IMongoCollection<StrategyConnectionAggregate> _collection;

    public StrategyConnectionRepository(MongoDbContext context)
    {
        _collection = context.GetCollection<StrategyConnectionAggregate>(nameof(StrategyConnectionAggregate));
    }

    public async Task<StrategyConnectionAggregate?> GetByIdAsync(string id, CancellationToken cancellationToken = default) =>
        await _collection.Find(x => x.Id == id).FirstOrDefaultAsync(cancellationToken);

    public async Task<IReadOnlyList<StrategyConnectionAggregate>> ListAsync(CancellationToken cancellationToken = default) =>
        await _collection.Find(_ => true).ToListAsync(cancellationToken);

    public async Task<StrategyConnectionAggregate?> GetByEdgeAsync(string fromType, string fromId, string toType, string toId, CancellationToken cancellationToken = default) =>
        await _collection.Find(x =>
            x.FromType == fromType &&
            x.FromId == fromId &&
            x.ToType == toType &&
            x.ToId == toId).FirstOrDefaultAsync(cancellationToken);

    public Task AddAsync(StrategyConnectionAggregate aggregate, CancellationToken cancellationToken = default) =>
        _collection.InsertOneAsync(aggregate, cancellationToken: cancellationToken);

    public Task UpdateAsync(StrategyConnectionAggregate aggregate, CancellationToken cancellationToken = default) =>
        _collection.ReplaceOneAsync(x => x.Id == aggregate.Id, aggregate, cancellationToken: cancellationToken);

    public Task DeleteAsync(string id, CancellationToken cancellationToken = default) =>
        _collection.DeleteOneAsync(x => x.Id == id, cancellationToken);
}

public sealed class InitiativeStrategyLinkRepository : IInitiativeStrategyLinkRepository
{
    private readonly IMongoCollection<InitiativeStrategyLinkAggregate> _collection;

    public InitiativeStrategyLinkRepository(MongoDbContext context)
    {
        _collection = context.GetCollection<InitiativeStrategyLinkAggregate>(nameof(InitiativeStrategyLinkAggregate));
    }

    public async Task<IReadOnlyList<InitiativeStrategyLinkAggregate>> ListAsync(CancellationToken cancellationToken = default) =>
        await _collection.Find(_ => true).ToListAsync(cancellationToken);

    public async Task<InitiativeStrategyLinkAggregate?> GetByInitiativeIdAsync(string initiativeId, CancellationToken cancellationToken = default) =>
        await _collection.Find(x => x.InitiativeId == initiativeId).FirstOrDefaultAsync(cancellationToken);

    public async Task<IReadOnlyList<InitiativeStrategyLinkAggregate>> ListByGoalIdAsync(string goalId, CancellationToken cancellationToken = default) =>
        await _collection.Find(x => x.ParentGoalId == goalId).ToListAsync(cancellationToken);

    public async Task<IReadOnlyList<InitiativeStrategyLinkAggregate>> ListByObjectiveIdAsync(string objectiveId, CancellationToken cancellationToken = default) =>
        await _collection.Find(x => x.ParentObjectiveId == objectiveId).ToListAsync(cancellationToken);

    public async Task AddOrUpdateAsync(InitiativeStrategyLinkAggregate aggregate, CancellationToken cancellationToken = default)
    {
        var existing = await GetByInitiativeIdAsync(aggregate.InitiativeId, cancellationToken);
        if (existing is null)
            await _collection.InsertOneAsync(aggregate, cancellationToken: cancellationToken);
        else
            await _collection.ReplaceOneAsync(x => x.Id == existing.Id, aggregate, cancellationToken: cancellationToken);
    }

    public Task DeleteByInitiativeIdAsync(string initiativeId, CancellationToken cancellationToken = default) =>
        _collection.DeleteOneAsync(x => x.InitiativeId == initiativeId, cancellationToken);
}

public sealed class ProjectStrategyLinkRepository : IProjectStrategyLinkRepository
{
    private readonly IMongoCollection<ProjectStrategyLinkAggregate> _collection;

    public ProjectStrategyLinkRepository(MongoDbContext context)
    {
        _collection = context.GetCollection<ProjectStrategyLinkAggregate>(nameof(ProjectStrategyLinkAggregate));
    }

    public async Task<IReadOnlyList<ProjectStrategyLinkAggregate>> ListAsync(CancellationToken cancellationToken = default) =>
        await _collection.Find(_ => true).ToListAsync(cancellationToken);

    public async Task<ProjectStrategyLinkAggregate?> GetByProjectIdAsync(string projectId, CancellationToken cancellationToken = default) =>
        await _collection.Find(x => x.ProjectId == projectId).FirstOrDefaultAsync(cancellationToken);

    public async Task<IReadOnlyList<ProjectStrategyLinkAggregate>> ListByGoalIdAsync(string goalId, CancellationToken cancellationToken = default) =>
        await _collection.Find(x => x.ParentGoalId == goalId).ToListAsync(cancellationToken);

    public async Task<IReadOnlyList<ProjectStrategyLinkAggregate>> ListByObjectiveIdAsync(string objectiveId, CancellationToken cancellationToken = default) =>
        await _collection.Find(x => x.ParentObjectiveId == objectiveId).ToListAsync(cancellationToken);

    public async Task<IReadOnlyList<ProjectStrategyLinkAggregate>> ListByInitiativeIdAsync(string initiativeId, CancellationToken cancellationToken = default) =>
        await _collection.Find(x => x.ParentInitiativeId == initiativeId).ToListAsync(cancellationToken);

    public async Task AddOrUpdateAsync(ProjectStrategyLinkAggregate aggregate, CancellationToken cancellationToken = default)
    {
        var existing = await GetByProjectIdAsync(aggregate.ProjectId, cancellationToken);
        if (existing is null)
            await _collection.InsertOneAsync(aggregate, cancellationToken: cancellationToken);
        else
            await _collection.ReplaceOneAsync(x => x.Id == existing.Id, aggregate, cancellationToken: cancellationToken);
    }

    public Task DeleteByProjectIdAsync(string projectId, CancellationToken cancellationToken = default) =>
        _collection.DeleteOneAsync(x => x.ProjectId == projectId, cancellationToken);
}

public sealed class PpmInitiativeCacheRepository : IPpmInitiativeCacheRepository
{
    private readonly IMongoCollection<PpmInitiativeReadModelAggregate> _collection;
    public PpmInitiativeCacheRepository(MongoDbContext context) => _collection = context.GetCollection<PpmInitiativeReadModelAggregate>(nameof(PpmInitiativeReadModelAggregate));
    public async Task<IReadOnlyList<PpmInitiativeReadModelAggregate>> ListAsync(CancellationToken cancellationToken = default) => await _collection.Find(_ => true).ToListAsync(cancellationToken);
    public async Task<PpmInitiativeReadModelAggregate?> GetByInitiativeIdAsync(string initiativeId, CancellationToken cancellationToken = default) => await _collection.Find(x => x.InitiativeId == initiativeId).FirstOrDefaultAsync(cancellationToken);
    public async Task UpsertManyAsync(IReadOnlyList<PpmInitiativeReadModelAggregate> rows, CancellationToken cancellationToken = default)
    {
        foreach (var row in rows)
            await _collection.ReplaceOneAsync(x => x.InitiativeId == row.InitiativeId, row, new ReplaceOptions { IsUpsert = true }, cancellationToken);
    }
}

public sealed class PpmProjectCacheRepository : IPpmProjectCacheRepository
{
    private readonly IMongoCollection<PpmProjectReadModelAggregate> _collection;
    public PpmProjectCacheRepository(MongoDbContext context) => _collection = context.GetCollection<PpmProjectReadModelAggregate>(nameof(PpmProjectReadModelAggregate));
    public async Task<IReadOnlyList<PpmProjectReadModelAggregate>> ListAsync(CancellationToken cancellationToken = default) => await _collection.Find(_ => true).ToListAsync(cancellationToken);
    public async Task<PpmProjectReadModelAggregate?> GetByProjectIdAsync(string projectId, CancellationToken cancellationToken = default) => await _collection.Find(x => x.ProjectId == projectId).FirstOrDefaultAsync(cancellationToken);
    public async Task UpsertManyAsync(IReadOnlyList<PpmProjectReadModelAggregate> rows, CancellationToken cancellationToken = default)
    {
        foreach (var row in rows)
            await _collection.ReplaceOneAsync(x => x.ProjectId == row.ProjectId, row, new ReplaceOptions { IsUpsert = true }, cancellationToken);
    }
}

public sealed class PlanningCycleRepository : IPlanningCycleRepository
{
    private readonly IMongoCollection<PlanningCycleAggregate> _collection;

    public PlanningCycleRepository(MongoDbContext context)
    {
        _collection = context.GetCollection<PlanningCycleAggregate>(nameof(PlanningCycleAggregate));
    }

    public async Task<PlanningCycleAggregate?> GetByIdAsync(string id, CancellationToken cancellationToken = default) =>
        await _collection.Find(x => x.Id == id).FirstOrDefaultAsync(cancellationToken);

    public async Task<PlanningCycleAggregate?> GetByCodeAsync(string code, CancellationToken cancellationToken = default) =>
        await _collection.Find(x => x.Code == code).FirstOrDefaultAsync(cancellationToken);

    public async Task<IReadOnlyList<PlanningCycleAggregate>> ListAsync(CancellationToken cancellationToken = default) =>
        await _collection.Find(_ => true).ToListAsync(cancellationToken);

    public Task AddAsync(PlanningCycleAggregate aggregate, CancellationToken cancellationToken = default) =>
        _collection.InsertOneAsync(aggregate, cancellationToken: cancellationToken);

    public Task UpdateAsync(PlanningCycleAggregate aggregate, CancellationToken cancellationToken = default) =>
        _collection.ReplaceOneAsync(x => x.Id == aggregate.Id, aggregate, cancellationToken: cancellationToken);
}

public sealed class StrategyPeriodRepository : IStrategyPeriodRepository
{
    private readonly IMongoCollection<StrategyPeriodAggregate> _collection;

    public StrategyPeriodRepository(MongoDbContext context)
    {
        _collection = context.GetCollection<StrategyPeriodAggregate>(nameof(StrategyPeriodAggregate));
    }

    public async Task<StrategyPeriodAggregate?> GetByIdAsync(string id, CancellationToken cancellationToken = default) =>
        await _collection.Find(x => x.Id == id).FirstOrDefaultAsync(cancellationToken);

    public async Task<StrategyPeriodAggregate?> GetByCodeAsync(string code, CancellationToken cancellationToken = default) =>
        await _collection.Find(x => x.Code == code).FirstOrDefaultAsync(cancellationToken);

    public async Task<IReadOnlyList<StrategyPeriodAggregate>> ListAsync(CancellationToken cancellationToken = default) =>
        await _collection.Find(_ => true).ToListAsync(cancellationToken);

    public async Task<IReadOnlyList<StrategyPeriodAggregate>> ListByPlanningCycleIdAsync(string planningCycleId, CancellationToken cancellationToken = default) =>
        await _collection.Find(x => x.PlanningCycleId == planningCycleId).ToListAsync(cancellationToken);

    public Task AddAsync(StrategyPeriodAggregate aggregate, CancellationToken cancellationToken = default) =>
        _collection.InsertOneAsync(aggregate, cancellationToken: cancellationToken);

    public Task UpdateAsync(StrategyPeriodAggregate aggregate, CancellationToken cancellationToken = default) =>
        _collection.ReplaceOneAsync(x => x.Id == aggregate.Id, aggregate, cancellationToken: cancellationToken);
}
