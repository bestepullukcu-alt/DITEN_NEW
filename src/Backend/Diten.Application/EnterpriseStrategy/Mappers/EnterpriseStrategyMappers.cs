using Diten.Application.Dtos.EnterpriseStrategy;
using Diten.Domain.Aggregates.EnterpriseStrategy;

namespace Diten.Application.EnterpriseStrategy.Mappers;

public static class EnterpriseStrategyMappers
{
    public static GoalDto ToDto(this GoalAggregate aggregate) =>
        new()
        {
            Id = aggregate.Id,
            Name = aggregate.Name,
            Category = aggregate.Category,
            Statement = aggregate.Statement,
            Status = aggregate.Status,
            OwnerId = aggregate.OwnerId,
            Owner = aggregate.Owner,
            OwnerDisplayName = string.IsNullOrWhiteSpace(aggregate.OwnerDisplayName) ? aggregate.Owner : aggregate.OwnerDisplayName,
            PlanningHorizonStart = aggregate.PlanningHorizonStart,
            PlanningHorizonEnd = aggregate.PlanningHorizonEnd,
            Priority = aggregate.Priority,
            EntityScope = aggregate.EntityScope,
            EvidenceReference = aggregate.EvidenceReference,
            StrategyPeriodId = aggregate.StrategyPeriodId,
            ScopeMode = aggregate.ScopeMode,
            AppliesToSelectedCompaniesFlag = aggregate.AppliesToSelectedCompaniesFlag || aggregate.ApplicableCompanyIds.Count > 0,
            AppliesToAllCompaniesFlag = aggregate.AppliesToAllCompaniesFlag || string.Equals(aggregate.ScopeMode, "Enterprise", StringComparison.OrdinalIgnoreCase),
            PrimaryCompanyId = aggregate.PrimaryCompanyId,
            ApplicableCompanyIds = aggregate.ApplicableCompanyIds,
            RelatedEntityScopeSummary = aggregate.RelatedEntityScopeSummary,
            Version = aggregate.Version,
            DecisionReference = aggregate.DecisionReference,
            ChangeLogRef = aggregate.ChangeLogRef,
            CreatedAt = aggregate.CreatedAt,
            UpdatedAt = aggregate.UpdatedAt,
            ArchivedAt = aggregate.ArchivedAt,
            CreatedBy = aggregate.CreatedBy,
            UpdatedBy = aggregate.UpdatedBy,
            SourceTemplateType = aggregate.SourceTemplateType,
            SourceTemplateId = aggregate.SourceTemplateId,
            SourceTemplateVersion = aggregate.SourceTemplateVersion,
            SourceBlueprintPackId = aggregate.SourceBlueprintPackId,
            InstantiationBatchId = aggregate.InstantiationBatchId,
            CreatedFromLibrary = aggregate.CreatedFromLibrary,
            YearlyBudgets = (aggregate.YearlyBudgets ?? new()).OrderBy(x => x.Year).Select(x => new GoalYearlyBudgetEnvelopeDto
            {
                Year = x.Year,
                RevenueTarget = x.RevenueTarget,
                EbitdaTarget = x.EbitdaTarget,
                CapexEnvelope = x.CapexEnvelope,
                OpexEnvelope = x.OpexEnvelope,
                SavingsTarget = x.SavingsTarget,
                FundingPoolEnvelope = x.FundingPoolEnvelope,
                Commentary = x.Commentary
            }).ToList(),
            Metrics = aggregate.Metrics.Select(m => new GoalMetricDto
            {
                Id = m.Id,
                MetricAssignmentId = string.IsNullOrWhiteSpace(m.MetricAssignmentId) ? m.Id : m.MetricAssignmentId,
                GoalId = m.GoalId,
                MetricDefId = m.MetricDefId,
                MetricName = m.MetricName,
                MetricType = m.MetricType,
                BaselineValue = m.BaselineValue,
                TargetValue = m.TargetValue,
                UnitOfMeasure = m.UnitOfMeasure,
                AggregationMethod = m.AggregationMethod,
                PolarityCode = m.PolarityCode,
                ThresholdModelCode = m.ThresholdModelCode,
                ReportingFrequencyCode = m.ReportingFrequencyCode,
                CascadeMetric = m.CascadeMetric,
                MetricOrigin = NormalizeMetricOrigin(m.MetricOrigin),
                MetricRole = string.IsNullOrWhiteSpace(m.MetricRole) ? "Strategic" : m.MetricRole,
                RestrictionMode = m.RestrictionMode,
                RollupEligible = m.RollupEligible,
                YearlyValues = (m.YearlyTargets ?? new()).OrderBy(x => x.Year).Select(x => new GoalMetricYearValueDto
                {
                    Year = x.Year,
                    BaselineValue = x.BaselineValue,
                    TargetValue = x.TargetValue,
                    ActualValue = x.ActualValue,
                    ForecastValue = x.ForecastValue,
                    ThresholdMin = x.ThresholdMin,
                    ThresholdMax = x.ThresholdMax,
                    Commentary = x.Commentary,
                    ThresholdCommentary = x.ThresholdCommentary
                }).ToList(),
                SortOrder = m.SortOrder,
                MetricBindingStatus = m.MetricBindingStatus,
                CreatedAt = m.CreatedAt,
                UpdatedAt = m.UpdatedAt
            }).ToList()
        };

    public static ObjectiveDto ToDto(this ObjectiveAggregate aggregate) =>
        new()
        {
            Id = aggregate.Id,
            ParentGoalId = aggregate.ParentGoalId,
            Name = aggregate.Name,
            Statement = aggregate.Statement,
            StrategicTheme = aggregate.StrategicTheme,
            Owner = aggregate.Owner,
            ExecutiveSponsor = aggregate.ExecutiveSponsor,
            ApproverId = aggregate.ApproverId,
            CoOwnerIds = aggregate.CoOwnerIds,
            ApprovalGroup = aggregate.ApprovalGroup,
            ReviewOwner = aggregate.ReviewOwner,
            ApprovalRouteType = aggregate.ApprovalRouteType,
            ApprovalStatus = aggregate.ApprovalStatus,
            Status = aggregate.Status,
            Type = aggregate.Type,
            TimeHorizonStart = aggregate.TimeHorizonStart,
            TimeHorizonEnd = aggregate.TimeHorizonEnd,
            PlanningCycle = aggregate.PlanningCycle,
            Priority = aggregate.Priority,
            ContributionType = aggregate.ContributionType,
            ContributionWeight = aggregate.ContributionWeight,
            DependencyType = aggregate.DependencyType,
            EntityScope = aggregate.EntityScope,
            BusinessUnit = aggregate.BusinessUnit,
            Region = aggregate.Region,
            DependencyNotes = aggregate.DependencyNotes,
            PrimaryKpiMetric = aggregate.PrimaryKpiMetric,
            UnitOfMeasure = aggregate.UnitOfMeasure,
            DirectionOfPerformance = aggregate.DirectionOfPerformance,
            ReportingFrequency = aggregate.ReportingFrequency,
            ThresholdModel = aggregate.ThresholdModel,
            DecisionReference = aggregate.DecisionReference,
            EvidenceReference = aggregate.EvidenceReference,
            InheritCompanyScope = aggregate.InheritCompanyScope,
            PrimaryCompanyId = aggregate.PrimaryCompanyId,
            ApplicableCompanyIds = aggregate.ApplicableCompanyIds,
            LinkedInitiativeIds = aggregate.LinkedInitiativeIds,
            LinkedProjectIds = aggregate.LinkedProjectIds,
            LinkedRiskIssueIds = aggregate.LinkedRiskIssueIds,
            LinkedDependencyIds = aggregate.LinkedDependencyIds,
            DependencyLinks = aggregate.DependencyLinks.Select(x => new ObjectiveDependencyLinkDto
            {
                Id = x.Id,
                DependencyTypeId = x.DependencyTypeId,
                DependencyObjectType = x.DependencyObjectType,
                DependencyReferenceId = x.DependencyReferenceId,
                DependencyReferenceText = x.DependencyReferenceText,
                DependencyCriticality = x.DependencyCriticality
            }).ToList(),
            ApprovedBy = aggregate.ApprovedBy,
            ApprovedOn = aggregate.ApprovedOn,
            EffectiveDate = aggregate.EffectiveDate,
            ReviewCadence = aggregate.ReviewCadence,
            NextReviewDate = aggregate.NextReviewDate,
            ChangeReason = aggregate.ChangeReason,
            Version = aggregate.Version,
            CreatedAt = aggregate.CreatedAt,
            UpdatedAt = aggregate.UpdatedAt,
            ArchivedAt = aggregate.ArchivedAt,
            CreatedBy = aggregate.CreatedBy,
            UpdatedBy = aggregate.UpdatedBy,
            SourceTemplateType = aggregate.SourceTemplateType,
            SourceTemplateId = aggregate.SourceTemplateId,
            SourceTemplateVersion = aggregate.SourceTemplateVersion,
            SourceBlueprintPackId = aggregate.SourceBlueprintPackId,
            InstantiationBatchId = aggregate.InstantiationBatchId,
            CreatedFromLibrary = aggregate.CreatedFromLibrary,
            AllowMultipleTargetMetrics = aggregate.AllowMultipleTargetMetrics,
            AllowRowThresholdOverrides = aggregate.AllowRowThresholdOverrides,
            YearlyBudgets = aggregate.YearlyBudgets.Select(b => new ObjectiveYearlyBudgetDto
            {
                Year = b.Year,
                RequestedBudget = b.RequestedBudget,
                ApprovedBudget = b.ApprovedBudget,
                ForecastBudget = b.ForecastBudget,
                ActualBudget = b.ActualBudget,
                VarianceAmount = b.VarianceAmount,
                Commentary = b.Commentary
            }).ToList(),
            Metrics = aggregate.Metrics.Select(x => new ObjectiveMetricDto
            {
                Id = x.Id,
                ObjectiveId = x.ObjectiveId,
                ParentMetricAssignmentId = x.ParentMetricAssignmentId,
                MetricDefId = x.MetricDefId,
                MetricClass = x.MetricClass,
                MetricRole = x.MetricRole,
                MetricName = x.MetricName,
                BaselineValue = x.BaselineValue,
                BaselineDate = x.BaselineDate,
                TargetValue = x.TargetValue,
                TargetPeriod = x.TargetPeriod,
                Direction = x.Direction,
                AggregationMethod = x.AggregationMethod,
                ThresholdTolerance = x.ThresholdTolerance,
                UnitOfMeasure = x.UnitOfMeasure,
                PolarityCode = x.PolarityCode,
                MetricBindingStatus = x.MetricBindingStatus,
                RollupEligibleFlag = x.RollupEligibleFlag,
                ThresholdModelCode = x.ThresholdModelCode,
                ReportingFrequencyCode = x.ReportingFrequencyCode,
                ContributionWeight = x.ContributionWeight,
                YearlyValues = x.YearlyValues.Select(y => new ObjectiveMetricYearValueDto
                {
                    Year = y.Year,
                    TargetValue = y.TargetValue,
                    ActualValue = y.ActualValue,
                    ForecastValue = y.ForecastValue,
                    ThresholdMin = y.ThresholdMin,
                    ThresholdMax = y.ThresholdMax,
                    Commentary = y.Commentary
                }).ToList(),
                TargetDate = x.TargetDate,
                FiscalPeriodId = x.FiscalPeriodId,
                ThresholdValue = x.ThresholdValue,
                Notes = x.Notes,
                CreatedAt = x.CreatedAt,
                UpdatedAt = x.UpdatedAt
            }).ToList()
        };

    public static StrategyConnectionDto ToDto(this StrategyConnectionAggregate aggregate) =>
        new()
        {
            Id = aggregate.Id,
            FromType = aggregate.FromType,
            FromId = aggregate.FromId,
            ToType = aggregate.ToType,
            ToId = aggregate.ToId,
            RelationshipType = aggregate.RelationshipType,
            ContributionType = aggregate.ContributionType,
            ContributionWeight = aggregate.ContributionWeight,
            MetricBindingsJson = aggregate.MetricBindingsJson,
            DecisionReferencesJson = aggregate.DecisionReferencesJson,
            EvidenceReferencesJson = aggregate.EvidenceReferencesJson,
            CompanyScopeMode = aggregate.CompanyScopeMode,
            CompanyId = aggregate.CompanyId,
            Status = aggregate.Status,
            Version = aggregate.Version,
            CreatedAt = aggregate.CreatedAt,
            UpdatedAt = aggregate.UpdatedAt,
            CreatedBy = aggregate.CreatedBy,
            UpdatedBy = aggregate.UpdatedBy,
            RetiredAt = aggregate.RetiredAt
        };

    public static PlanningCycleDto ToDto(this PlanningCycleAggregate aggregate) =>
        new()
        {
            Id = aggregate.Id,
            Code = aggregate.Code,
            Name = aggregate.Name,
            PlanningCycleType = aggregate.PlanningCycleType,
            Description = aggregate.Description,
            Status = aggregate.Status,
            OwnerId = aggregate.OwnerId,
            EffectiveFrom = aggregate.EffectiveFrom,
            EffectiveTo = aggregate.EffectiveTo,
            CreatedOn = aggregate.CreatedOn,
            CreatedBy = aggregate.CreatedBy,
            UpdatedOn = aggregate.UpdatedOn,
            UpdatedBy = aggregate.UpdatedBy,
            ArchivedAt = aggregate.ArchivedAt
        };

    public static StrategyPeriodDto ToDto(this StrategyPeriodAggregate aggregate) =>
        new()
        {
            Id = aggregate.Id,
            PlanningCycleId = aggregate.PlanningCycleId,
            Code = aggregate.Code,
            Name = aggregate.Name,
            OwnerEmployeeId = aggregate.OwnerEmployeeId,
            OwnerPositionId = aggregate.OwnerPositionId,
            CompanyId = aggregate.CompanyId,
            BusinessUnitId = aggregate.BusinessUnitId,
            RegionId = aggregate.RegionId,
            StartDate = aggregate.StartDate,
            EndDate = aggregate.EndDate,
            ReviewCadence = aggregate.ReviewCadence,
            ScenarioType = aggregate.ScenarioType,
            VersionLabel = aggregate.VersionLabel,
            Status = aggregate.Status,
            IsDefaultForScope = aggregate.IsDefaultForScope,
            Notes = aggregate.Notes,
            CreatedOn = aggregate.CreatedOn,
            CreatedBy = aggregate.CreatedBy,
            UpdatedOn = aggregate.UpdatedOn,
            UpdatedBy = aggregate.UpdatedBy,
            ArchivedAt = aggregate.ArchivedAt
        };

    public static InitiativeStrategyLinkViewDto ToViewDto(this InitiativeStrategyLinkAggregate aggregate) =>
        new()
        {
            LinkId = aggregate.Id,
            InitiativeId = aggregate.InitiativeId,
            SourceSystem = aggregate.SourceSystem,
            SourceRecordId = aggregate.SourceRecordId,
            ParentObjectiveId = aggregate.ParentObjectiveId,
            ParentGoalId = aggregate.ParentGoalId,
            StrategyLinkStatus = aggregate.StrategyLinkStatus,
            ContributionType = aggregate.ContributionType,
            ContributionWeight = aggregate.ContributionWeight,
            MetricBindingsJson = aggregate.MetricBindingsJson,
            DecisionReference = aggregate.DecisionReference,
            EvidenceReference = aggregate.EvidenceReference,
            SponsoringCompanyId = aggregate.SponsoringCompanyId,
            ParticipatingCompanyIds = aggregate.ParticipatingCompanyIds,
            Notes = aggregate.Notes,
            Version = aggregate.Version,
            SyncedAt = aggregate.SyncedAt,
            SyncFreshness = aggregate.SyncedAt.HasValue && aggregate.SyncedAt.Value >= DateTime.UtcNow.AddHours(-24) ? "Fresh" : "Stale",
            SourceTemplateType = aggregate.SourceTemplateType,
            SourceTemplateId = aggregate.SourceTemplateId,
            SourceTemplateVersion = aggregate.SourceTemplateVersion,
            SourceBlueprintPackId = aggregate.SourceBlueprintPackId,
            InstantiationBatchId = aggregate.InstantiationBatchId,
            CreatedFromLibrary = aggregate.CreatedFromLibrary
        };

    public static ProjectStrategyLinkViewDto ToViewDto(this ProjectStrategyLinkAggregate aggregate) =>
        new()
        {
            LinkId = aggregate.Id,
            ProjectId = aggregate.ProjectId,
            SourceSystem = aggregate.SourceSystem,
            SourceRecordId = aggregate.SourceRecordId,
            ParentInitiativeId = aggregate.ParentInitiativeId,
            ParentObjectiveId = aggregate.ParentObjectiveId,
            ParentGoalId = aggregate.ParentGoalId,
            StrategyLinkStatus = aggregate.StrategyLinkStatus,
            ContributionNote = aggregate.ContributionNote,
            MetricBindingsJson = aggregate.MetricBindingsJson,
            DecisionReference = aggregate.DecisionReference,
            EvidenceReference = aggregate.EvidenceReference,
            DeliveryCompanyId = aggregate.DeliveryCompanyId,
            FundingCompanyId = aggregate.FundingCompanyId,
            Version = aggregate.Version,
            SyncedAt = aggregate.SyncedAt,
            SyncFreshness = aggregate.SyncedAt.HasValue && aggregate.SyncedAt.Value >= DateTime.UtcNow.AddHours(-24) ? "Fresh" : "Stale",
            SourceTemplateType = aggregate.SourceTemplateType,
            SourceTemplateId = aggregate.SourceTemplateId,
            SourceTemplateVersion = aggregate.SourceTemplateVersion,
            SourceBlueprintPackId = aggregate.SourceBlueprintPackId,
            InstantiationBatchId = aggregate.InstantiationBatchId,
            CreatedFromLibrary = aggregate.CreatedFromLibrary
        };

    private static string NormalizeMetricOrigin(string? origin)
    {
        var o = (origin ?? string.Empty).Trim();
        if (string.Equals(o, "Strategic", StringComparison.OrdinalIgnoreCase))
            return "Local";
        return string.IsNullOrWhiteSpace(o) ? "Local" : o;
    }
}
