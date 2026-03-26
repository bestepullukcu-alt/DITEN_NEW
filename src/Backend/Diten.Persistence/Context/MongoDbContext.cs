using Diten.Domain.Aggregates.EnterpriseStrategy;
using Microsoft.Extensions.Configuration;
using MongoDB.Bson;
using MongoDB.Bson.Serialization;
using MongoDB.Driver;

namespace Diten.Persistence.Context;

public class MongoDbContext
{
    private readonly IMongoDatabase _database;

    public MongoDbContext(IConfiguration configuration)
    {
        EnsureClassMaps();
        var client = new MongoClient(configuration.GetConnectionString("MongoDb"));
        _database = client.GetDatabase(configuration["DatabaseName"]);
    }

    private static void EnsureClassMaps()
    {
        RegisterIgnoreExtraElementsClassMap<KpiTemplateAggregate>();
        RegisterIgnoreExtraElementsClassMap<GoalTemplate>();
        RegisterIgnoreExtraElementsClassMap<GoalTemplateMetric>();
    }

    private static void RegisterIgnoreExtraElementsClassMap<T>()
    {
        if (BsonClassMap.IsClassMapRegistered(typeof(T))) return;
        BsonClassMap.RegisterClassMap<T>(cm =>
        {
            cm.AutoMap();
            cm.SetIgnoreExtraElements(true);
        });
    }

    public IMongoCollection<T> GetCollection<T>(string name)
    {
        return _database.GetCollection<T>(name);
    }

    /// <summary>Runs a lightweight server ping against the configured database (for health checks).</summary>
    public Task PingAsync(CancellationToken cancellationToken = default) =>
        _database.RunCommandAsync<BsonDocument>(new BsonDocument("ping", 1), cancellationToken: cancellationToken);
}
