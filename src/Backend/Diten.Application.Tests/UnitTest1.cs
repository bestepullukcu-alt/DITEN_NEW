using Diten.Application.Dtos.EnterpriseStrategy;
using Diten.Application.EnterpriseStrategy.Adapters.Ppm;
using Diten.Application.EnterpriseStrategy.Repositories;
using Diten.Application.EnterpriseStrategy.Services;
using Diten.Application.EnterpriseStrategy.Shared;
using Diten.Domain.Aggregates.EnterpriseStrategy;
using System.Linq;
using System.Security.Claims;

namespace Diten.Application.Tests;

public sealed class EnterpriseStrategyModuleTests
{
    [Fact]
    public async Task DuplicateId_Rejected_For_Goal_Create()
    {
        var goals = new InMemoryGoalRepository(new GoalAggregate { Id = "goal-1", Name = "Existing" });
        var service = BuildGoalService(goals);

        var result = await service.CreateAsync(new GoalDto
        {
            Id = "goal-1",
            Name = "Duplicate attempt",
            Category = "Growth",
            OwnerId = "usr-ceo",
            Owner = "Chief Executive Officer",
            Status = "Draft",
            Priority = "Medium",
            Statement = "Duplicate id validation",
            PlanningHorizonStart = new DateTime(2027, 1, 1),
            PlanningHorizonEnd = new DateTime(2028, 12, 31),
            ScopeMode = "Enterprise"
        }, "tester", "corr");

        Assert.False(result.IsSuccess);
        Assert.Equal(EnterpriseStrategyErrorCodes.Conflict, result.ErrorCode);
    }

    [Fact]
    public async Task Activation_Rules_Enforced_For_Goal()
    {
        var service = BuildGoalService(new InMemoryGoalRepository());
        var result = await service.CreateAsync(new GoalDto
        {
            Id = "goal-2",
            Name = "Goal",
            OwnerId = "usr-ceo",
            Owner = "Chief Executive Officer",
            Status = "Active",
            Priority = "Medium",
            Statement = "Activation rule test",
            PlanningHorizonStart = new DateTime(2027, 1, 1),
            PlanningHorizonEnd = new DateTime(2028, 12, 31),
            ScopeMode = "Enterprise"
        }, "tester", "corr");

        Assert.False(result.IsSuccess);
        Assert.Equal(EnterpriseStrategyErrorCodes.ValidationError, result.ErrorCode);
        Assert.True(result.Errors.ContainsKey("category"));
    }

    [Fact]
    public async Task End_Year_Before_Start_Year_Is_Rejected()
    {
        var service = BuildGoalService(new InMemoryGoalRepository());
        var result = await service.CreateAsync(new GoalDto
        {
            Name = "Planning Validation",
            Category = "Growth",
            OwnerId = "usr-ceo",
            Owner = "Chief Executive Officer",
            Status = "Draft",
            Priority = "Medium",
            Statement = "Testing date validation",
            PlanningHorizonStart = new DateTime(2030, 1, 1),
            PlanningHorizonEnd = new DateTime(2029, 12, 31),
            ScopeMode = "Enterprise"
        }, "tester", "corr");

        Assert.False(result.IsSuccess);
        Assert.Equal(EnterpriseStrategyErrorCodes.ValidationError, result.ErrorCode);
        Assert.True(result.Errors.ContainsKey("planning.endYear"));
    }

    [Fact]
    public async Task Enterprise_Scope_With_Companies_Is_Rejected()
    {
        var service = BuildGoalService(new InMemoryGoalRepository());
        var result = await service.CreateAsync(new GoalDto
        {
            Name = "Scope Validation",
            Category = "Growth",
            OwnerId = "usr-ceo",
            Owner = "Chief Executive Officer",
            Status = "Draft",
            Priority = "Medium",
            Statement = "Testing enterprise scope",
            PlanningHorizonStart = new DateTime(2027, 1, 1),
            PlanningHorizonEnd = new DateTime(2029, 12, 31),
            ScopeMode = "Enterprise",
            PrimaryCompanyId = "cmp-001",
            ApplicableCompanyIds = new() { "cmp-001" }
        }, "tester", "corr");

        Assert.False(result.IsSuccess);
        Assert.Equal(EnterpriseStrategyErrorCodes.ValidationError, result.ErrorCode);
        Assert.True(result.Errors.ContainsKey("companyScope.primaryCompanyId"));
    }

    [Fact]
    public void Repeated_Row_Normalization_Builds_Single_Goal_With_Metrics()
    {
        var normalization = new EnterpriseStrategyNormalizationService();
        var rows = new[]
        {
            new WorkbookGoalRowDto { GoalId = "goal-3", Name = "A", Category = "Growth", Owner = "Owner", MetricId = "m1", MetricName = "Revenue", MetricBaseline = 10, MetricTarget = 20 },
            new WorkbookGoalRowDto { GoalId = "goal-3", Name = "A", Category = "Growth", Owner = "Owner", MetricId = "m2", MetricName = "Margin", MetricBaseline = 1, MetricTarget = 3 },
            new WorkbookGoalRowDto { GoalId = "goal-3", Name = "A", Category = "Growth", Owner = "Owner", MetricId = "m1", MetricName = "Revenue", MetricBaseline = 10, MetricTarget = 20 }
        };

        var goal = normalization.NormalizeGoalRows(rows);

        Assert.Equal("goal-3", goal.Id);
        Assert.Equal(2, goal.Metrics.Count);
    }

    [Fact]
    public async Task Goal_Summary_Query_Returns_Downstream_Counts()
    {
        var goals = new InMemoryGoalRepository(new GoalAggregate { Id = "goal-4", Name = "Goal 4", Metrics = new() { new GoalMetric { Id = "m1" } } });
        var objectives = new InMemoryObjectiveRepository(new ObjectiveAggregate { Id = "obj-1", ParentGoalId = "goal-4", Status = "Active" });
        var initiative = new InMemoryInitiativeLinkRepository(new InitiativeStrategyLinkAggregate { Id = "i-1", ParentGoalId = "goal-4", InitiativeId = "init-1" });
        var project = new InMemoryProjectLinkRepository(new ProjectStrategyLinkAggregate { Id = "p-1", ParentGoalId = "goal-4", ProjectId = "prj-1" });
        var service = new GoalService(goals, objectives, initiative, project, new InMemoryStrategyPeriodRepository(), new NoOpEnterpriseStrategyAuditSink());

        var result = await service.GetSummaryAsync("goal-4");

        Assert.True(result.IsSuccess);
        Assert.Equal(1, result.Value!.MetricsCount);
        Assert.Equal(1, result.Value!.ChildObjectivesSummary.TotalObjectives);
        Assert.Equal(1, result.Value!.LinkedInitiativesCount);
        Assert.Equal(1, result.Value!.LinkedProjectsCount);
    }

    [Fact]
    public async Task Rbac_Enforcement_Uses_Permission_Claims()
    {
        var service = new DefaultEnterpriseStrategyAuthorizationService();
        var identity = new ClaimsIdentity(new[] { new Claim("permission", "strategy.goal.view") }, "test");
        var principal = new ClaimsPrincipal(identity);

        var allowed = await service.HasPermissionAsync("strategy.goal.view", principal);
        var denied = await service.HasPermissionAsync("strategy.goal.edit", principal);

        Assert.True(allowed);
        Assert.False(denied);
    }

    [Fact]
    public async Task Rbac_Enforcement_Denies_Unauthenticated_Principal()
    {
        var service = new DefaultEnterpriseStrategyAuthorizationService();
        var principal = new ClaimsPrincipal(new ClaimsIdentity());
        var allowed = await service.HasPermissionAsync(EnterpriseStrategyPermissions.GoalView, principal);
        Assert.False(allowed);
    }

    [Fact]
    public async Task Initiative_Duplicate_Alignment_Rejected()
    {
        var goals = new InMemoryGoalRepository(new GoalAggregate
        {
            Id = "goal-1",
            Name = "G1",
            Category = "Growth",
            OwnerId = "usr-ceo",
            Owner = "Chief Executive Officer",
            Status = "Draft",
            Priority = "Medium",
            Statement = "Fixture goal",
            PlanningHorizonStart = new DateTime(2027, 1, 1),
            PlanningHorizonEnd = new DateTime(2028, 12, 31),
            ScopeMode = "Enterprise"
        });
        var objectives = new InMemoryObjectiveRepository(new ObjectiveAggregate { Id = "obj-1", ParentGoalId = "goal-1", Name = "O1" });
        var links = new InMemoryInitiativeLinkRepository(new InitiativeStrategyLinkAggregate { Id = "lnk-1", InitiativeId = "init-001", ParentObjectiveId = "obj-1", ParentGoalId = "goal-1" });
        var service = new InitiativeOrchestrationService(new MockPpmInitiativeReadAdapter(), new InMemoryPpmInitiativeCacheRepository(), links, new InMemoryProjectLinkRepository(), objectives, goals, new NoOpEnterpriseStrategyAuditSink());

        var result = await service.UpsertStrategyLinkAsync("init-002", new InitiativeStrategyLinkViewDto
        {
            InitiativeId = "init-002",
            ParentObjectiveId = "obj-1",
            StrategyLinkStatus = "Linked",
            SponsoringCompanyId = "cmp-001"
        }, 0, "tester", "corr");

        Assert.False(result.IsSuccess);
        Assert.Equal(EnterpriseStrategyErrorCodes.Conflict, result.ErrorCode);
    }

    [Fact]
    public async Task Initiative_Objective_Validation_Enforced()
    {
        var service = new InitiativeOrchestrationService(new MockPpmInitiativeReadAdapter(), new InMemoryPpmInitiativeCacheRepository(), new InMemoryInitiativeLinkRepository(), new InMemoryProjectLinkRepository(), new InMemoryObjectiveRepository(), new InMemoryGoalRepository(), new NoOpEnterpriseStrategyAuditSink());
        var result = await service.UpsertStrategyLinkAsync("init-001", new InitiativeStrategyLinkViewDto { InitiativeId = "init-001", ParentObjectiveId = "missing-obj", StrategyLinkStatus = "Linked" }, 0, "tester", "corr");
        Assert.False(result.IsSuccess);
        Assert.Equal(EnterpriseStrategyErrorCodes.ValidationError, result.ErrorCode);
    }

    [Fact]
    public async Task Adapter_Mapping_And_Sync_Failure_Handled()
    {
        var failingAdapter = new ThrowingPpmInitiativeReadAdapter();
        var service = new InitiativeOrchestrationService(failingAdapter, new InMemoryPpmInitiativeCacheRepository(), new InMemoryInitiativeLinkRepository(), new InMemoryProjectLinkRepository(), new InMemoryObjectiveRepository(), new InMemoryGoalRepository(), new NoOpEnterpriseStrategyAuditSink());
        var sync = await service.SyncAsync("corr-1", "tester");
        Assert.False(sync.IsSuccess);
        Assert.Equal(EnterpriseStrategyErrorCodes.DependencyUnavailable, sync.ErrorCode);
    }

    [Fact]
    public async Task Project_Orchestration_Only_Boundary_Enforced()
    {
        var goals = new InMemoryGoalRepository(new GoalAggregate
        {
            Id = "goal-1",
            Name = "G1",
            Category = "Growth",
            OwnerId = "usr-ceo",
            Owner = "Chief Executive Officer",
            Status = "Draft",
            Priority = "Medium",
            Statement = "Fixture goal",
            PlanningHorizonStart = new DateTime(2027, 1, 1),
            PlanningHorizonEnd = new DateTime(2028, 12, 31),
            ScopeMode = "Enterprise"
        });
        var objectives = new InMemoryObjectiveRepository(new ObjectiveAggregate { Id = "obj-1", ParentGoalId = "goal-1", Name = "O1" });
        var initiatives = new InMemoryInitiativeLinkRepository(new InitiativeStrategyLinkAggregate
        {
            Id = "lnk-i",
            InitiativeId = "init-001",
            ParentObjectiveId = "obj-1",
            ParentGoalId = "goal-1",
            StrategyLinkStatus = "Linked"
        });
        var projects = new InMemoryProjectLinkRepository();
        var service = new ProjectOrchestrationService(new MockPpmProjectReadAdapter(), new InMemoryPpmProjectCacheRepository(), projects, initiatives, objectives, new NoOpEnterpriseStrategyAuditSink());
        var result = await service.UpsertStrategyLinkAsync("prj-001", new ProjectStrategyLinkViewDto
        {
            ProjectId = "prj-001",
            ParentInitiativeId = "missing-init",
            StrategyLinkStatus = "Linked"
        }, 0, "tester", "corr");
        Assert.False(result.IsSuccess);
        Assert.Equal(EnterpriseStrategyErrorCodes.ValidationError, result.ErrorCode);
    }

    [Fact]
    public async Task Initiative_Stale_Write_Rejected()
    {
        var goals = new InMemoryGoalRepository(new GoalAggregate
        {
            Id = "goal-1",
            Name = "G1",
            Category = "Growth",
            OwnerId = "usr-ceo",
            Owner = "Chief Executive Officer",
            Status = "Draft",
            Priority = "Medium",
            Statement = "Fixture goal",
            PlanningHorizonStart = new DateTime(2027, 1, 1),
            PlanningHorizonEnd = new DateTime(2028, 12, 31),
            ScopeMode = "Enterprise"
        });
        var objectives = new InMemoryObjectiveRepository(new ObjectiveAggregate { Id = "obj-1", ParentGoalId = "goal-1", Name = "O1" });
        var links = new InMemoryInitiativeLinkRepository(new InitiativeStrategyLinkAggregate
        {
            Id = "lnk-1",
            InitiativeId = "init-001",
            ParentObjectiveId = "obj-1",
            ParentGoalId = "goal-1",
            Version = 2,
            StrategyLinkStatus = "Linked"
        });
        var service = new InitiativeOrchestrationService(new MockPpmInitiativeReadAdapter(), new InMemoryPpmInitiativeCacheRepository(), links, new InMemoryProjectLinkRepository(), objectives, goals, new NoOpEnterpriseStrategyAuditSink());

        var result = await service.UpsertStrategyLinkAsync("init-001", new InitiativeStrategyLinkViewDto
        {
            InitiativeId = "init-001",
            ParentObjectiveId = "obj-1",
            StrategyLinkStatus = "Linked",
            Version = 1,
            SponsoringCompanyId = "cmp-001"
        }, expectedVersion: 1, actor: "tester", correlationId: "corr");

        Assert.False(result.IsSuccess);
        Assert.Equal(EnterpriseStrategyErrorCodes.StaleVersion, result.ErrorCode);
    }

    [Fact]
    public async Task Connection_Graph_Validation_Rejects_Cycle()
    {
        var goals = new InMemoryGoalRepository(new GoalAggregate
        {
            Id = "goal-1",
            Name = "G1",
            Category = "Growth",
            OwnerId = "usr-ceo",
            Owner = "Chief Executive Officer",
            Status = "Draft",
            Priority = "Medium",
            Statement = "Fixture goal",
            PlanningHorizonStart = new DateTime(2027, 1, 1),
            PlanningHorizonEnd = new DateTime(2028, 12, 31),
            ScopeMode = "Enterprise"
        });
        var objectives = new InMemoryObjectiveRepository(new ObjectiveAggregate { Id = "obj-1", ParentGoalId = "goal-1", Name = "O1" });
        var connections = new InMemoryConnectionRepository(
            new StrategyConnectionAggregate { Id = "c1", FromType = "Goal", FromId = "goal-1", ToType = "Objective", ToId = "obj-1", Status = "Active" },
            new StrategyConnectionAggregate { Id = "c2", FromType = "Objective", FromId = "obj-1", ToType = "Goal", ToId = "goal-1", Status = "Active" }
        );
        var service = new ConnectionService(connections, goals, objectives, new NoOpEnterpriseStrategyAuditSink());
        var result = await service.ValidateGraphAsync();
        Assert.False(result.IsSuccess);
        Assert.Equal(EnterpriseStrategyErrorCodes.ValidationError, result.ErrorCode);
    }

    [Fact]
    public async Task Ppm_Adapter_Contract_Exposes_Required_Fields()
    {
        var adapter = new MockPpmProjectReadAdapter();
        var rows = await adapter.ListAsync(1, 10);
        var first = rows.First();
        Assert.False(string.IsNullOrWhiteSpace(first.ProjectId));
        Assert.False(string.IsNullOrWhiteSpace(first.ProjectName));
        Assert.False(string.IsNullOrWhiteSpace(first.SourceSystem));
    }

    [Fact]
    public async Task EndToEnd_Lineage_Flow_Covers_Goal_To_Project()
    {
        var goals = new InMemoryGoalRepository();
        var objectives = new InMemoryObjectiveRepository();
        var initiativeLinks = new InMemoryInitiativeLinkRepository();
        var projectLinks = new InMemoryProjectLinkRepository();
        var connections = new InMemoryConnectionRepository();
        var audit = new NoOpEnterpriseStrategyAuditSink();

        var strategyPeriods = new InMemoryStrategyPeriodRepository();
        var goalService = new GoalService(goals, objectives, initiativeLinks, projectLinks, strategyPeriods, audit);
        var objectiveService = new ObjectiveService(objectives, goals, strategyPeriods, initiativeLinks, projectLinks, audit);
        var connectionService = new ConnectionService(connections, goals, objectives, audit);
        var initiativeService = new InitiativeOrchestrationService(new MockPpmInitiativeReadAdapter(), new InMemoryPpmInitiativeCacheRepository(), initiativeLinks, projectLinks, objectives, goals, audit);
        var projectService = new ProjectOrchestrationService(new MockPpmProjectReadAdapter(), new InMemoryPpmProjectCacheRepository(), projectLinks, initiativeLinks, objectives, audit);

        var createGoal = await goalService.CreateAsync(new GoalDto
        {
            Id = "goal-e2e",
            Name = "Revenue Growth",
            Category = "Growth",
            OwnerId = "usr-ceo",
            Owner = "Chief Executive Officer",
            Status = "Draft",
            Priority = "Medium",
            Statement = "Improve growth through operational performance.",
            PlanningHorizonStart = new DateTime(2027, 1, 1),
            PlanningHorizonEnd = new DateTime(2030, 12, 31),
            ScopeMode = "Enterprise",
            Metrics = new()
            {
                new GoalMetricDto
                {
                    Id = "gm-1",
                    MetricName = "Revenue",
                    BaselineValue = 10,
                    TargetValue = 20,
                    MetricType = "%",
                    UnitOfMeasure = "Percentage",
                    AggregationMethod = "Managed",
                    MetricOrigin = "Local",
                    MetricRole = "Strategic",
                    RestrictionMode = "GoalGovernedStructure",
                    SortOrder = 1,
                    MetricBindingStatus = "Bound",
                    YearlyValues = Enumerable.Range(2027, 4).Select(y => new GoalMetricYearValueDto { Year = y, TargetValue = 10 }).ToList()
                },
                new GoalMetricDto
                {
                    Id = "gm-2",
                    MetricName = "Margin",
                    BaselineValue = 5,
                    TargetValue = 8,
                    MetricType = "%",
                    UnitOfMeasure = "Percentage",
                    AggregationMethod = "Managed",
                    MetricOrigin = "Local",
                    MetricRole = "Strategic",
                    RestrictionMode = "GoalGovernedStructure",
                    SortOrder = 2,
                    MetricBindingStatus = "Bound",
                    YearlyValues = Enumerable.Range(2027, 4).Select(y => new GoalMetricYearValueDto { Year = y, TargetValue = 5 }).ToList()
                }
            }
        }, "tester", "corr");
        Assert.True(createGoal.IsSuccess);

        var createObjective = await objectiveService.CreateAsync(new ObjectiveDto
        {
            Id = "obj-e2e",
            ParentGoalId = "goal-e2e",
            Name = "Improve retention",
            Owner = "COO",
            Status = "Draft",
            Type = "Outcome",
            Priority = "High",
            ContributionType = "Direct",
            ContributionWeight = 50
        }, "tester", "corr");
        Assert.True(createObjective.IsSuccess);

        var createConnection = await connectionService.CreateAsync(new StrategyConnectionDto
        {
            Id = "conn-e2e",
            FromType = "Goal",
            FromId = "goal-e2e",
            ToType = "Objective",
            ToId = "obj-e2e",
            Status = "Active",
            ContributionType = "Supports",
            RelationshipType = "Supports"
        }, "tester", "corr");
        Assert.True(createConnection.IsSuccess);

        var linkInitiative = await initiativeService.UpsertStrategyLinkAsync("init-001", new InitiativeStrategyLinkViewDto
        {
            InitiativeId = "init-001",
            ParentObjectiveId = "obj-e2e",
            StrategyLinkStatus = "Linked",
            ContributionType = "Direct",
            ContributionWeight = 60,
            SponsoringCompanyId = "cmp-001"
        }, 0, "tester", "corr");
        Assert.True(linkInitiative.IsSuccess);

        var linkProject = await projectService.UpsertStrategyLinkAsync("prj-001", new ProjectStrategyLinkViewDto
        {
            ProjectId = "prj-001",
            ParentInitiativeId = "init-001",
            StrategyLinkStatus = "Linked",
            ContributionNote = "Execution package",
            DeliveryCompanyId = "cmp-001"
        }, 0, "tester", "corr");
        Assert.True(linkProject.IsSuccess);

        var lineage = await projectService.UpstreamLineageAsync("prj-001");
        Assert.True(lineage.IsSuccess);
        Assert.Contains("goal-e2e", lineage.Value!, StringComparison.OrdinalIgnoreCase);
        Assert.Contains("obj-e2e", lineage.Value!, StringComparison.OrdinalIgnoreCase);
        Assert.Contains("init-001", lineage.Value!, StringComparison.OrdinalIgnoreCase);
    }

    private static GoalService BuildGoalService(InMemoryGoalRepository goals)
        => new(goals, new InMemoryObjectiveRepository(), new InMemoryInitiativeLinkRepository(), new InMemoryProjectLinkRepository(), new InMemoryStrategyPeriodRepository(), new NoOpEnterpriseStrategyAuditSink());
}

sealed class InMemoryGoalRepository : IGoalRepository
{
    private readonly List<GoalAggregate> _rows = new();
    public InMemoryGoalRepository(params GoalAggregate[] rows) => _rows.AddRange(rows);
    public Task<GoalAggregate?> GetByIdAsync(string id, CancellationToken cancellationToken = default) => Task.FromResult(_rows.FirstOrDefault(x => x.Id == id));
    public Task<bool> ExistsAsync(string id, CancellationToken cancellationToken = default) => Task.FromResult(_rows.Any(x => x.Id == id));
    public Task<IReadOnlyList<GoalAggregate>> ListAsync(CancellationToken cancellationToken = default) => Task.FromResult<IReadOnlyList<GoalAggregate>>(_rows.ToList());
    public Task AddAsync(GoalAggregate aggregate, CancellationToken cancellationToken = default) { _rows.Add(aggregate); return Task.CompletedTask; }
    public Task UpdateAsync(GoalAggregate aggregate, CancellationToken cancellationToken = default)
    {
        var idx = _rows.FindIndex(x => x.Id == aggregate.Id);
        if (idx >= 0) _rows[idx] = aggregate;
        return Task.CompletedTask;
    }
}

sealed class InMemoryObjectiveRepository : IObjectiveRepository
{
    private readonly List<ObjectiveAggregate> _rows = new();
    public InMemoryObjectiveRepository(params ObjectiveAggregate[] rows) => _rows.AddRange(rows);
    public Task<ObjectiveAggregate?> GetByIdAsync(string id, CancellationToken cancellationToken = default) => Task.FromResult(_rows.FirstOrDefault(x => x.Id == id));
    public Task<IReadOnlyList<ObjectiveAggregate>> ListAsync(CancellationToken cancellationToken = default) => Task.FromResult<IReadOnlyList<ObjectiveAggregate>>(_rows.ToList());
    public Task AddAsync(ObjectiveAggregate aggregate, CancellationToken cancellationToken = default) { _rows.Add(aggregate); return Task.CompletedTask; }
    public Task UpdateAsync(ObjectiveAggregate aggregate, CancellationToken cancellationToken = default)
    {
        var idx = _rows.FindIndex(x => x.Id == aggregate.Id);
        if (idx >= 0) _rows[idx] = aggregate;
        return Task.CompletedTask;
    }
}

sealed class InMemoryStrategyPeriodRepository : IStrategyPeriodRepository
{
    private readonly List<StrategyPeriodAggregate> _rows = new();
    public InMemoryStrategyPeriodRepository(params StrategyPeriodAggregate[] rows) => _rows.AddRange(rows);
    public Task<StrategyPeriodAggregate?> GetByIdAsync(string id, CancellationToken cancellationToken = default) => Task.FromResult(_rows.FirstOrDefault(x => x.Id == id));
    public Task<StrategyPeriodAggregate?> GetByCodeAsync(string code, CancellationToken cancellationToken = default) => Task.FromResult(_rows.FirstOrDefault(x => string.Equals(x.Code, code, StringComparison.OrdinalIgnoreCase)));
    public Task<IReadOnlyList<StrategyPeriodAggregate>> ListAsync(CancellationToken cancellationToken = default) => Task.FromResult<IReadOnlyList<StrategyPeriodAggregate>>(_rows.ToList());
    public Task<IReadOnlyList<StrategyPeriodAggregate>> ListByPlanningCycleIdAsync(string planningCycleId, CancellationToken cancellationToken = default)
        => Task.FromResult<IReadOnlyList<StrategyPeriodAggregate>>(_rows.Where(x => string.Equals(x.PlanningCycleId, planningCycleId, StringComparison.OrdinalIgnoreCase)).ToList());
    public Task AddAsync(StrategyPeriodAggregate aggregate, CancellationToken cancellationToken = default) { _rows.Add(aggregate); return Task.CompletedTask; }
    public Task UpdateAsync(StrategyPeriodAggregate aggregate, CancellationToken cancellationToken = default)
    {
        var idx = _rows.FindIndex(x => x.Id == aggregate.Id);
        if (idx >= 0) _rows[idx] = aggregate;
        return Task.CompletedTask;
    }
}

sealed class InMemoryInitiativeLinkRepository : IInitiativeStrategyLinkRepository
{
    private readonly List<InitiativeStrategyLinkAggregate> _rows = new();
    public InMemoryInitiativeLinkRepository(params InitiativeStrategyLinkAggregate[] rows) => _rows.AddRange(rows);
    public Task<IReadOnlyList<InitiativeStrategyLinkAggregate>> ListAsync(CancellationToken cancellationToken = default) => Task.FromResult<IReadOnlyList<InitiativeStrategyLinkAggregate>>(_rows.ToList());
    public Task<InitiativeStrategyLinkAggregate?> GetByInitiativeIdAsync(string initiativeId, CancellationToken cancellationToken = default) => Task.FromResult(_rows.FirstOrDefault(x => x.InitiativeId == initiativeId));
    public Task<IReadOnlyList<InitiativeStrategyLinkAggregate>> ListByGoalIdAsync(string goalId, CancellationToken cancellationToken = default) => Task.FromResult<IReadOnlyList<InitiativeStrategyLinkAggregate>>(_rows.Where(x => x.ParentGoalId == goalId).ToList());
    public Task<IReadOnlyList<InitiativeStrategyLinkAggregate>> ListByObjectiveIdAsync(string objectiveId, CancellationToken cancellationToken = default) => Task.FromResult<IReadOnlyList<InitiativeStrategyLinkAggregate>>(_rows.Where(x => x.ParentObjectiveId == objectiveId).ToList());
    public Task AddOrUpdateAsync(InitiativeStrategyLinkAggregate aggregate, CancellationToken cancellationToken = default)
    {
        var idx = _rows.FindIndex(x => x.InitiativeId == aggregate.InitiativeId);
        if (idx >= 0) _rows[idx] = aggregate; else _rows.Add(aggregate);
        return Task.CompletedTask;
    }
    public Task DeleteByInitiativeIdAsync(string initiativeId, CancellationToken cancellationToken = default)
    {
        _rows.RemoveAll(x => x.InitiativeId == initiativeId);
        return Task.CompletedTask;
    }
}

sealed class InMemoryProjectLinkRepository : IProjectStrategyLinkRepository
{
    private readonly List<ProjectStrategyLinkAggregate> _rows = new();
    public InMemoryProjectLinkRepository(params ProjectStrategyLinkAggregate[] rows) => _rows.AddRange(rows);
    public Task<IReadOnlyList<ProjectStrategyLinkAggregate>> ListAsync(CancellationToken cancellationToken = default) => Task.FromResult<IReadOnlyList<ProjectStrategyLinkAggregate>>(_rows.ToList());
    public Task<ProjectStrategyLinkAggregate?> GetByProjectIdAsync(string projectId, CancellationToken cancellationToken = default) => Task.FromResult(_rows.FirstOrDefault(x => x.ProjectId == projectId));
    public Task<IReadOnlyList<ProjectStrategyLinkAggregate>> ListByGoalIdAsync(string goalId, CancellationToken cancellationToken = default) => Task.FromResult<IReadOnlyList<ProjectStrategyLinkAggregate>>(_rows.Where(x => x.ParentGoalId == goalId).ToList());
    public Task<IReadOnlyList<ProjectStrategyLinkAggregate>> ListByObjectiveIdAsync(string objectiveId, CancellationToken cancellationToken = default) => Task.FromResult<IReadOnlyList<ProjectStrategyLinkAggregate>>(_rows.Where(x => x.ParentObjectiveId == objectiveId).ToList());
    public Task<IReadOnlyList<ProjectStrategyLinkAggregate>> ListByInitiativeIdAsync(string initiativeId, CancellationToken cancellationToken = default) => Task.FromResult<IReadOnlyList<ProjectStrategyLinkAggregate>>(_rows.Where(x => x.ParentInitiativeId == initiativeId).ToList());
    public Task AddOrUpdateAsync(ProjectStrategyLinkAggregate aggregate, CancellationToken cancellationToken = default)
    {
        var idx = _rows.FindIndex(x => x.ProjectId == aggregate.ProjectId);
        if (idx >= 0) _rows[idx] = aggregate; else _rows.Add(aggregate);
        return Task.CompletedTask;
    }
    public Task DeleteByProjectIdAsync(string projectId, CancellationToken cancellationToken = default)
    {
        _rows.RemoveAll(x => x.ProjectId == projectId);
        return Task.CompletedTask;
    }
}

sealed class InMemoryPpmInitiativeCacheRepository : IPpmInitiativeCacheRepository
{
    private readonly List<PpmInitiativeReadModelAggregate> _rows = new();
    public Task<IReadOnlyList<PpmInitiativeReadModelAggregate>> ListAsync(CancellationToken cancellationToken = default) => Task.FromResult<IReadOnlyList<PpmInitiativeReadModelAggregate>>(_rows.ToList());
    public Task<PpmInitiativeReadModelAggregate?> GetByInitiativeIdAsync(string initiativeId, CancellationToken cancellationToken = default) => Task.FromResult(_rows.FirstOrDefault(x => x.InitiativeId == initiativeId));
    public Task UpsertManyAsync(IReadOnlyList<PpmInitiativeReadModelAggregate> rows, CancellationToken cancellationToken = default)
    {
        foreach (var row in rows)
        {
            var idx = _rows.FindIndex(x => x.InitiativeId == row.InitiativeId);
            if (idx >= 0) _rows[idx] = row; else _rows.Add(row);
        }
        return Task.CompletedTask;
    }
}

sealed class InMemoryPpmProjectCacheRepository : IPpmProjectCacheRepository
{
    private readonly List<PpmProjectReadModelAggregate> _rows = new();
    public Task<IReadOnlyList<PpmProjectReadModelAggregate>> ListAsync(CancellationToken cancellationToken = default) => Task.FromResult<IReadOnlyList<PpmProjectReadModelAggregate>>(_rows.ToList());
    public Task<PpmProjectReadModelAggregate?> GetByProjectIdAsync(string projectId, CancellationToken cancellationToken = default) => Task.FromResult(_rows.FirstOrDefault(x => x.ProjectId == projectId));
    public Task UpsertManyAsync(IReadOnlyList<PpmProjectReadModelAggregate> rows, CancellationToken cancellationToken = default)
    {
        foreach (var row in rows)
        {
            var idx = _rows.FindIndex(x => x.ProjectId == row.ProjectId);
            if (idx >= 0) _rows[idx] = row; else _rows.Add(row);
        }
        return Task.CompletedTask;
    }
}

sealed class InMemoryConnectionRepository : IStrategyConnectionRepository
{
    private readonly List<StrategyConnectionAggregate> _rows = new();
    public InMemoryConnectionRepository(params StrategyConnectionAggregate[] rows) => _rows.AddRange(rows);
    public Task<StrategyConnectionAggregate?> GetByIdAsync(string id, CancellationToken cancellationToken = default) => Task.FromResult(_rows.FirstOrDefault(x => x.Id == id));
    public Task<IReadOnlyList<StrategyConnectionAggregate>> ListAsync(CancellationToken cancellationToken = default) => Task.FromResult<IReadOnlyList<StrategyConnectionAggregate>>(_rows.ToList());
    public Task<StrategyConnectionAggregate?> GetByEdgeAsync(string fromType, string fromId, string toType, string toId, CancellationToken cancellationToken = default)
        => Task.FromResult(_rows.FirstOrDefault(x => x.FromType == fromType && x.FromId == fromId && x.ToType == toType && x.ToId == toId));
    public Task AddAsync(StrategyConnectionAggregate aggregate, CancellationToken cancellationToken = default) { _rows.Add(aggregate); return Task.CompletedTask; }
    public Task UpdateAsync(StrategyConnectionAggregate aggregate, CancellationToken cancellationToken = default)
    {
        var idx = _rows.FindIndex(x => x.Id == aggregate.Id);
        if (idx >= 0) _rows[idx] = aggregate;
        return Task.CompletedTask;
    }
    public Task DeleteAsync(string id, CancellationToken cancellationToken = default)
    {
        _rows.RemoveAll(x => x.Id == id);
        return Task.CompletedTask;
    }
}

sealed class ThrowingPpmInitiativeReadAdapter : IPpmInitiativeReadAdapter
{
    public Task<PpmInitiativeReadModel?> GetByIdAsync(string initiativeId, CancellationToken cancellationToken = default) => throw new InvalidOperationException("ppm down");
    public Task<IReadOnlyList<PpmInitiativeReadModel>> ListAsync(int page, int pageSize, CancellationToken cancellationToken = default) => throw new InvalidOperationException("ppm down");
    public Task<IReadOnlyList<PpmInitiativeReadModel>> SyncAsync(string correlationId, CancellationToken cancellationToken = default) => throw new InvalidOperationException("ppm down");
}