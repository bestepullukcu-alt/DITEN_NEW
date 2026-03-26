using Diten.Application.Common.Models;
using Diten.Application.Dtos.EnterpriseStrategy;
using Diten.Application.EnterpriseStrategy.Adapters.Ppm;
using Diten.Application.EnterpriseStrategy.Mappers;
using Diten.Application.EnterpriseStrategy.Repositories;
using Diten.Application.EnterpriseStrategy.Shared;
using Diten.Domain.Aggregates.EnterpriseStrategy;

namespace Diten.Application.EnterpriseStrategy.Services;

public interface IInitiativeOrchestrationService
{
    Task<Result<PagedResponseDto<InitiativeStrategyLinkViewDto>>> ListAsync(PagedRequestDto request, CancellationToken cancellationToken = default);
    Task<Result<InitiativeDetailDto>> GetAsync(string initiativeId, CancellationToken cancellationToken = default);
    Task<Result<InitiativeStrategyLinkViewDto>> UpsertStrategyLinkAsync(string initiativeId, InitiativeStrategyLinkViewDto link, int expectedVersion, string actor, string correlationId, CancellationToken cancellationToken = default);
    Task<Result<InitiativeStrategyLinkViewDto>> ChangeStrategyLinkStatusAsync(string initiativeId, string status, int expectedVersion, string actor, string correlationId, CancellationToken cancellationToken = default);
    Task<Result<bool>> DeleteStrategyLinkAsync(string initiativeId, string actor, string correlationId, CancellationToken cancellationToken = default);
    Task<Result<SyncResultDto>> SyncAsync(string correlationId, string actor, CancellationToken cancellationToken = default);
    Task<Result<IReadOnlyList<ProjectStrategyLinkViewDto>>> ProjectsAsync(string initiativeId, CancellationToken cancellationToken = default);
    Task<Result<string>> TraceabilityAsync(string initiativeId, CancellationToken cancellationToken = default);
}

public interface IProjectOrchestrationService
{
    Task<Result<PagedResponseDto<ProjectStrategyLinkViewDto>>> ListAsync(PagedRequestDto request, CancellationToken cancellationToken = default);
    Task<Result<ProjectDetailDto>> GetAsync(string projectId, CancellationToken cancellationToken = default);
    Task<Result<ProjectStrategyLinkViewDto>> UpsertStrategyLinkAsync(string projectId, ProjectStrategyLinkViewDto link, int expectedVersion, string actor, string correlationId, CancellationToken cancellationToken = default);
    Task<Result<ProjectStrategyLinkViewDto>> ChangeStrategyLinkStatusAsync(string projectId, string status, int expectedVersion, string actor, string correlationId, CancellationToken cancellationToken = default);
    Task<Result<bool>> DeleteStrategyLinkAsync(string projectId, string actor, string correlationId, CancellationToken cancellationToken = default);
    Task<Result<SyncResultDto>> SyncAsync(string correlationId, string actor, CancellationToken cancellationToken = default);
    Task<Result<string>> TraceabilityAsync(string projectId, CancellationToken cancellationToken = default);
    Task<Result<string>> UpstreamLineageAsync(string projectId, CancellationToken cancellationToken = default);
    Task<Result<ProjectStrategyLinkViewDto>> CreateStrategyLinkedAsync(
        Commands.EnterpriseStrategyCommands.CreateStrategyLinkedProjectPayloadDto project,
        Commands.EnterpriseStrategyCommands.CreateStrategyLinkedContextDto strategyContext,
        string actor, string correlationId, CancellationToken cancellationToken = default);
}

public sealed class InitiativeOrchestrationService : IInitiativeOrchestrationService
{
    private readonly IPpmInitiativeReadAdapter _ppmInitiatives;
    private readonly IPpmInitiativeCacheRepository _initiativeCache;
    private readonly IInitiativeStrategyLinkRepository _initiativeLinks;
    private readonly IProjectStrategyLinkRepository _projectLinks;
    private readonly IObjectiveRepository _objectives;
    private readonly IGoalRepository _goals;
    private readonly IEnterpriseStrategyAuditSink _audit;
    private readonly bool _allowDuplicateObjectiveAlignment = false;

    public InitiativeOrchestrationService(
        IPpmInitiativeReadAdapter ppmInitiatives,
        IPpmInitiativeCacheRepository initiativeCache,
        IInitiativeStrategyLinkRepository initiativeLinks,
        IProjectStrategyLinkRepository projectLinks,
        IObjectiveRepository objectives,
        IGoalRepository goals,
        IEnterpriseStrategyAuditSink audit)
    {
        _ppmInitiatives = ppmInitiatives;
        _initiativeCache = initiativeCache;
        _initiativeLinks = initiativeLinks;
        _projectLinks = projectLinks;
        _objectives = objectives;
        _goals = goals;
        _audit = audit;
    }

    public async Task<Result<PagedResponseDto<InitiativeStrategyLinkViewDto>>> ListAsync(PagedRequestDto request, CancellationToken cancellationToken = default)
    {
        var ppm = await GetPpmInitiativesSafeAsync(cancellationToken);
        var links = await _initiativeLinks.ListAsync(cancellationToken);
        var linkedById = links.ToDictionary(x => x.InitiativeId, StringComparer.OrdinalIgnoreCase);

        IEnumerable<PpmInitiativeReadModelDto> query = ppm;
        var f = request.Filters;
        if (f.TryGetValue("owner", out var owner)) query = query.Where(x => string.Equals(x.Owner, owner, StringComparison.OrdinalIgnoreCase));
        if (f.TryGetValue("status", out var status)) query = query.Where(x => string.Equals(x.Status, status, StringComparison.OrdinalIgnoreCase));
        if (f.TryGetValue("type", out var type)) query = query.Where(x => string.Equals(x.Type, type, StringComparison.OrdinalIgnoreCase));
        if (f.TryGetValue("waveOrPhase", out var wave)) query = query.Where(x => string.Equals(x.WaveOrPhase, wave, StringComparison.OrdinalIgnoreCase));
        if (f.TryGetValue("priority", out var priority)) query = query.Where(x => string.Equals(x.Priority, priority, StringComparison.OrdinalIgnoreCase));
        if (f.TryGetValue("complexity", out var complexity)) query = query.Where(x => string.Equals(x.Complexity, complexity, StringComparison.OrdinalIgnoreCase));
        if (f.TryGetValue("sponsoringCompany", out var sponsoringCompany))
            query = query.Where(x => linkedById.TryGetValue(x.InitiativeId, out var link) &&
                                     string.Equals(link.SponsoringCompanyId, sponsoringCompany, StringComparison.OrdinalIgnoreCase));
        if (f.TryGetValue("participatingCompany", out var participatingCompany))
            query = query.Where(x => linkedById.TryGetValue(x.InitiativeId, out var link) &&
                                     link.ParticipatingCompanyIds.Any(c => string.Equals(c, participatingCompany, StringComparison.OrdinalIgnoreCase)));
        if (!string.IsNullOrWhiteSpace(request.Search)) query = query.Where(x => x.InitiativeName.Contains(request.Search, StringComparison.OrdinalIgnoreCase) || x.Description.Contains(request.Search, StringComparison.OrdinalIgnoreCase));

        var page = Math.Max(1, request.Page);
        var size = Math.Clamp(request.PageSize, 1, 10_000);
        var total = query.Count();
        var rows = query.Skip((page - 1) * size).Take(size).Select(x =>
        {
            linkedById.TryGetValue(x.InitiativeId, out var link);
            var view = link?.ToViewDto() ?? new InitiativeStrategyLinkViewDto
            {
                InitiativeId = x.InitiativeId,
                SourceSystem = x.SourceSystem,
                StrategyLinkStatus = "Unlinked",
                SyncFreshness = x.DegradedMode ? "Degraded" : "Fresh"
            };
            view.InitiativeName = x.InitiativeName;
            view.Owner = x.Owner;
            view.Status = x.Status;
            view.Type = x.Type;
            view.WaveOrPhase = x.WaveOrPhase;
            view.Priority = x.Priority;
            view.Complexity = x.Complexity;
            view.PrimaryKpi = x.PrimaryKpi;
            view.Warnings = BuildInitiativeWarnings(x, link);
            return view;
        }).ToList();

        return Result<PagedResponseDto<InitiativeStrategyLinkViewDto>>.Success(new PagedResponseDto<InitiativeStrategyLinkViewDto>
        {
            Page = page,
            PageSize = size,
            TotalCount = total,
            Items = rows
        });
    }

    public async Task<Result<InitiativeDetailDto>> GetAsync(string initiativeId, CancellationToken cancellationToken = default)
    {
        var initiative = await GetInitiativeAsync(initiativeId, cancellationToken);
        if (initiative is null)
            return Result<InitiativeDetailDto>.Failure(EnterpriseStrategyErrorCodes.NotFound);

        var link = await _initiativeLinks.GetByInitiativeIdAsync(initiativeId, cancellationToken);
        var projects = await _projectLinks.ListByInitiativeIdAsync(initiativeId, cancellationToken);
        InitiativeStrategyLinkViewDto? linkDto = null;
        if (link is not null)
        {
            linkDto = link.ToViewDto();
            linkDto.InitiativeName = initiative.InitiativeName;
            linkDto.Owner = initiative.Owner;
            linkDto.Status = initiative.Status;
            linkDto.Type = initiative.Type;
            linkDto.WaveOrPhase = initiative.WaveOrPhase;
            linkDto.Priority = initiative.Priority;
            linkDto.Complexity = initiative.Complexity;
            linkDto.PrimaryKpi = initiative.PrimaryKpi;
            linkDto.Warnings = BuildInitiativeWarnings(initiative, link);
        }
        return Result<InitiativeDetailDto>.Success(new InitiativeDetailDto
        {
            Initiative = initiative,
            StrategyLink = linkDto,
            Projects = projects.Select(x => x.ToViewDto()).ToList(),
            TraceabilitySummary = $"objective={link?.ParentObjectiveId ?? "-"}; goal={link?.ParentGoalId ?? "-"}; projects={projects.Count}"
        });
    }

    public async Task<Result<InitiativeStrategyLinkViewDto>> UpsertStrategyLinkAsync(string initiativeId, InitiativeStrategyLinkViewDto link, int expectedVersion, string actor, string correlationId, CancellationToken cancellationToken = default)
    {
        var initiative = await GetInitiativeAsync(initiativeId, cancellationToken);
        if (initiative is null)
            return Result<InitiativeStrategyLinkViewDto>.Failure(EnterpriseStrategyErrorCodes.ValidationError, new() { ["initiativeId"] = new() { "Initiative must exist in PPM or cache." } });

        if (string.Equals(link.StrategyLinkStatus, "Linked", StringComparison.OrdinalIgnoreCase) && string.IsNullOrWhiteSpace(link.ParentObjectiveId))
            return Result<InitiativeStrategyLinkViewDto>.Failure(EnterpriseStrategyErrorCodes.ValidationError, new() { ["parentObjectiveId"] = new() { "Parent objective is required for Linked status." } });

        var objective = await _objectives.GetByIdAsync(link.ParentObjectiveId, cancellationToken);
        if (objective is null)
            return Result<InitiativeStrategyLinkViewDto>.Failure(EnterpriseStrategyErrorCodes.ValidationError, new() { ["parentObjectiveId"] = new() { "Parent objective must exist." } });
        if (string.IsNullOrWhiteSpace(link.SponsoringCompanyId))
            return Result<InitiativeStrategyLinkViewDto>.Failure(EnterpriseStrategyErrorCodes.ValidationError, new() { ["sponsoringCompanyId"] = new() { "Sponsoring company is required." } });

        var existing = await _initiativeLinks.GetByInitiativeIdAsync(initiativeId, cancellationToken);
        if (existing is not null && EnterpriseStrategyResult.IsStaleWrite(expectedVersion, existing.Version))
            return EnterpriseStrategyResult.StaleVersion<InitiativeStrategyLinkViewDto>();

        if (!_allowDuplicateObjectiveAlignment)
        {
            var all = await _initiativeLinks.ListByObjectiveIdAsync(link.ParentObjectiveId, cancellationToken);
            if (all.Any(x => !string.Equals(x.InitiativeId, initiativeId, StringComparison.OrdinalIgnoreCase)))
                return Result<InitiativeStrategyLinkViewDto>.Failure(EnterpriseStrategyErrorCodes.Conflict, new() { ["alignment"] = new() { "Duplicate initiative-to-objective alignment is blocked." } });
        }

        var objectiveGoalId = objective.ParentGoalId;
        var aggregate = new InitiativeStrategyLinkAggregate
        {
            Id = existing?.Id ?? Guid.NewGuid().ToString("N"),
            InitiativeId = initiativeId,
            SourceSystem = initiative.SourceSystem,
            SourceRecordId = initiative.InitiativeId,
            ParentObjectiveId = link.ParentObjectiveId,
            ParentGoalId = objectiveGoalId,
            StrategyLinkStatus = link.StrategyLinkStatus,
            ContributionType = link.ContributionType,
            ContributionWeight = link.ContributionWeight,
            MetricBindingsJson = string.IsNullOrWhiteSpace(link.MetricBindingsJson) ? "[]" : link.MetricBindingsJson,
            DecisionReference = link.DecisionReference,
            EvidenceReference = link.EvidenceReference,
            SponsoringCompanyId = link.SponsoringCompanyId,
            ParticipatingCompanyIds = link.ParticipatingCompanyIds?.Where(x => !string.IsNullOrWhiteSpace(x)).Distinct(StringComparer.OrdinalIgnoreCase).ToList() ?? new(),
            Notes = link.Notes,
            Version = existing is null ? 1 : existing.Version + 1,
            SyncedAt = DateTime.UtcNow,
            CreatedAt = existing?.CreatedAt ?? DateTime.UtcNow,
            UpdatedAt = DateTime.UtcNow,
            CreatedBy = existing?.CreatedBy ?? actor,
            UpdatedBy = actor,
            SourceTemplateType = link.SourceTemplateType,
            SourceTemplateId = link.SourceTemplateId,
            SourceTemplateVersion = link.SourceTemplateVersion,
            SourceBlueprintPackId = link.SourceBlueprintPackId,
            InstantiationBatchId = link.InstantiationBatchId,
            CreatedFromLibrary = link.CreatedFromLibrary
        };

        await _initiativeLinks.AddOrUpdateAsync(aggregate, cancellationToken);
        await _audit.WriteMutationAsync(
            actor,
            "InitiativeStrategyLink",
            aggregate.Id,
            existing is null ? EnterpriseStrategyEventNames.InitiativeStrategyLinked : EnterpriseStrategyEventNames.InitiativeStrategyUpdated,
            correlationId,
            "enterprise-strategy.initiatives",
            existing?.ParentObjectiveId ?? string.Empty,
            aggregate.ParentObjectiveId,
            cancellationToken);

        var output = aggregate.ToViewDto();
        output.InitiativeName = initiative.InitiativeName;
        output.Warnings = BuildInitiativeWarnings(initiative, aggregate);
        return Result<InitiativeStrategyLinkViewDto>.Success(output);
    }

    public async Task<Result<InitiativeStrategyLinkViewDto>> ChangeStrategyLinkStatusAsync(string initiativeId, string status, int expectedVersion, string actor, string correlationId, CancellationToken cancellationToken = default)
    {
        var existing = await _initiativeLinks.GetByInitiativeIdAsync(initiativeId, cancellationToken);
        if (existing is null)
            return Result<InitiativeStrategyLinkViewDto>.Failure(EnterpriseStrategyErrorCodes.NotFound);
        if (EnterpriseStrategyResult.IsStaleWrite(expectedVersion, existing.Version))
            return EnterpriseStrategyResult.StaleVersion<InitiativeStrategyLinkViewDto>();

        existing.StrategyLinkStatus = status;
        existing.Version++;
        existing.UpdatedAt = DateTime.UtcNow;
        existing.UpdatedBy = actor;
        await _initiativeLinks.AddOrUpdateAsync(existing, cancellationToken);
        await _audit.WriteMutationAsync(actor, "InitiativeStrategyLink", existing.Id, EnterpriseStrategyEventNames.InitiativeStrategyUpdated, correlationId, "enterprise-strategy.initiatives", "", status, cancellationToken);

        var ppm = await GetInitiativeAsync(initiativeId, cancellationToken);
        var dto = existing.ToViewDto();
        dto.InitiativeName = ppm?.InitiativeName ?? string.Empty;
        dto.Owner = ppm?.Owner ?? string.Empty;
        dto.Status = ppm?.Status ?? string.Empty;
        dto.Type = ppm?.Type ?? string.Empty;
        dto.WaveOrPhase = ppm?.WaveOrPhase ?? string.Empty;
        dto.Priority = ppm?.Priority ?? string.Empty;
        dto.Complexity = ppm?.Complexity ?? string.Empty;
        dto.PrimaryKpi = ppm?.PrimaryKpi ?? string.Empty;
        dto.Warnings = ppm is null ? Array.Empty<string>() : BuildInitiativeWarnings(ppm, existing);
        return Result<InitiativeStrategyLinkViewDto>.Success(dto);
    }

    public async Task<Result<bool>> DeleteStrategyLinkAsync(string initiativeId, string actor, string correlationId, CancellationToken cancellationToken = default)
    {
        var existing = await _initiativeLinks.GetByInitiativeIdAsync(initiativeId, cancellationToken);
        await _initiativeLinks.DeleteByInitiativeIdAsync(initiativeId, cancellationToken);
        if (existing is not null)
        {
            await _audit.WriteMutationAsync(actor, "InitiativeStrategyLink", existing.Id, EnterpriseStrategyEventNames.InitiativeStrategyUnlinked, correlationId, "enterprise-strategy.initiatives", existing.ParentObjectiveId, "Unlinked", cancellationToken);
        }
        return Result<bool>.Success(true);
    }

    public async Task<Result<SyncResultDto>> SyncAsync(string correlationId, string actor, CancellationToken cancellationToken = default)
    {
        try
        {
            var rows = await _ppmInitiatives.SyncAsync(correlationId, cancellationToken);
            await _initiativeCache.UpsertManyAsync(rows.Select(x => new PpmInitiativeReadModelAggregate
            {
                InitiativeId = x.InitiativeId,
                InitiativeName = x.InitiativeName,
                Description = x.Description,
                Owner = x.Owner,
                Status = x.Status,
                Type = x.Type,
                StartDate = x.StartDate,
                EndDate = x.EndDate,
                WaveOrPhase = x.WaveOrPhase,
                Priority = x.Priority,
                Complexity = x.Complexity,
                PrimaryKpi = x.PrimaryKpi,
                BudgetEnvelope = x.BudgetEnvelope,
                Maturity = x.Maturity,
                SourceSystem = x.SourceSystem,
                SourceUpdatedAt = x.SourceUpdatedAt,
                CachedAt = DateTime.UtcNow
            }).ToList(), cancellationToken);

            await _audit.WriteMutationAsync(actor, "InitiativeSync", "ppm-initiatives", EnterpriseStrategyEventNames.InitiativeSyncCompleted, correlationId, "enterprise-strategy.initiatives", "", rows.Count.ToString(), cancellationToken);

            return Result<SyncResultDto>.Success(new SyncResultDto
            {
                CorrelationId = correlationId,
                ImportedCount = rows.Count,
                DegradedMode = false,
                EventName = EnterpriseStrategyEventNames.InitiativeSyncCompleted
            });
        }
        catch (Exception ex)
        {
            await _audit.WriteMutationAsync(actor, "InitiativeSync", "ppm-initiatives", EnterpriseStrategyEventNames.InitiativeSyncFailed, correlationId, "enterprise-strategy.initiatives", "", ex.Message, cancellationToken);
            return Result<SyncResultDto>.Failure(EnterpriseStrategyErrorCodes.DependencyUnavailable, new() { ["ppm"] = new() { ex.Message } });
        }
    }

    public async Task<Result<IReadOnlyList<ProjectStrategyLinkViewDto>>> ProjectsAsync(string initiativeId, CancellationToken cancellationToken = default)
    {
        var rows = await _projectLinks.ListByInitiativeIdAsync(initiativeId, cancellationToken);
        return Result<IReadOnlyList<ProjectStrategyLinkViewDto>>.Success(rows.Select(x => x.ToViewDto()).ToList());
    }

    public async Task<Result<string>> TraceabilityAsync(string initiativeId, CancellationToken cancellationToken = default)
    {
        var link = await _initiativeLinks.GetByInitiativeIdAsync(initiativeId, cancellationToken);
        if (link is null)
            return Result<string>.Success("Unlinked");
        return Result<string>.Success($"Goal {link.ParentGoalId} -> Objective {link.ParentObjectiveId} -> Initiative {initiativeId}");
    }

    private async Task<List<PpmInitiativeReadModelDto>> GetPpmInitiativesSafeAsync(CancellationToken cancellationToken)
    {
        try
        {
            var rows = await _ppmInitiatives.ListAsync(1, 1000, cancellationToken);
            await _initiativeCache.UpsertManyAsync(rows.Select(x => new PpmInitiativeReadModelAggregate
            {
                InitiativeId = x.InitiativeId,
                InitiativeName = x.InitiativeName,
                Description = x.Description,
                Owner = x.Owner,
                Status = x.Status,
                Type = x.Type,
                StartDate = x.StartDate,
                EndDate = x.EndDate,
                WaveOrPhase = x.WaveOrPhase,
                Priority = x.Priority,
                Complexity = x.Complexity,
                PrimaryKpi = x.PrimaryKpi,
                BudgetEnvelope = x.BudgetEnvelope,
                Maturity = x.Maturity,
                SourceSystem = x.SourceSystem,
                SourceUpdatedAt = x.SourceUpdatedAt,
                CachedAt = DateTime.UtcNow
            }).ToList(), cancellationToken);

            return rows.Select(x => new PpmInitiativeReadModelDto
            {
                InitiativeId = x.InitiativeId,
                InitiativeName = x.InitiativeName,
                Description = x.Description,
                Owner = x.Owner,
                Status = x.Status,
                Type = x.Type,
                StartDate = x.StartDate,
                EndDate = x.EndDate,
                WaveOrPhase = x.WaveOrPhase,
                Priority = x.Priority,
                Complexity = x.Complexity,
                PrimaryKpi = x.PrimaryKpi,
                BudgetEnvelope = x.BudgetEnvelope,
                Maturity = x.Maturity,
                SourceSystem = x.SourceSystem,
                SourceUpdatedAt = x.SourceUpdatedAt,
                CachedAt = DateTime.UtcNow
            }).ToList();
        }
        catch
        {
            var cached = await _initiativeCache.ListAsync(cancellationToken);
            return cached.Select(x => new PpmInitiativeReadModelDto
            {
                InitiativeId = x.InitiativeId,
                InitiativeName = x.InitiativeName,
                Description = x.Description,
                Owner = x.Owner,
                Status = x.Status,
                Type = x.Type,
                StartDate = x.StartDate,
                EndDate = x.EndDate,
                WaveOrPhase = x.WaveOrPhase,
                Priority = x.Priority,
                Complexity = x.Complexity,
                PrimaryKpi = x.PrimaryKpi,
                BudgetEnvelope = x.BudgetEnvelope,
                Maturity = x.Maturity,
                SourceSystem = x.SourceSystem,
                SourceUpdatedAt = x.SourceUpdatedAt,
                CachedAt = x.CachedAt,
                DegradedMode = true
            }).ToList();
        }
    }

    private async Task<PpmInitiativeReadModelDto?> GetInitiativeAsync(string initiativeId, CancellationToken cancellationToken)
    {
        var all = await GetPpmInitiativesSafeAsync(cancellationToken);
        return all.FirstOrDefault(x => string.Equals(x.InitiativeId, initiativeId, StringComparison.OrdinalIgnoreCase));
    }

    private static IReadOnlyList<string> BuildInitiativeWarnings(PpmInitiativeReadModelDto ppm, InitiativeStrategyLinkAggregate? link)
    {
        var warnings = new List<string>();
        if (link is not null && string.IsNullOrWhiteSpace(link.MetricBindingsJson))
            warnings.Add("No metric binding exists.");
        if (link is not null && ppm.EndDate.HasValue && link.ParentObjectiveId != string.Empty)
            warnings.Add("Verify initiative dates against objective horizon.");
        if (ppm.DegradedMode)
            warnings.Add("PPM dependency unavailable; showing cached data.");
        return warnings;
    }
}

public sealed class ProjectOrchestrationService : IProjectOrchestrationService
{
    private readonly IPpmProjectReadAdapter _ppmProjects;
    private readonly IPpmProjectCacheRepository _projectCache;
    private readonly IProjectStrategyLinkRepository _projectLinks;
    private readonly IInitiativeStrategyLinkRepository _initiativeLinks;
    private readonly IObjectiveRepository _objectives;
    private readonly IEnterpriseStrategyAuditSink _audit;

    public ProjectOrchestrationService(
        IPpmProjectReadAdapter ppmProjects,
        IPpmProjectCacheRepository projectCache,
        IProjectStrategyLinkRepository projectLinks,
        IInitiativeStrategyLinkRepository initiativeLinks,
        IObjectiveRepository objectives,
        IEnterpriseStrategyAuditSink audit)
    {
        _ppmProjects = ppmProjects;
        _projectCache = projectCache;
        _projectLinks = projectLinks;
        _initiativeLinks = initiativeLinks;
        _objectives = objectives;
        _audit = audit;
    }

    public async Task<Result<PagedResponseDto<ProjectStrategyLinkViewDto>>> ListAsync(PagedRequestDto request, CancellationToken cancellationToken = default)
    {
        var ppm = await GetPpmProjectsSafeAsync(cancellationToken);
        var links = await _projectLinks.ListAsync(cancellationToken);
        var map = links.ToDictionary(x => x.ProjectId, StringComparer.OrdinalIgnoreCase);
        IEnumerable<PpmProjectReadModelDto> query = ppm;
        if (!string.IsNullOrWhiteSpace(request.Search))
            query = query.Where(x => x.ProjectName.Contains(request.Search, StringComparison.OrdinalIgnoreCase) || x.Description.Contains(request.Search, StringComparison.OrdinalIgnoreCase));
        if (request.Filters.TryGetValue("status", out var status))
            query = query.Where(x => string.Equals(x.Status, status, StringComparison.OrdinalIgnoreCase));
        if (request.Filters.TryGetValue("phase", out var phase))
            query = query.Where(x => string.Equals(x.Phase, phase, StringComparison.OrdinalIgnoreCase));
        if (request.Filters.TryGetValue("deliveryCompany", out var deliveryCompany))
            query = query.Where(x => map.TryGetValue(x.ProjectId, out var link) &&
                                     string.Equals(link.DeliveryCompanyId, deliveryCompany, StringComparison.OrdinalIgnoreCase));
        if (request.Filters.TryGetValue("fundingCompany", out var fundingCompany))
            query = query.Where(x => map.TryGetValue(x.ProjectId, out var link) &&
                                     string.Equals(link.FundingCompanyId, fundingCompany, StringComparison.OrdinalIgnoreCase));
        var page = Math.Max(1, request.Page);
        var size = Math.Clamp(request.PageSize, 1, 10_000);
        var total = query.Count();
        var items = query.Skip((page - 1) * size).Take(size).Select(x =>
        {
            map.TryGetValue(x.ProjectId, out var link);
            var view = link?.ToViewDto() ?? new ProjectStrategyLinkViewDto
            {
                ProjectId = x.ProjectId,
                SourceSystem = x.SourceSystem,
                StrategyLinkStatus = "Unlinked",
                SyncFreshness = x.DegradedMode ? "Degraded" : "Fresh"
            };
            view.ProjectName = x.ProjectName;
            view.OwnerPm = x.OwnerPm;
            view.Sponsor = x.Sponsor;
            view.Status = x.Status;
            view.Phase = x.Phase;
            view.DeliveryType = x.DeliveryType;
            view.SuccessMetric = x.SuccessMetric;
            view.RiskRating = x.RiskRating;
            view.ReadinessStatus = x.ReadinessStatus;
            view.Warnings = BuildProjectWarnings(x, link);
            return view;
        }).ToList();
        return Result<PagedResponseDto<ProjectStrategyLinkViewDto>>.Success(new PagedResponseDto<ProjectStrategyLinkViewDto> { Page = page, PageSize = size, TotalCount = total, Items = items });
    }

    public async Task<Result<ProjectDetailDto>> GetAsync(string projectId, CancellationToken cancellationToken = default)
    {
        var project = await GetProjectAsync(projectId, cancellationToken);
        if (project is null) return Result<ProjectDetailDto>.Failure(EnterpriseStrategyErrorCodes.NotFound);
        var link = await _projectLinks.GetByProjectIdAsync(projectId, cancellationToken);
        ProjectStrategyLinkViewDto? linkDto = null;
        if (link is not null)
        {
            linkDto = link.ToViewDto();
            linkDto.ProjectName = project.ProjectName;
            linkDto.OwnerPm = project.OwnerPm;
            linkDto.Sponsor = project.Sponsor;
            linkDto.Status = project.Status;
            linkDto.Phase = project.Phase;
            linkDto.DeliveryType = project.DeliveryType;
            linkDto.SuccessMetric = project.SuccessMetric;
            linkDto.RiskRating = project.RiskRating;
            linkDto.ReadinessStatus = project.ReadinessStatus;
            linkDto.Warnings = BuildProjectWarnings(project, link);
        }
        return Result<ProjectDetailDto>.Success(new ProjectDetailDto
        {
            Project = project,
            StrategyLink = linkDto,
            TraceabilitySummary = link is null ? "Unlinked" : $"Goal {link.ParentGoalId} -> Objective {link.ParentObjectiveId} -> Initiative {link.ParentInitiativeId} -> Project {projectId}",
            UpstreamLineage = link is null ? "Missing upstream strategy link." : $"Goal:{link.ParentGoalId}; Objective:{link.ParentObjectiveId}; Initiative:{link.ParentInitiativeId}"
        });
    }

    public async Task<Result<ProjectStrategyLinkViewDto>> UpsertStrategyLinkAsync(string projectId, ProjectStrategyLinkViewDto link, int expectedVersion, string actor, string correlationId, CancellationToken cancellationToken = default)
    {
        var project = await GetProjectAsync(projectId, cancellationToken);
        if (project is null)
            return Result<ProjectStrategyLinkViewDto>.Failure(EnterpriseStrategyErrorCodes.ValidationError, new() { ["projectId"] = new() { "Project must exist in PPM or cache." } });

        if (string.Equals(link.StrategyLinkStatus, "Linked", StringComparison.OrdinalIgnoreCase) && string.IsNullOrWhiteSpace(link.ParentInitiativeId))
            return Result<ProjectStrategyLinkViewDto>.Failure(EnterpriseStrategyErrorCodes.ValidationError, new() { ["parentInitiativeId"] = new() { "Parent initiative is required for Linked status." } });

        var parentInitiative = await _initiativeLinks.GetByInitiativeIdAsync(link.ParentInitiativeId, cancellationToken);
        if (parentInitiative is null)
            return Result<ProjectStrategyLinkViewDto>.Failure(EnterpriseStrategyErrorCodes.ValidationError, new() { ["parentInitiativeId"] = new() { "Parent initiative strategy link must exist." } });

        var objective = await _objectives.GetByIdAsync(parentInitiative.ParentObjectiveId, cancellationToken);
        if (objective is null)
            return Result<ProjectStrategyLinkViewDto>.Failure(EnterpriseStrategyErrorCodes.ValidationError, new() { ["parentObjectiveId"] = new() { "Parent objective must exist." } });
        if (string.IsNullOrWhiteSpace(link.DeliveryCompanyId))
            return Result<ProjectStrategyLinkViewDto>.Failure(EnterpriseStrategyErrorCodes.ValidationError, new() { ["deliveryCompanyId"] = new() { "Delivery company is required." } });

        var existing = await _projectLinks.GetByProjectIdAsync(projectId, cancellationToken);
        if (existing is not null && EnterpriseStrategyResult.IsStaleWrite(expectedVersion, existing.Version))
            return EnterpriseStrategyResult.StaleVersion<ProjectStrategyLinkViewDto>();

        var duplicate = await _projectLinks.ListByInitiativeIdAsync(link.ParentInitiativeId, cancellationToken);
        if (duplicate.Any(x => !string.Equals(x.ProjectId, projectId, StringComparison.OrdinalIgnoreCase)))
            return Result<ProjectStrategyLinkViewDto>.Failure(EnterpriseStrategyErrorCodes.Conflict, new() { ["alignment"] = new() { "Duplicate project-to-initiative traceability is blocked." } });

        var aggregate = new ProjectStrategyLinkAggregate
        {
            Id = existing?.Id ?? Guid.NewGuid().ToString("N"),
            ProjectId = projectId,
            SourceSystem = project.SourceSystem,
            SourceRecordId = project.ProjectId,
            ParentInitiativeId = link.ParentInitiativeId,
            ParentObjectiveId = parentInitiative.ParentObjectiveId,
            ParentGoalId = parentInitiative.ParentGoalId,
            StrategyLinkStatus = link.StrategyLinkStatus,
            ContributionNote = link.ContributionNote,
            MetricBindingsJson = string.IsNullOrWhiteSpace(link.MetricBindingsJson) ? "[]" : link.MetricBindingsJson,
            DecisionReference = link.DecisionReference,
            EvidenceReference = link.EvidenceReference,
            DeliveryCompanyId = link.DeliveryCompanyId,
            FundingCompanyId = link.FundingCompanyId,
            Version = existing is null ? 1 : existing.Version + 1,
            SyncedAt = DateTime.UtcNow,
            CreatedAt = existing?.CreatedAt ?? DateTime.UtcNow,
            UpdatedAt = DateTime.UtcNow,
            CreatedBy = existing?.CreatedBy ?? actor,
            UpdatedBy = actor,
            SourceTemplateType = link.SourceTemplateType,
            SourceTemplateId = link.SourceTemplateId,
            SourceTemplateVersion = link.SourceTemplateVersion,
            SourceBlueprintPackId = link.SourceBlueprintPackId,
            InstantiationBatchId = link.InstantiationBatchId,
            CreatedFromLibrary = link.CreatedFromLibrary
        };
        await _projectLinks.AddOrUpdateAsync(aggregate, cancellationToken);
        await _audit.WriteMutationAsync(
            actor,
            "ProjectStrategyLink",
            aggregate.Id,
            existing is null ? EnterpriseStrategyEventNames.ProjectStrategyLinked : EnterpriseStrategyEventNames.ProjectStrategyUpdated,
            correlationId,
            "enterprise-strategy.projects",
            existing?.ParentInitiativeId ?? string.Empty,
            aggregate.ParentInitiativeId,
            cancellationToken);
        var dto = aggregate.ToViewDto();
        dto.ProjectName = project.ProjectName;
        dto.Warnings = BuildProjectWarnings(project, aggregate);
        return Result<ProjectStrategyLinkViewDto>.Success(dto);
    }

    public async Task<Result<ProjectStrategyLinkViewDto>> ChangeStrategyLinkStatusAsync(string projectId, string status, int expectedVersion, string actor, string correlationId, CancellationToken cancellationToken = default)
    {
        var existing = await _projectLinks.GetByProjectIdAsync(projectId, cancellationToken);
        if (existing is null) return Result<ProjectStrategyLinkViewDto>.Failure(EnterpriseStrategyErrorCodes.NotFound);
        if (EnterpriseStrategyResult.IsStaleWrite(expectedVersion, existing.Version)) return EnterpriseStrategyResult.StaleVersion<ProjectStrategyLinkViewDto>();
        existing.StrategyLinkStatus = status;
        existing.Version++;
        existing.UpdatedAt = DateTime.UtcNow;
        existing.UpdatedBy = actor;
        await _projectLinks.AddOrUpdateAsync(existing, cancellationToken);
        await _audit.WriteMutationAsync(actor, "ProjectStrategyLink", existing.Id, EnterpriseStrategyEventNames.ProjectStrategyUpdated, correlationId, "enterprise-strategy.projects", "", status, cancellationToken);
        var ppm = await GetProjectAsync(projectId, cancellationToken);
        var dto = existing.ToViewDto();
        dto.ProjectName = ppm?.ProjectName ?? string.Empty;
        dto.OwnerPm = ppm?.OwnerPm ?? string.Empty;
        dto.Sponsor = ppm?.Sponsor ?? string.Empty;
        dto.Status = ppm?.Status ?? string.Empty;
        dto.Phase = ppm?.Phase ?? string.Empty;
        dto.DeliveryType = ppm?.DeliveryType ?? string.Empty;
        dto.SuccessMetric = ppm?.SuccessMetric ?? string.Empty;
        dto.RiskRating = ppm?.RiskRating ?? string.Empty;
        dto.ReadinessStatus = ppm?.ReadinessStatus ?? string.Empty;
        dto.Warnings = ppm is null ? Array.Empty<string>() : BuildProjectWarnings(ppm, existing);
        return Result<ProjectStrategyLinkViewDto>.Success(dto);
    }

    public async Task<Result<bool>> DeleteStrategyLinkAsync(string projectId, string actor, string correlationId, CancellationToken cancellationToken = default)
    {
        var existing = await _projectLinks.GetByProjectIdAsync(projectId, cancellationToken);
        await _projectLinks.DeleteByProjectIdAsync(projectId, cancellationToken);
        if (existing is not null)
        {
            await _audit.WriteMutationAsync(actor, "ProjectStrategyLink", existing.Id, EnterpriseStrategyEventNames.ProjectStrategyUnlinked, correlationId, "enterprise-strategy.projects", existing.ParentInitiativeId, "Unlinked", cancellationToken);
        }
        return Result<bool>.Success(true);
    }

    public async Task<Result<SyncResultDto>> SyncAsync(string correlationId, string actor, CancellationToken cancellationToken = default)
    {
        try
        {
            var rows = await _ppmProjects.SyncAsync(correlationId, cancellationToken);
            await _projectCache.UpsertManyAsync(rows.Select(x => new PpmProjectReadModelAggregate
            {
                ProjectId = x.ProjectId,
                ProjectName = x.ProjectName,
                Description = x.Description,
                OwnerPm = x.OwnerPm,
                Sponsor = x.Sponsor,
                Status = x.Status,
                Phase = x.Phase,
                StartDate = x.StartDate,
                EndDate = x.EndDate,
                DeliveryType = x.DeliveryType,
                SuccessMetric = x.SuccessMetric,
                RiskRating = x.RiskRating,
                ReadinessStatus = x.ReadinessStatus,
                BudgetSummary = x.BudgetSummary,
                SourceSystem = x.SourceSystem,
                SourceUpdatedAt = x.SourceUpdatedAt,
                CachedAt = DateTime.UtcNow
            }).ToList(), cancellationToken);
            await _audit.WriteMutationAsync(actor, "ProjectSync", "ppm-projects", EnterpriseStrategyEventNames.ProjectSyncCompleted, correlationId, "enterprise-strategy.projects", "", rows.Count.ToString(), cancellationToken);
            return Result<SyncResultDto>.Success(new SyncResultDto { CorrelationId = correlationId, ImportedCount = rows.Count, DegradedMode = false, EventName = EnterpriseStrategyEventNames.ProjectSyncCompleted });
        }
        catch (Exception ex)
        {
            await _audit.WriteMutationAsync(actor, "ProjectSync", "ppm-projects", EnterpriseStrategyEventNames.ProjectSyncFailed, correlationId, "enterprise-strategy.projects", "", ex.Message, cancellationToken);
            return Result<SyncResultDto>.Failure(EnterpriseStrategyErrorCodes.DependencyUnavailable, new() { ["ppm"] = new() { ex.Message } });
        }
    }

    public async Task<Result<string>> TraceabilityAsync(string projectId, CancellationToken cancellationToken = default)
    {
        var link = await _projectLinks.GetByProjectIdAsync(projectId, cancellationToken);
        return Result<string>.Success(link is null ? "Unlinked" : $"Goal {link.ParentGoalId} -> Objective {link.ParentObjectiveId} -> Initiative {link.ParentInitiativeId} -> Project {projectId}");
    }

    public async Task<Result<string>> UpstreamLineageAsync(string projectId, CancellationToken cancellationToken = default)
    {
        var link = await _projectLinks.GetByProjectIdAsync(projectId, cancellationToken);
        return Result<string>.Success(link is null ? "Missing upstream strategy link." : $"Goal:{link.ParentGoalId}; Objective:{link.ParentObjectiveId}; Initiative:{link.ParentInitiativeId}");
    }

    private async Task<List<PpmProjectReadModelDto>> GetPpmProjectsSafeAsync(CancellationToken cancellationToken)
    {
        try
        {
            var rows = await _ppmProjects.ListAsync(1, 1000, cancellationToken);
            await _projectCache.UpsertManyAsync(rows.Select(x => new PpmProjectReadModelAggregate
            {
                ProjectId = x.ProjectId,
                ProjectName = x.ProjectName,
                Description = x.Description,
                OwnerPm = x.OwnerPm,
                Sponsor = x.Sponsor,
                Status = x.Status,
                Phase = x.Phase,
                StartDate = x.StartDate,
                EndDate = x.EndDate,
                DeliveryType = x.DeliveryType,
                SuccessMetric = x.SuccessMetric,
                RiskRating = x.RiskRating,
                ReadinessStatus = x.ReadinessStatus,
                BudgetSummary = x.BudgetSummary,
                SourceSystem = x.SourceSystem,
                SourceUpdatedAt = x.SourceUpdatedAt,
                CachedAt = DateTime.UtcNow
            }).ToList(), cancellationToken);

            return rows.Select(x => new PpmProjectReadModelDto
            {
                ProjectId = x.ProjectId,
                ProjectName = x.ProjectName,
                Description = x.Description,
                OwnerPm = x.OwnerPm,
                Sponsor = x.Sponsor,
                Status = x.Status,
                Phase = x.Phase,
                StartDate = x.StartDate,
                EndDate = x.EndDate,
                DeliveryType = x.DeliveryType,
                SuccessMetric = x.SuccessMetric,
                RiskRating = x.RiskRating,
                ReadinessStatus = x.ReadinessStatus,
                BudgetSummary = x.BudgetSummary,
                SourceSystem = x.SourceSystem,
                SourceUpdatedAt = x.SourceUpdatedAt,
                CachedAt = DateTime.UtcNow
            }).ToList();
        }
        catch
        {
            var cached = await _projectCache.ListAsync(cancellationToken);
            return cached.Select(x => new PpmProjectReadModelDto
            {
                ProjectId = x.ProjectId,
                ProjectName = x.ProjectName,
                Description = x.Description,
                OwnerPm = x.OwnerPm,
                Sponsor = x.Sponsor,
                Status = x.Status,
                Phase = x.Phase,
                StartDate = x.StartDate,
                EndDate = x.EndDate,
                DeliveryType = x.DeliveryType,
                SuccessMetric = x.SuccessMetric,
                RiskRating = x.RiskRating,
                ReadinessStatus = x.ReadinessStatus,
                BudgetSummary = x.BudgetSummary,
                SourceSystem = x.SourceSystem,
                SourceUpdatedAt = x.SourceUpdatedAt,
                CachedAt = x.CachedAt,
                DegradedMode = true
            }).ToList();
        }
    }

    private async Task<PpmProjectReadModelDto?> GetProjectAsync(string projectId, CancellationToken cancellationToken)
    {
        var all = await GetPpmProjectsSafeAsync(cancellationToken);
        return all.FirstOrDefault(x => string.Equals(x.ProjectId, projectId, StringComparison.OrdinalIgnoreCase));
    }

    private static IReadOnlyList<string> BuildProjectWarnings(PpmProjectReadModelDto project, ProjectStrategyLinkAggregate? link)
    {
        var warnings = new List<string>();
        if (link is null && string.Equals(project.Status, "Active", StringComparison.OrdinalIgnoreCase))
            warnings.Add("Project is active but has no strategy link.");
        if (link is not null && string.IsNullOrWhiteSpace(link.MetricBindingsJson))
            warnings.Add("Success metric is not mapped upstream.");
        if (project.DegradedMode)
            warnings.Add("PPM dependency unavailable; showing cached data.");
        return warnings;
    }

    public async Task<Result<ProjectStrategyLinkViewDto>> CreateStrategyLinkedAsync(
        Commands.EnterpriseStrategyCommands.CreateStrategyLinkedProjectPayloadDto project,
        Commands.EnterpriseStrategyCommands.CreateStrategyLinkedContextDto ctx,
        string actor, string correlationId, CancellationToken cancellationToken = default)
    {
        if (string.IsNullOrWhiteSpace(project.ProjectName))
            return Result<ProjectStrategyLinkViewDto>.Failure("ProjectName is required.");
        if (string.IsNullOrWhiteSpace(ctx.ParentInitiativeId))
            return Result<ProjectStrategyLinkViewDto>.Failure("ParentInitiativeId is required.");

        var projectId = $"PRJ-{DateTime.UtcNow:yyyy}-{Guid.NewGuid().ToString("N")[..6].ToUpperInvariant()}";

        DateTime? startDate = null, endDate = null;
        if (DateTime.TryParse(project.StartDate, out var sd)) startDate = sd;
        if (DateTime.TryParse(project.EndDate, out var ed)) endDate = ed;

        var cacheEntry = new PpmProjectReadModelAggregate
        {
            ProjectId = projectId, ProjectName = project.ProjectName, Description = project.Description ?? "",
            OwnerPm = project.OwnerPm ?? "", Sponsor = project.Sponsor ?? "",
            Status = project.Status ?? "Planned", Phase = project.Phase ?? "",
            StartDate = startDate, EndDate = endDate,
            DeliveryType = project.DeliveryType ?? "", SuccessMetric = project.SuccessMetric ?? "",
            RiskRating = project.RiskRating ?? "", ReadinessStatus = project.ReadinessStatus ?? "",
            BudgetSummary = project.BudgetSummary ?? "", SourceSystem = "ppm-via-esbp",
            SourceUpdatedAt = DateTime.UtcNow, CachedAt = DateTime.UtcNow
        };
        await _projectCache.UpsertManyAsync(new[] { cacheEntry }, cancellationToken);

        var link = new ProjectStrategyLinkAggregate
        {
            ProjectId = projectId, SourceSystem = "ppm-via-esbp", SourceRecordId = projectId,
            ParentInitiativeId = ctx.ParentInitiativeId, ParentObjectiveId = ctx.ParentObjectiveId ?? "",
            ParentGoalId = ctx.ParentGoalId ?? "", StrategyLinkStatus = "Linked",
            ContributionNote = ctx.StrategyTraceabilityNote ?? "",
            DeliveryCompanyId = project.DeliveryCompanyId ?? "", FundingCompanyId = project.FundingCompanyId,
            Version = 1, CreatedBy = actor, UpdatedBy = actor
        };
        await _projectLinks.AddOrUpdateAsync(link, cancellationToken);

        await _audit.WriteAsync(new Shared.AuditEvent
        {
            Actor = actor, CorrelationId = correlationId, Action = "CreateStrategyLinkedProject",
            ObjectType = "Project", ObjectId = projectId, AfterSummary = $"Created project {projectId} with strategy link"
        }, cancellationToken);

        return Result<ProjectStrategyLinkViewDto>.Success(new ProjectStrategyLinkViewDto
        {
            LinkId = link.Id, ProjectId = projectId, ProjectName = project.ProjectName,
            OwnerPm = project.OwnerPm ?? "", Sponsor = project.Sponsor ?? "",
            Status = project.Status ?? "Planned", Phase = project.Phase ?? "",
            DeliveryType = project.DeliveryType ?? "", SuccessMetric = project.SuccessMetric ?? "",
            RiskRating = project.RiskRating ?? "", ReadinessStatus = project.ReadinessStatus ?? "",
            SourceSystem = "ppm-via-esbp", SourceRecordId = projectId,
            ParentInitiativeId = ctx.ParentInitiativeId, ParentObjectiveId = ctx.ParentObjectiveId ?? "",
            ParentGoalId = ctx.ParentGoalId ?? "", StrategyLinkStatus = "Linked",
            ContributionNote = ctx.StrategyTraceabilityNote ?? "",
            DeliveryCompanyId = project.DeliveryCompanyId ?? "", FundingCompanyId = project.FundingCompanyId,
            Version = 1
        });
    }
}
