using Diten.Application.Dtos.EnterpriseStrategy;

namespace Diten.Application.EnterpriseStrategy.Shared;

/// <summary>
/// Canonical lookup lists for enterprise strategy UI until replaced by dedicated reference tables.
/// </summary>
public static class EnterpriseStrategyLookupCatalog
{
    public static IReadOnlyList<CompanyReferenceDto> Companies { get; } = new List<CompanyReferenceDto>
    {
        new() { CompanyId = "cmp-001", CompanyCode = "ALPHA", CompanyName = "Alpha Holdings", Status = "Active", Region = "Global", BusinessUnit = "Corporate" },
        new() { CompanyId = "cmp-002", CompanyCode = "BETA", CompanyName = "Beta Manufacturing", Status = "Active", Region = "EMEA", BusinessUnit = "Operations" },
        new() { CompanyId = "cmp-003", CompanyCode = "GAMMA", CompanyName = "Gamma Digital", Status = "Active", Region = "APAC", BusinessUnit = "Technology" },
        new() { CompanyId = "cmp-004", CompanyCode = "DELTA", CompanyName = "Delta Services", Status = "Active", Region = "North America", BusinessUnit = "Shared Services" },
        new() { CompanyId = "cmp-005", CompanyCode = "EPS", CompanyName = "Epsilon Markets", Status = "Active", Region = "South America", BusinessUnit = "Commercial" }
    };

    public static EnterpriseStrategyWorkbookLookupsDto BuildWorkbookLookups() => new()
    {
        Owners = new[]
        {
            "Chief Executive Officer", "Chief Financial Officer", "Chief Commercial Officer", "Chief Operating Officer",
            "Chief Innovation Officer", "Chief Strategy Officer", "Chief Risk Officer", "Chief Transformation Officer",
            "Chief Sustainability Officer", "Chief Human Resources Officer", "Chief Customer Officer"
        },
        Priorities = new[] { "Critical", "High", "Medium", "Low" },
        ComplexityRiskScale = new[] { "Very High", "High", "Medium", "Low", "Critical", "Moderate" },
        LifecycleStatus = new[] { "Proposed", "Planned", "Approved", "In Progress", "Completed", "Cancelled" },
        GoalObjectiveTypes = new[]
        {
            "Growth", "Financial", "Market", "Operations", "Innovation", "Capability",
            "Risk", "Transformation", "ESG", "People", "Customer", "Portfolio"
        },
        EntityScopes = new[]
        {
            "Enterprise / BU / Market", "Enterprise / BU / Product", "Market / Segment / Account",
            "Plant / Function / Process", "Innovation Portfolio / Venture / Product", "Enterprise / Function",
            "Enterprise / Control Environment", "Enterprise / Program", "Enterprise / Supply Chain",
            "Enterprise / Function / Workforce", "Customer Journey / Channel / Region", "Enterprise / Portfolio / Entity"
        },
        UnitOfMeasure = new[]
        {
            "Percentage", "Currency", "Count", "Days", "Hours", "Minutes", "Ratio",
            "Index", "Score", "FTE", "Kg", "Liters", "Units", "Batches"
        },
        GoalMetricType = new[] { "%", "Sum", "Index", "Count", "Score", "Ratio", "%/Score" },
        ObjectiveMetricType = new[] { "%", "Sum", "Count", "Ratio", "Days", "Index", "Rank", "Score", "Hours/Days", "Count/Ratio", "Rate", "Hours", "%/Score", "%/Rate" },
        InitiativeMetricType = new[] { "%", "Sum", "Ratio", "Count", "Days" },
        ProjectMetricType = new[] { "%", "Sum", "Score", "Count", "Days", "Ratio" },
        GoalAggregation = new[] { "Managed", "Sum" },
        ConnectionAggregation = new[] { "Managed/Recalculated", "Sum" },
        ObjectiveTargetAggregation = new[] { "%", "Sum", "Count", "Ratio", "Days", "Index", "Rank", "Score", "Hours/Days", "Count/Ratio", "Rate", "Hours", "%/Score", "%/Rate" },
        WaveValues = new[] { "Wave 1" },
        MaturityValues = new[] { "Emerging", "Defined", "Ready", "In Flight", "Scaled", "Stabilized" },
        ProjectOwnerValues = new[] { "Program Manager" },
        ProjectSponsorValues = new[] { "Executive Sponsor" },
        ProjectStageValues = new[] { "Discovery", "Design", "Build", "Test", "Deploy", "Stabilize", "Close" },
        ProjectDeliveryValues = new[] { "Implementation" },
        ReadinessValues = new[] { "Not Started", "Ready", "In Progress", "Blocked", "At Risk", "Complete", "Planned" },
        Companies = Companies
    };
}
