using Diten.WebUI.Models.EnterpriseStrategy;

namespace Diten.WebUI.Config;

public static class EnterpriseStrategyRegistry
{
    public const string BaseRoute = "/management-governance/enterprise-strategy-business-performance";

    public static IReadOnlyList<StrategyTab> Tabs => new List<StrategyTab>
    {
        new() { Key = "overview", Label = "Overview", Route = BaseRoute },
        new() { Key = "planning", Label = "Planning & Periods", Route = $"{BaseRoute}/planning/cycles" },
        new() { Key = "goals", Label = "Goals", Route = $"{BaseRoute}/goals" },
        new() { Key = "objectives", Label = "Objectives", Route = $"{BaseRoute}/objectives" },
        new() { Key = "initiatives", Label = "Initiatives", Route = $"{BaseRoute}/initiatives" },
        new() { Key = "projects", Label = "Projects", Route = $"{BaseRoute}/projects" },
        new() { Key = "connections", Label = "Strategy Alignment Register", Route = $"{BaseRoute}/connections" },
        new() { Key = "library", Label = "Strategy Library", Route = $"{BaseRoute}/library/catalog" },
        new() { Key = "kpis", Label = "KPI & Scorecard", Route = $"{BaseRoute}/kpis" },
        new() { Key = "cascade", Label = "Cascade & Consolidation", Route = $"{BaseRoute}/cascade/builder" },
        new() { Key = "reviews", Label = "Strategic Reviews", Route = $"{BaseRoute}/reviews/calendar" }
    };
}
