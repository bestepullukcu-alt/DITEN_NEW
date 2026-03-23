using Diten.Application.Dtos.EnterpriseStrategy;
using Diten.Domain.Aggregates.EnterpriseStrategy;

namespace Diten.Application.EnterpriseStrategy.Validators;

public static class EnterpriseStrategyValidators
{
    public static Dictionary<string, List<string>> ValidateGoal(GoalDto goal)
    {
        var errors = new Dictionary<string, List<string>>(StringComparer.OrdinalIgnoreCase);
        AddIf(errors, string.IsNullOrWhiteSpace(goal.Name), "name", "Name is required.");

        if (IsActive(goal.Status))
        {
            AddIf(errors, string.IsNullOrWhiteSpace(goal.Category), "category", "Category is required before Active.");
            AddIf(errors, string.IsNullOrWhiteSpace(goal.Owner), "owner", "Owner is required before Active.");
            AddIf(errors, goal.PlanningHorizonStart is null || goal.PlanningHorizonEnd is null, "planningHorizon", "Planning horizon is required before Active.");
            AddIf(errors, goal.Metrics.Count == 0, "metrics", "At least one metric is required before Active.");
        }

        var mode = (goal.ScopeMode ?? string.Empty).Trim();
        if (!string.IsNullOrWhiteSpace(mode))
        {
            if (!mode.Equals("Enterprise", StringComparison.OrdinalIgnoreCase) &&
                !mode.Equals("SingleCompany", StringComparison.OrdinalIgnoreCase) &&
                !mode.Equals("MultiCompany", StringComparison.OrdinalIgnoreCase))
            {
                AddIf(errors, true, "scopeMode", "Scope mode must be Enterprise, SingleCompany, or MultiCompany.");
            }

            if (mode.Equals("SingleCompany", StringComparison.OrdinalIgnoreCase))
            {
                AddIf(errors, string.IsNullOrWhiteSpace(goal.PrimaryCompanyId), "primaryCompanyId", "Primary company is required for SingleCompany scope.");
            }

            if (mode.Equals("MultiCompany", StringComparison.OrdinalIgnoreCase))
            {
                AddIf(errors, goal.ApplicableCompanyIds is null || goal.ApplicableCompanyIds.Count == 0, "applicableCompanyIds", "At least one applicable company is required for MultiCompany scope.");
            }
        }

        return errors;
    }

    public static Dictionary<string, List<string>> ValidateObjective(ObjectiveDto objective)
    {
        var errors = new Dictionary<string, List<string>>(StringComparer.OrdinalIgnoreCase);
        AddIf(errors, string.IsNullOrWhiteSpace(objective.ParentGoalId), "parentGoalId", "Parent goal is required.");
        AddIf(errors, string.IsNullOrWhiteSpace(objective.Name), "name", "Objective name is required.");
        AddIf(errors, objective.ContributionWeight < 0 || objective.ContributionWeight > 100, "contributionWeight", "Contribution weight must be between 0 and 100.");
        if (!objective.InheritCompanyScope)
        {
            AddIf(errors, string.IsNullOrWhiteSpace(objective.PrimaryCompanyId) && (objective.ApplicableCompanyIds is null || objective.ApplicableCompanyIds.Count == 0), "companyScope", "Company override requires a primary or applicable company.");
        }
        return errors;
    }

    public static Dictionary<string, List<string>> ValidateConnection(StrategyConnectionDto connection, bool allowDirectGoalLinks)
    {
        var errors = new Dictionary<string, List<string>>(StringComparer.OrdinalIgnoreCase);
        var isSelf = string.Equals(connection.FromType, connection.ToType, StringComparison.OrdinalIgnoreCase) &&
                     string.Equals(connection.FromId, connection.ToId, StringComparison.OrdinalIgnoreCase);
        AddIf(errors, isSelf, "selfReference", "Self references are not allowed.");
        AddIf(errors, connection.ContributionWeight < 0 || connection.ContributionWeight > 100, "contributionWeight", "Contribution weight must be between 0 and 100.");
        if (string.Equals(connection.CompanyScopeMode, "Explicit", StringComparison.OrdinalIgnoreCase))
            AddIf(errors, string.IsNullOrWhiteSpace(connection.CompanyId), "companyId", "Company is required when Company Scope Mode is Explicit.");

        var from = connection.FromType.Trim();
        var to = connection.ToType.Trim();
        var directGoalAllowed = allowDirectGoalLinks && string.Equals(from, "Goal", StringComparison.OrdinalIgnoreCase) &&
                                (string.Equals(to, "Initiative", StringComparison.OrdinalIgnoreCase) || string.Equals(to, "Project", StringComparison.OrdinalIgnoreCase));
        var validCore =
            (from, to) switch
            {
                ("Goal", "Objective") => true,
                ("Objective", "Initiative") => true,
                ("Initiative", "Project") => true,
                _ => false
            };

        AddIf(errors, !validCore && !directGoalAllowed, "lineage", $"Invalid lineage from {from} to {to}.");
        return errors;
    }

    public static bool IsActive(string status)
        => string.Equals(status, "Active", StringComparison.OrdinalIgnoreCase);

    public static bool IsArchived(string status)
        => string.Equals(status, "Archived", StringComparison.OrdinalIgnoreCase);

    public static bool IsCircularEdge(StrategyConnectionAggregate edge, IReadOnlyList<StrategyConnectionAggregate> all)
    {
        var adjacency = all
            .GroupBy(x => x.FromId, StringComparer.OrdinalIgnoreCase)
            .ToDictionary(x => x.Key, x => x.Select(y => y.ToId).ToList(), StringComparer.OrdinalIgnoreCase);

        if (!adjacency.ContainsKey(edge.FromId))
            adjacency[edge.FromId] = new List<string>();

        adjacency[edge.FromId].Add(edge.ToId);
        return HasPath(edge.ToId, edge.FromId, adjacency, new HashSet<string>(StringComparer.OrdinalIgnoreCase));
    }

    private static bool HasPath(string current, string target, Dictionary<string, List<string>> adjacency, HashSet<string> visited)
    {
        if (string.Equals(current, target, StringComparison.OrdinalIgnoreCase))
            return true;

        if (!visited.Add(current))
            return false;

        if (!adjacency.TryGetValue(current, out var neighbors))
            return false;

        return neighbors.Any(next => HasPath(next, target, adjacency, visited));
    }

    private static void AddIf(IDictionary<string, List<string>> errors, bool condition, string key, string message)
    {
        if (!condition)
            return;

        if (!errors.TryGetValue(key, out var values))
        {
            values = new List<string>();
            errors[key] = values;
        }

        values.Add(message);
    }
}
