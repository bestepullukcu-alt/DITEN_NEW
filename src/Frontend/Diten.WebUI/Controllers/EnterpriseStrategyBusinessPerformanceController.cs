using Diten.WebUI.Config;
using Diten.WebUI.Models.EnterpriseStrategy;
using Diten.WebUI.Services.EnterpriseStrategy;
using Microsoft.AspNetCore.Mvc;

namespace Diten.WebUI.Controllers;

[Route("management-governance/enterprise-strategy-business-performance")]
public sealed class EnterpriseStrategyBusinessPerformanceController : Controller
{
    private readonly IEnterpriseStrategyFrontendAdapter _adapter;

    public EnterpriseStrategyBusinessPerformanceController(IEnterpriseStrategyFrontendAdapter adapter)
    {
        _adapter = adapter;
    }

    [HttpGet("")]
    public IActionResult Overview() => View("Overview", BuildVm("Overview", "Overview", "Strategy shell and performance posture."));

    [HttpGet("goals")]
    public IActionResult Goals() => View("Goals", BuildVm("Goals", "Goals", "Goals are system-of-record owned in this subdomain."));

    [HttpGet("goals/hierarchy")]
    public IActionResult GoalHierarchy() => View("GoalHierarchy", BuildVm("Goal Hierarchy", "Goals", "Hierarchy view of Goal -> Objective -> Initiative -> Project alignment."));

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
        return new EnterpriseStrategyPageViewModel
        {
            Title = title,
            Subtitle = subtitle,
            ActiveTab = activeTab.ToLowerInvariant(),
            Breadcrumbs = new[] { "Management & Governance", "Enterprise Strategy & Business Performance", title },
            Tabs = EnterpriseStrategyRegistry.Tabs,
            Goals = _adapter.UseGoals(),
            Objectives = _adapter.UseObjectives(),
            Connections = _adapter.UseConnections(),
            InitiativeLinks = _adapter.UseInitiativeLinks(),
            ProjectLinks = _adapter.UseProjectLinks(),
            MetricCards = _adapter.UseMetricCards(),
            IsLoading = false,
            HasError = false,
            AccessDenied = false
        };
    }
}
