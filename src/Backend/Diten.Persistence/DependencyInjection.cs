using Diten.Application.Common.Interfaces;
using Diten.Persistence.Context;
using Diten.Persistence.Repositories;
using Diten.Application.Repositories;
using Microsoft.Extensions.DependencyInjection;

namespace Diten.Persistence;

public static class DependencyInjection
{
    public static IServiceCollection AddPersistence(this IServiceCollection services)
    {
        services.AddSingleton<MongoDbContext>();
        services.AddScoped(typeof(IRepository<>), typeof(GenericRepository<>));
        services.AddScoped<ITaskRepository, TaskRepository>();

        return services;
    }
}
