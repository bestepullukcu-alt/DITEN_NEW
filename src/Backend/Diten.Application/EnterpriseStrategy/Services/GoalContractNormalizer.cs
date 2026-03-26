using Diten.Application.Dtos.EnterpriseStrategy;

namespace Diten.Application.EnterpriseStrategy.Services;

/// <summary>
/// Aligns inbound Goal API payloads with persisted planning horizon and ESBP yearly metric wire aliases.
/// </summary>
public static class GoalContractNormalizer
{
    public static void Normalize(GoalDto goal)
    {
        ApplyPlanningHorizon(goal);
        ApplyCompanyScopeMetadata(goal);
        ApplyBudgetAliases(goal);
        ApplyMetricYearlyAliases(goal);
    }

    public static void ApplyPlanningHorizon(GoalDto goal)
    {
        if (goal.PlanningHorizonStart.HasValue)
            goal.PlanningHorizonStart = DateTime.SpecifyKind(goal.PlanningHorizonStart.Value.Date, DateTimeKind.Utc);
        if (goal.PlanningHorizonEnd.HasValue)
            goal.PlanningHorizonEnd = DateTime.SpecifyKind(goal.PlanningHorizonEnd.Value.Date, DateTimeKind.Utc);
    }

    public static void ApplyMetricYearlyAliases(GoalDto goal)
    {
        foreach (var m in goal.Metrics ?? new List<GoalMetricDto>())
        {
            if (m.LegacyYearlyTargets is { Count: > 0 } && (m.YearlyValues is null || m.YearlyValues.Count == 0))
                m.YearlyValues = m.LegacyYearlyTargets;
            foreach (var row in m.YearlyValues ?? new())
            {
                if (string.IsNullOrWhiteSpace(row.Commentary) && !string.IsNullOrWhiteSpace(row.ThresholdCommentary))
                    row.Commentary = row.ThresholdCommentary;
                if (string.IsNullOrWhiteSpace(row.ThresholdCommentary) && !string.IsNullOrWhiteSpace(row.Commentary))
                    row.ThresholdCommentary = row.Commentary;
            }
            m.LegacyYearlyTargets = null;
            m.MetricRole = "Strategic";
            if (string.IsNullOrWhiteSpace(m.MetricOrigin))
                m.MetricOrigin = "Local";
            if (string.IsNullOrWhiteSpace(m.PolarityCode))
                m.PolarityCode = "Increase";
            if (string.IsNullOrWhiteSpace(m.ThresholdModelCode))
                m.ThresholdModelCode = "None";
            if (string.IsNullOrWhiteSpace(m.ReportingFrequencyCode))
                m.ReportingFrequencyCode = "Quarterly";
        }
    }

    private static void ApplyBudgetAliases(GoalDto goal)
    {
        foreach (var b in goal.YearlyBudgets ?? new List<GoalYearlyBudgetEnvelopeDto>())
        {
            if (b.FundingPoolEnvelope is null && b.FundingPool is not null)
                b.FundingPoolEnvelope = b.FundingPool;
        }
    }

    private static void ApplyCompanyScopeMetadata(GoalDto goal)
    {
        var scope = (goal.ScopeMode ?? string.Empty).Trim();
        if (scope.Equals("AppliesToSelectedCompanies", StringComparison.OrdinalIgnoreCase))
        {
            goal.ScopeMode = "MultiCompany";
            scope = "MultiCompany";
        }
        var applicable = goal.ApplicableCompanyIds ?? new List<string>();
        goal.AppliesToSelectedCompaniesFlag = goal.AppliesToSelectedCompaniesFlag || applicable.Count > 0;
        goal.AppliesToAllCompaniesFlag = goal.AppliesToAllCompaniesFlag || scope.Equals("Enterprise", StringComparison.OrdinalIgnoreCase);
        if (string.IsNullOrWhiteSpace(goal.RelatedEntityScopeSummary))
            goal.RelatedEntityScopeSummary = goal.EntityScope;
    }

    public static IReadOnlyList<CreateGoalMetricYearDto> CoalesceCreateMetricYears(CreateGoalMetricDto m)
    {
        if (m.YearlyValues is { Count: > 0 })
            return m.YearlyValues;
        if (m.LegacyYearlyTargets is { Count: > 0 })
            return m.LegacyYearlyTargets;
        return Array.Empty<CreateGoalMetricYearDto>();
    }
}
