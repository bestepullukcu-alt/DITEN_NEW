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
            Owner = aggregate.Owner,
            PlanningHorizonStart = aggregate.PlanningHorizonStart,
            PlanningHorizonEnd = aggregate.PlanningHorizonEnd,
            Priority = aggregate.Priority,
            EntityScope = aggregate.EntityScope,
            EvidenceReference = aggregate.EvidenceReference,
            ScopeMode = aggregate.ScopeMode,
            PrimaryCompanyId = aggregate.PrimaryCompanyId,
            ApplicableCompanyIds = aggregate.ApplicableCompanyIds,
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
            Metrics = aggregate.Metrics.Select(m => new GoalMetricDto
            {
                Id = m.Id,
                GoalId = m.GoalId,
                MetricName = m.MetricName,
                MetricType = m.MetricType,
                BaselineValue = m.BaselineValue,
                TargetValue = m.TargetValue,
                UnitOfMeasure = m.UnitOfMeasure,
                AggregationMethod = m.AggregationMethod,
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
            Owner = aggregate.Owner,
            Status = aggregate.Status,
            Type = aggregate.Type,
            TimeHorizonStart = aggregate.TimeHorizonStart,
            TimeHorizonEnd = aggregate.TimeHorizonEnd,
            Priority = aggregate.Priority,
            ContributionType = aggregate.ContributionType,
            ContributionWeight = aggregate.ContributionWeight,
            EntityScope = aggregate.EntityScope,
            DependencyNotes = aggregate.DependencyNotes,
            DecisionReference = aggregate.DecisionReference,
            EvidenceReference = aggregate.EvidenceReference,
            InheritCompanyScope = aggregate.InheritCompanyScope,
            PrimaryCompanyId = aggregate.PrimaryCompanyId,
            ApplicableCompanyIds = aggregate.ApplicableCompanyIds,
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
            Metrics = aggregate.Metrics.Select(x => new ObjectiveMetricDto
            {
                Id = x.Id,
                ObjectiveId = x.ObjectiveId,
                MetricName = x.MetricName,
                BaselineValue = x.BaselineValue,
                TargetValue = x.TargetValue,
                AggregationMethod = x.AggregationMethod,
                UnitOfMeasure = x.UnitOfMeasure,
                MetricBindingStatus = x.MetricBindingStatus,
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
}
