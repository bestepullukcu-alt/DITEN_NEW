using Diten.WebUI.Config;
using Diten.WebUI.Models.EnterpriseStrategy;
using Diten.WebUI.Services.EnterpriseStrategy;
using Microsoft.Extensions.Configuration;
using Microsoft.AspNetCore.Mvc;

namespace Diten.WebUI.Controllers;

[Route("management-governance/enterprise-strategy-business-performance")]
public sealed class EnterpriseStrategyBusinessPerformanceController : Controller
{
    private readonly IEnterpriseStrategyFrontendAdapter _adapter;
    private readonly bool _isGoalHierarchyUiEnabled;

    public EnterpriseStrategyBusinessPerformanceController(IEnterpriseStrategyFrontendAdapter adapter, IConfiguration configuration)
    {
        _adapter = adapter;
        _isGoalHierarchyUiEnabled = configuration.GetValue<bool>("FeatureFlags:EnableGoalHierarchyUi", false);
    }

    [HttpGet("")]
    public IActionResult Overview() => View("Overview", BuildVm("Overview", "Overview", "Strategy shell and performance posture."));

    [HttpGet("goals")]
    public IActionResult Goals() => View("Goals", BuildVm("Goals", "Goals", string.Empty));

    [HttpGet("goals/hierarchy")]
    public IActionResult GoalHierarchy()
    {
        // Keep route and placeholder for future implementation, but hide from active UX until ready.
        if (!_isGoalHierarchyUiEnabled)
        {
            return RedirectToAction(nameof(Goals));
        }

        return View("GoalHierarchy", BuildVm("Goal Hierarchy", "Goals", "Hierarchy view of Goal -> Objective -> Initiative -> Project alignment."));
    }

    [HttpGet("goals/{goalId}")]
    public IActionResult GoalDetail(string goalId)
    {
        var baseModel = BuildVm("Goal Detail", "Goals", "Owned goal detail, metrics, evidence, and audit history.");
        var model = new EnterpriseStrategyPageViewModel
        {
            Title = baseModel.Title,
            Subtitle = baseModel.Subtitle,
            ActiveTab = baseModel.ActiveTab,
            Tabs = baseModel.Tabs,
            Goals = baseModel.Goals,
            Objectives = baseModel.Objectives,
            Connections = baseModel.Connections,
            InitiativeLinks = baseModel.InitiativeLinks,
            ProjectLinks = baseModel.ProjectLinks,
            MetricCards = baseModel.MetricCards,
            IsLoading = baseModel.IsLoading,
            HasError = baseModel.HasError,
            ErrorMessage = baseModel.ErrorMessage,
            AccessDenied = baseModel.AccessDenied,
            Breadcrumbs = new[] { "Management & Governance", "Enterprise Strategy & Business Performance", "Goals", goalId }
        };
        ViewData["GoalId"] = goalId;
        return View("GoalDetail", model);
    }

    [HttpGet("objectives")]
    public IActionResult Objectives() => View("Objectives", BuildVm("Objectives", "Objectives", "Objectives are system-of-record owned in this subdomain."));

    [HttpGet("objectives/alignment")]
    public IActionResult ObjectiveAlignment() => View("ObjectiveAlignment", BuildVm("Objective Alignment", "Objectives", "Objective-centric alignment and downstream coverage view."));

    [HttpGet("objectives/{objectiveId}")]
    public IActionResult ObjectiveDetail(string objectiveId)
    {
        var baseModel = BuildVm("Objective Detail", "Objectives", "Owned objective detail, alignment, traceability, and audit.");
        var model = new EnterpriseStrategyPageViewModel
        {
            Title = baseModel.Title,
            Subtitle = baseModel.Subtitle,
            ActiveTab = baseModel.ActiveTab,
            Tabs = baseModel.Tabs,
            Goals = baseModel.Goals,
            Objectives = baseModel.Objectives,
            Connections = baseModel.Connections,
            InitiativeLinks = baseModel.InitiativeLinks,
            ProjectLinks = baseModel.ProjectLinks,
            MetricCards = baseModel.MetricCards,
            IsLoading = baseModel.IsLoading,
            HasError = baseModel.HasError,
            ErrorMessage = baseModel.ErrorMessage,
            AccessDenied = baseModel.AccessDenied,
            Breadcrumbs = new[] { "Management & Governance", "Enterprise Strategy & Business Performance", "Objectives", objectiveId }
        };
        ViewData["ObjectiveId"] = objectiveId;
        return View("ObjectiveDetail", model);
    }

    [HttpGet("initiatives")]
    public IActionResult Initiatives() => View("Initiatives", BuildVm("Initiatives", "Initiatives", "Initiatives are orchestrated from PPM and enriched with strategy alignment."));

    [HttpGet("initiatives/{initiativeId}")]
    public IActionResult InitiativeDetail(string initiativeId)
    {
        var baseModel = BuildVm("Initiative Detail", "Initiatives", "Initiative orchestration detail from PPM with local strategy metadata.");
        var model = new EnterpriseStrategyPageViewModel
        {
            Title = baseModel.Title,
            Subtitle = baseModel.Subtitle,
            ActiveTab = baseModel.ActiveTab,
            Tabs = baseModel.Tabs,
            Goals = baseModel.Goals,
            Objectives = baseModel.Objectives,
            Connections = baseModel.Connections,
            InitiativeLinks = baseModel.InitiativeLinks,
            ProjectLinks = baseModel.ProjectLinks,
            MetricCards = baseModel.MetricCards,
            IsLoading = baseModel.IsLoading,
            HasError = baseModel.HasError,
            ErrorMessage = baseModel.ErrorMessage,
            AccessDenied = baseModel.AccessDenied,
            Breadcrumbs = new[] { "Management & Governance", "Enterprise Strategy & Business Performance", "Initiatives", initiativeId }
        };
        ViewData["InitiativeId"] = initiativeId;
        return View("InitiativeDetail", model);
    }

    [HttpGet("projects")]
    public IActionResult Projects() => View("Projects", BuildVm("Projects", "Projects", "Projects are orchestrated from PPM and enriched with strategy traceability metadata."));

    [HttpGet("projects/{projectId}")]
    public IActionResult ProjectDetail(string projectId)
    {
        var baseModel = BuildVm("Project Detail", "Projects", "Project orchestration detail from PPM with local strategy traceability metadata.");
        var model = new EnterpriseStrategyPageViewModel
        {
            Title = baseModel.Title,
            Subtitle = baseModel.Subtitle,
            ActiveTab = baseModel.ActiveTab,
            Tabs = baseModel.Tabs,
            Goals = baseModel.Goals,
            Objectives = baseModel.Objectives,
            Connections = baseModel.Connections,
            InitiativeLinks = baseModel.InitiativeLinks,
            ProjectLinks = baseModel.ProjectLinks,
            MetricCards = baseModel.MetricCards,
            IsLoading = baseModel.IsLoading,
            HasError = baseModel.HasError,
            ErrorMessage = baseModel.ErrorMessage,
            AccessDenied = baseModel.AccessDenied,
            Breadcrumbs = new[] { "Management & Governance", "Enterprise Strategy & Business Performance", "Projects", projectId }
        };
        ViewData["ProjectId"] = projectId;
        return View("ProjectDetail", model);
    }

    [HttpGet("planning")]
    public IActionResult Planning() => RedirectToAction(nameof(PlanningCycles));

    [HttpGet("planning/cycles")]
    public IActionResult PlanningCycles() => View("PlanningCycles", BuildPlanningVm("Planning & Periods", "Planning", "MVP planning-cycle and strategy-period management with local ES&BP lookups."));

    [HttpGet("planning/cycles/{cycleId}")]
    public IActionResult PlanningCycleDetail(string cycleId)
    {
        var baseModel = BuildVm("Planning & Periods", "Planning", "Planning cycle metadata and linked strategy periods.");
        ViewData["PlanningCycleId"] = cycleId;
        return View("PlanningCycleDetail", baseModel);
    }

    [HttpGet("planning/strategy-periods")]
    public IActionResult StrategyPeriods() => View("StrategyPeriods", BuildPlanningVm("Planning & Periods", "Planning", "MVP strategy-period management scoped to planning cycles."));

    [HttpGet("planning/strategy-periods/{periodId}")]
    public IActionResult StrategyPeriodDetail(string periodId)
    {
        var baseModel = BuildVm("Planning & Periods", "Planning", "Strategy period metadata, status, and lightweight usage context.");
        ViewData["StrategyPeriodId"] = periodId;
        return View("StrategyPeriodDetail", baseModel);
    }

    [HttpGet("connections")]
    public IActionResult Connections() => View("Connections", BuildVm("Strategy Alignment Register", "Connections", "Lineage and strategy connections are owned in this subdomain."));

    [HttpGet("library/catalog")]
    public IActionResult LibraryCatalog() => View("StrategyLibraryCatalog", BuildVm("Strategy Library Catalog", "Library", "Reusable strategy templates and blueprint packs."));

    [HttpGet("library/projects")]
    public IActionResult LibraryProjects() => View("StrategyLibraryProjects", BuildVm("Projects Library", "Library", "Published project templates, metrics, and lineage to goals/objectives/initiatives."));

    [HttpGet("library/blueprints/{id}")]
    public IActionResult LibraryBlueprintDetail(string id)
    {
        ViewData["BlueprintId"] = id;
        return View("StrategyLibraryBlueprintDetail", BuildVm("Blueprint Detail", "Library", "Reusable hierarchy blueprint preview with versioned governance metadata."));
    }

    [HttpGet("library/instantiate")]
    public IActionResult LibraryInstantiateWizard()
    {
        ViewData["SourceType"] = Request.Query["sourceType"].ToString();
        ViewData["SourceId"] = Request.Query["sourceId"].ToString();
        return View("StrategyLibraryInstantiateWizard", BuildVm("Instantiate to Live", "Library", "Controlled creation of live runtime records from published templates and blueprint packs."));
    }

    [HttpGet("library/import")]
    public IActionResult LibraryImportWorkbench() => View("StrategyLibraryImportWorkbench", BuildVm("Import & Mapping Workbench", "Library", "Workbook import normalization and template ingestion controls."));

    [HttpGet("library/governance")]
    public IActionResult LibraryGovernance() => View("StrategyLibraryGovernance", BuildVm("Library Governance", "Library", "Template lifecycle review, publish, retire, and version controls."));

    [HttpGet("library/usage")]
    public IActionResult LibraryUsageAnalytics() => View("StrategyLibraryUsage", BuildVm("Library Usage Analytics", "Library", "Template and blueprint utilization summary."));

    [HttpGet("kpis")]
    public IActionResult KpiCatalog() => View("KpiCatalog", BuildVm("KPI Catalog", "Kpis", "Central strategic KPI register and scorecard metric definitions."));

    [HttpGet("kpis/library")]
    public IActionResult KpiLibraryCatalog() => View("KpiLibraryCatalog", BuildVm("KPI Library Catalog", "Kpis", "Reusable governed KPI template library."));

    [HttpGet("kpis/library/templates/{id}")]
    public IActionResult KpiTemplateDetail(string id)
    {
        ViewData["KpiTemplateId"] = id;
        return View("KpiTemplateDetail", BuildVm("KPI Template Detail", "Kpis", "Template definition and governance metadata."));
    }

    [HttpGet("kpis/threshold-models")]
    public IActionResult KpiThresholdModels() => View("KpiThresholdModels", BuildVm("Threshold Models", "Kpis", "Governed KPI threshold profiles."));

    [HttpGet("kpis/scorecard-packs")]
    public IActionResult KpiScorecardPacks() => View("KpiScorecardPacks", BuildVm("Scorecard Packs", "Kpis", "Reusable KPI scorecard pack definitions."));

    [HttpGet("kpis/scorecard-packs/{id}")]
    public IActionResult KpiScorecardPackDetail(string id)
    {
        ViewData["ScorecardPackId"] = id;
        return View("KpiScorecardPackDetail", BuildVm("Scorecard Pack Detail", "Kpis", "Pack composition and governance metadata."));
    }

    [HttpGet("kpis/governance")]
    public IActionResult KpiGovernance() => View("KpiGovernance", BuildVm("KPI Governance", "Kpis", "Lifecycle governance, quality exceptions, and audit visibility."));

    [HttpGet("kpis/new")]
    public IActionResult KpiCreate() => View("KpiEditor", BuildVm("Create KPI", "Kpis", "Create KPI definition with measurement, ownership, and governance metadata."));

    [HttpGet("kpis/{kpiId}")]
    public IActionResult KpiDetail(string kpiId)
    {
        var baseModel = BuildVm("KPI Detail", "Kpis", "KPI definition, usage context, and governance traceability.");
        ViewData["KpiId"] = kpiId;
        return View("KpiDetail", baseModel);
    }

    [HttpGet("kpis/{kpiId}/edit")]
    public IActionResult KpiEdit(string kpiId)
    {
        var baseModel = BuildVm("Edit KPI", "Kpis", "Update KPI definition and ownership metadata.");
        ViewData["KpiId"] = kpiId;
        return View("KpiEditor", baseModel);
    }

    [HttpGet("kpis/ownership")]
    public IActionResult KpiOwnership() => View("KpiOwnership", BuildVm("Metric Ownership", "Kpis", "Ownership accountability and stewardship coverage for KPIs."));

    [HttpGet("kpis/scorecard")]
    public IActionResult KpiScorecard() => View("KpiScorecard", BuildVm("Scorecard Dashboard", "Kpis", "Executive KPI monitoring and strategic scorecard rollup."));

    [HttpGet("cascade/builder")]
    public IActionResult CascadeBuilder() => View("CascadeBuilder", BuildVm("Cascade Builder", "Cascade", "Top-down strategic target cascade to objective execution layers."));

    [HttpGet("cascade/target-allocation")]
    public IActionResult TargetAllocation() => View("TargetAllocation", BuildVm("Target Allocation", "Cascade", "Allocate parent-level targets across objectives and companies."));

    [HttpGet("cascade/consolidation")]
    public IActionResult ConsolidationView() => View("ConsolidationView", BuildVm("Consolidation View", "Cascade", "Bottom-up consolidation of objective and company performance."));

    [HttpGet("cascade/variance")]
    public IActionResult VarianceAnalysis() => View("VarianceAnalysis", BuildVm("Variance Analysis", "Cascade", "Variance diagnostics across goals, objectives, and KPI scorecards."));

    [HttpGet("reviews/calendar")]
    public IActionResult ReviewCalendar() => View("ReviewCalendar", BuildVm("Review Calendar", "Reviews", "Strategic review cadence, ownership, and session readiness."));

    [HttpGet("reviews/pack")]
    public IActionResult ReviewPack() => View("ReviewPack", BuildVm("Review Pack", "Reviews", "Structured strategic review pack with scorecard and cascade highlights."));

    [HttpGet("reviews/decisions")]
    public IActionResult DecisionsActions() => View("DecisionsActions", BuildVm("Decisions & Actions", "Reviews", "Track strategic decisions and follow-up action closure."));

    [HttpGet("reviews/history")]
    public IActionResult ReviewHistory() => View("ReviewHistory", BuildVm("Review History", "Reviews", "Historical review trail with decisions and closure outcomes."));

    [HttpGet("connections/gaps")]
    public IActionResult ConnectionsGaps() => View("ConnectionsGap", BuildVm("Strategy Alignment Register - Gap View", "Connections", "Operational remediation view for alignment and planning gaps."));

    [HttpGet("connections/lineage")]
    public IActionResult ConnectionsLineage() => View("ConnectionsLineage", BuildVm("Strategy Alignment Register - Lineage View", "Connections", "Focused upstream/downstream lineage context for selected alignment rows."));

    [HttpGet("connections/graph")]
    public IActionResult ConnectionsGraph() => View("ConnectionsGraph", BuildVm("Strategy Alignment Register - Graph View", "Connections", "Secondary exploratory graph view for strategy linkage."));

    private EnterpriseStrategyPageViewModel BuildVm(string title, string activeTab, string subtitle)
    {
        var goals = _adapter.UseGoals();
        var objectives = _adapter.UseObjectives();
        var connections = _adapter.UseConnections();
        var initiativeLinks = _adapter.UseInitiativeLinks();
        var projectLinks = _adapter.UseProjectLinks();

        return new EnterpriseStrategyPageViewModel
        {
            Title = title,
            Subtitle = subtitle,
            ActiveTab = activeTab.ToLowerInvariant(),
            Breadcrumbs = new[] { "Management & Governance", "Enterprise Strategy & Business Performance", title },
            Tabs = EnterpriseStrategyRegistry.Tabs,
            Goals = goals,
            Objectives = objectives,
            Connections = connections,
            InitiativeLinks = initiativeLinks,
            ProjectLinks = projectLinks,
            MetricCards = BuildMetricCards(activeTab, goals, objectives, connections, initiativeLinks, projectLinks),
            IsLoading = false,
            HasError = false,
            AccessDenied = false
        };
    }

    private EnterpriseStrategyPageViewModel BuildPlanningVm(string title, string activeTab, string subtitle)
    {
        var vm = BuildVm(title, activeTab, subtitle);
        return new EnterpriseStrategyPageViewModel
        {
            Title = vm.Title,
            Subtitle = vm.Subtitle,
            ActiveTab = vm.ActiveTab,
            Breadcrumbs = vm.Breadcrumbs,
            Tabs = vm.Tabs,
            Goals = vm.Goals,
            Objectives = vm.Objectives,
            Connections = vm.Connections,
            InitiativeLinks = vm.InitiativeLinks,
            ProjectLinks = vm.ProjectLinks,
            MetricCards = Array.Empty<StrategyMetricSummaryCard>(),
            IsLoading = vm.IsLoading,
            HasError = vm.HasError,
            ErrorMessage = vm.ErrorMessage,
            AccessDenied = vm.AccessDenied
        };
    }

    private static IReadOnlyList<StrategyMetricSummaryCard> BuildMetricCards(
        string activeTab,
        IReadOnlyList<Goal> goals,
        IReadOnlyList<Objective> objectives,
        IReadOnlyList<StrategyConnection> connections,
        IReadOnlyList<InitiativeStrategyLinkView> initiativeLinks,
        IReadOnlyList<ProjectStrategyLinkView> projectLinks)
    {
        var activeGoals = CountByStatus(goals.Select(g => g.Status), "Active");
        var draftGoals = CountByStatus(goals.Select(g => g.Status), "Draft");
        var goalMetrics = goals.Sum(g => g.Metrics?.Count ?? 0);

        var activeObjectives = CountByStatus(objectives.Select(o => o.Status), "Active");
        var draftObjectives = CountByStatus(objectives.Select(o => o.Status), "Draft");
        var objectiveMetrics = objectives.Sum(o => o.Metrics?.Count ?? 0);

        var activeConnections = CountByStatus(connections.Select(c => c.Status), "Active");
        var draftConnections = CountByStatus(connections.Select(c => c.Status), "Draft");
        var explicitCompanyScope = connections.Count(c => string.Equals(c.CompanyScopeMode, "Explicit", StringComparison.OrdinalIgnoreCase));

        var initiativeUnderReview = initiativeLinks.Count(i => string.Equals(i.TraceabilityStatus, "Under Review", StringComparison.OrdinalIgnoreCase));
        var projectBlocked = projectLinks.Count(p => string.Equals(p.TraceabilityStatus, "Blocked", StringComparison.OrdinalIgnoreCase));

        var tab = (activeTab ?? string.Empty).Trim().ToLowerInvariant();
        return tab switch
        {
            "goals" => new[]
            {
                Card("Active Goals", activeGoals, $"{draftGoals} draft"),
                Card("Draft Goals", draftGoals, $"{goalMetrics} linked metrics"),
                Card("Goal Metrics", goalMetrics, "goal-level snapshot")
            },
            "objectives" => new[]
            {
                Card("Active Objectives", activeObjectives, $"{draftObjectives} draft"),
                Card("Draft Objectives", draftObjectives, $"{objectiveMetrics} linked metrics"),
                Card("Objective Metrics", objectiveMetrics, "objective-level snapshot")
            },
            "initiatives" => new[]
            {
                Card("Linked Initiatives", initiativeLinks.Count, $"{initiativeUnderReview} under review"),
                Card("Under Review", initiativeUnderReview, "traceability status"),
                Card("Mapped Connections", activeConnections, "active lineage rows")
            },
            "projects" => new[]
            {
                Card("Linked Projects", projectLinks.Count, $"{projectBlocked} blocked"),
                Card("Blocked Projects", projectBlocked, "traceability status"),
                Card("Mapped Connections", activeConnections, "active lineage rows")
            },
            "connections" => new[]
            {
                Card("Active Connections", activeConnections, $"{draftConnections} draft"),
                Card("Explicit Scope Rows", explicitCompanyScope, "company-scope mode"),
                Card("Total Connections", connections.Count, "lineage register")
            },
            "kpis" => new[]
            {
                Card("Goal Metrics", goalMetrics, "goal definitions"),
                Card("Objective Metrics", objectiveMetrics, "objective definitions"),
                Card("Total Metrics", goalMetrics + objectiveMetrics, "catalog footprint")
            },
            "cascade" => new[]
            {
                Card("Active Goals", activeGoals, "cascade sources"),
                Card("Active Objectives", activeObjectives, "allocation targets"),
                Card("Active Connections", activeConnections, "roll-up links")
            },
            "reviews" => new[]
            {
                Card("Items Under Review", initiativeUnderReview + projectBlocked, "traceability workload"),
                Card("Decision References", CountDecisionReferences(goals, objectives, connections), "governance evidence"),
                Card("Active Connections", activeConnections, "reviewable lineage")
            },
            "library" => new[]
            {
                Card("Goal Templates", goals.Count, "mock library sources"),
                Card("Objective Templates", objectives.Count, "mock library sources"),
                Card("Blueprint Coverage", Math.Min(goals.Count + objectives.Count, 99), "sample footprint")
            },
            _ => new[]
            {
                Card("Goals", goals.Count, $"{activeGoals} active"),
                Card("Objectives", objectives.Count, $"{activeObjectives} active"),
                Card("Connections", connections.Count, $"{activeConnections} active")
            }
        };
    }

    private static int CountByStatus(IEnumerable<string?> statuses, string status) =>
        statuses.Count(s => string.Equals(s, status, StringComparison.OrdinalIgnoreCase));

    private static int CountDecisionReferences(
        IReadOnlyList<Goal> goals,
        IReadOnlyList<Objective> objectives,
        IReadOnlyList<StrategyConnection> connections)
    {
        var goalDecisions = goals.Count(g => !string.IsNullOrWhiteSpace(g.DecisionReference));
        var objectiveDecisions = objectives.Count(o => !string.IsNullOrWhiteSpace(o.DecisionReference));
        var connectionDecisions = connections.Count(c => !string.IsNullOrWhiteSpace(c.DecisionReferencesJson) && c.DecisionReferencesJson != "[]");
        return goalDecisions + objectiveDecisions + connectionDecisions;
    }

    private static StrategyMetricSummaryCard Card(string label, int value, string trend) =>
        new()
        {
            Label = label,
            Value = value.ToString(),
            Trend = trend
        };
}
