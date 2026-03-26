(function (window, document) {
  "use strict";

  const periodId = String(window.strategyPeriodDetailId || "").trim();
  const api = window.strategyPlanningApi;
  const goalsApi = window.strategyGoalsApi;
  const objectivesApi = window.strategyObjectivesApi;
  const ui = window.enterpriseStrategyUi || {};
  const workbook = window.enterpriseWorkbookOptions || {};
  const modal = new bootstrap.Modal(document.getElementById("strategyPeriodDetailEditorModal"));

  let period = null;
  let cycles = [];
  let lookups = {};
  let usageSnapshot = { goals: 0, objectives: 0 };
  let ownerLookup = [];

  function text(v) { return String(v || "").trim(); }
  function fmtDate(v) {
    if (!v) return "-";
    const d = new Date(v);
    return Number.isNaN(d.getTime()) ? "-" : d.toLocaleDateString();
  }
  function notify(message, kind) { ui.notify?.(message, kind || "success"); }
  function showError(err, fallback) { notify(ui.getErrorMessage?.(err, fallback) || fallback, "danger"); }

  function cycleLabel(id) {
    const row = cycles.find((x) => text(x.id).toLowerCase() === text(id).toLowerCase());
    return row ? `${row.name} - ${ownerLabel(row.ownerId)}` : id || "-";
  }

  function companyLabel(id) {
    const options = workbook.companyOptions?.() || [];
    const row = options.find((x) => text(x.value).toLowerCase() === text(id).toLowerCase());
    return row?.label || id || "-";
  }

  function ownerLabel(id) {
    const key = text(id).toLowerCase();
    if (!key) return "-";
    const row = ownerLookup.find((x) => text(x.ownerId || x.value).toLowerCase() === key);
    if (row) return text(row.displayName || row.label || row.ownerId || id);
    return workbook.userDisplayName?.(id) || id;
  }
  function ownerRoleLabel(value) {
    if (!value) return "";
    if (typeof value === "string") return text(value);
    return text(value.name || value.roleName || value.title || value.code || value.id || "");
  }
  function normalizeOwnerOption(row) {
    const ownerId = text(row?.ownerId || row?.value || row?.id);
    if (!ownerId) return null;
    const baseLabel = text(row?.fullName || row?.displayName || row?.label || ownerId);
    if (baseLabel.includes("—")) {
      return { ownerId, value: ownerId, displayName: baseLabel, label: baseLabel };
    }
    const role = ownerRoleLabel(Array.isArray(row?.userRoles) ? row.userRoles[0] : (row?.role || row?.position || row?.positionName));
    const company = text(row?.companyName || row?.company || row?.companyLabel);
    const label = [baseLabel, role, company].filter(Boolean).join(" — ");
    return { ownerId, value: ownerId, displayName: label || baseLabel, label: label || baseLabel };
  }
  function ownerReferencesFromSources() {
    const workbookRefs = Array.isArray(workbook.ownerReferences)
      ? workbook.ownerReferences
      : (typeof workbook.ownerReferences === "function" ? workbook.ownerReferences() : []);
    const source = workbookRefs.length ? workbookRefs : (lookups.ownerReferences || []);
    const seen = new Set();
    return source
      .map(normalizeOwnerOption)
      .filter(Boolean)
      .filter((x) => {
        const key = text(x.ownerId).toLowerCase();
        if (!key || seen.has(key)) return false;
        seen.add(key);
        return true;
      });
  }

  function render() {
    const badge = document.getElementById("strategy-period-status-badge");
    const metadata = document.getElementById("strategy-period-detail-metadata");
    if (!period) {
      badge.textContent = "-";
      metadata.textContent = "Strategy period not found.";
      return;
    }
    badge.textContent = period.status || "-";
    badge.className = `badge ${String(period.status || "").toLowerCase() === "active" ? "bg-success" : String(period.status || "").toLowerCase() === "archived" ? "bg-secondary" : "bg-warning text-dark"}`;
    metadata.innerHTML = `
      <div><strong>Name:</strong> ${period.name || "-"}</div>
      <div><strong>Parent Planning Cycle:</strong> ${cycleLabel(period.planningCycleId)}</div>
      <div><strong>Owner:</strong> ${ownerLabel(period.ownerEmployeeId)}</div>
      <div><strong>Company:</strong> ${companyLabel(period.companyId)}</div>
      <div><strong>Business Unit / Function:</strong> ${period.businessUnitId || "-"}</div>
      <div><strong>Region / Geography:</strong> ${period.regionId || "-"}</div>
      <div><strong>Date Window:</strong> ${fmtDate(period.startDate)} - ${fmtDate(period.endDate)}</div>
      <div><strong>Review Cadence:</strong> ${period.reviewCadence || "-"}</div>
      <div><strong>Default for Scope:</strong> ${period.isDefaultForScope ? "Yes" : "No"}</div>
      <div><strong>Planning Readiness:</strong> Active strategy periods are assignable to goals within matching scope and date window.</div>
      <div><strong>Notes:</strong> ${period.notes || "-"}</div>
    `;
  }

  function fillForm() {
    document.getElementById("strategy-period-detail-cycle").value = period?.planningCycleId || "";
    document.getElementById("strategy-period-detail-name").value = period?.name || "";
    document.getElementById("strategy-period-detail-code").value = period?.code || "";
    document.getElementById("strategy-period-detail-owner").value = period?.ownerEmployeeId || "";
    document.getElementById("strategy-period-detail-company").value = period?.companyId || "";
    document.getElementById("strategy-period-detail-bu").value = period?.businessUnitId || "";
    document.getElementById("strategy-period-detail-region").value = period?.regionId || "";
    document.getElementById("strategy-period-detail-start").value = (period?.startDate || "").slice(0, 10);
    document.getElementById("strategy-period-detail-end").value = (period?.endDate || "").slice(0, 10);
    document.getElementById("strategy-period-detail-review").value = period?.reviewCadence || "";
    document.getElementById("strategy-period-detail-default").checked = Boolean(period?.isDefaultForScope);
    document.getElementById("strategy-period-detail-notes").value = period?.notes || "";
  }

  function payload() {
    return {
      planningCycleId: text(document.getElementById("strategy-period-detail-cycle")?.value),
      name: text(document.getElementById("strategy-period-detail-name")?.value),
      code: text(document.getElementById("strategy-period-detail-code")?.value),
      ownerEmployeeId: text(document.getElementById("strategy-period-detail-owner")?.value),
      companyId: text(document.getElementById("strategy-period-detail-company")?.value),
      businessUnitId: text(document.getElementById("strategy-period-detail-bu")?.value) || null,
      regionId: text(document.getElementById("strategy-period-detail-region")?.value) || null,
      startDate: text(document.getElementById("strategy-period-detail-start")?.value),
      endDate: text(document.getElementById("strategy-period-detail-end")?.value),
      reviewCadence: text(document.getElementById("strategy-period-detail-review")?.value),
      isDefaultForScope: Boolean(document.getElementById("strategy-period-detail-default")?.checked),
      notes: text(document.getElementById("strategy-period-detail-notes")?.value),
      status: period?.status || "Draft",
      scenarioType: period?.scenarioType || null,
      versionLabel: period?.versionLabel || null
    };
  }

  async function loadUsageSummary() {
    const box = document.getElementById("strategy-period-usage-summary");
    try {
      const [goalsResp, objectivesResp] = await Promise.all([
        goalsApi?.list?.("").catch(() => null),
        objectivesApi?.list?.("").catch(() => null)
      ]);
      const goals = Array.isArray(goalsResp?.items) ? goalsResp.items : [];
      const objectives = Array.isArray(objectivesResp?.items) ? objectivesResp.items : [];
      const goalIds = goals
        .filter((g) => text(g.strategyPeriodId).toLowerCase() === periodId.toLowerCase())
        .map((g) => text(g.id));
      const objectivesViaGoals = objectives.filter((o) => goalIds.includes(text(o.parentGoalId))).length;
      box.innerHTML = `
        <div><strong>Goals using this Strategy Period:</strong> ${goalIds.length}</div>
        <div><strong>Objectives inheriting via those Goals:</strong> ${objectivesViaGoals}</div>
      `;
      usageSnapshot = { goals: goalIds.length, objectives: objectivesViaGoals };
    } catch {
      box.textContent = "Usage summary unavailable.";
      usageSnapshot = { goals: 0, objectives: 0 };
    }
  }

  async function load() {
    await workbook.ensureUsersLoaded?.();
    const [l, c, p] = await Promise.all([
      window.strategyEnterpriseMetaApi?.lookups?.().catch(() => ({})),
      api.listCycles().catch(() => []),
      api.getStrategyPeriod(periodId)
    ]);
    lookups = l || {};
    ownerLookup = ownerReferencesFromSources();
    cycles = Array.isArray(c) ? c : [];
    period = p || null;

    workbook.fillSelect?.(document.getElementById("strategy-period-detail-cycle"), cycles.map((x) => ({ value: x.id, label: `${x.code} - ${x.name}` })), { placeholder: "Select", keepCurrent: true });
    workbook.fillSelect?.(document.getElementById("strategy-period-detail-owner"), ownerLookup.map((x) => ({ value: x.ownerId, label: x.displayName })), { placeholder: "Select owner", keepCurrent: true });
    workbook.fillSelect?.(document.getElementById("strategy-period-detail-review"), lookups.reviewCadences || [], { placeholder: "Select", keepCurrent: true });
    workbook.fillSelect?.(document.getElementById("strategy-period-detail-company"), workbook.companyOptions?.() || [], { placeholder: "Select company", keepCurrent: true });
    workbook.fillSelect?.(document.getElementById("strategy-period-detail-bu"), lookups.businessUnits || [], { placeholder: "Select business unit", keepCurrent: true });
    workbook.fillSelect?.(document.getElementById("strategy-period-detail-region"), lookups.regions || [], { placeholder: "Select region", keepCurrent: true });
    render();
    await loadUsageSummary();
  }

  document.getElementById("strategy-period-detail-edit")?.addEventListener("click", () => { fillForm(); modal.show(); });
  document.getElementById("strategy-period-detail-save")?.addEventListener("click", async () => {
    try {
      await api.updateStrategyPeriod(periodId, payload());
      modal.hide();
      notify("Strategy period updated.");
      await load();
    } catch (err) { showError(err, "Could not update strategy period."); }
  });
  document.getElementById("strategy-period-detail-activate")?.addEventListener("click", async () => {
    try {
      await api.activatePeriod(periodId);
      notify("Strategy period activated.");
      await load();
    } catch (err) { showError(err, "Could not activate strategy period."); }
  });
  document.getElementById("strategy-period-detail-archive")?.addEventListener("click", async () => {
    try {
      if (usageSnapshot.goals > 0 || usageSnapshot.objectives > 0) {
        showError(null, `Cannot archive: this strategy period is in use by ${usageSnapshot.goals} goal(s) and ${usageSnapshot.objectives} objective(s).`);
        return;
      }
      await api.archivePeriod(periodId);
      notify("Strategy period archived.");
      await load();
    } catch (err) { showError(err, "Could not archive strategy period."); }
  });

  load().catch((err) => showError(err, "Could not load strategy period detail."));
})(window, document);
