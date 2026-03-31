(function (window, document) {
  "use strict";

  const periodId = String(window.strategyPeriodDetailId || "").trim();
  const api = window.strategyPlanningApi;
  const goalsApi = window.strategyGoalsApi;
  const objectivesApi = window.strategyObjectivesApi;
  const ui = window.enterpriseStrategyUi || {};
  const workbook = window.enterpriseWorkbookOptions || {};
  const modalEl = document.getElementById("strategyPeriodDetailEditorModal");
  const modal = modalEl ? new bootstrap.Modal(modalEl) : null;

  const readinessIndicatorEl = document.getElementById("strategy-period-detail-readiness-indicator");
  const readinessTextEl = document.getElementById("strategy-period-detail-readiness-text");
  const readinessMissingEl = document.getElementById("strategy-period-detail-readiness-missing");
  const readinessBlockersEl = document.getElementById("strategy-period-detail-readiness-blockers");
  const identityStateEl = document.getElementById("strategy-period-detail-sec-identity-state");
  const scopeStateEl = document.getElementById("strategy-period-detail-sec-scope-state");
  const timingStateEl = document.getElementById("strategy-period-detail-sec-timing-state");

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
  function isoDate(v) { return text(v).slice(0, 10); }
  function parseDateValue(raw) {
    const s = text(raw);
    if (!s) return null;
    const iso = s.match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (iso) {
      const y = Number(iso[1]);
      const m = Number(iso[2]);
      const d = Number(iso[3]);
      const dt = new Date(y, m - 1, d);
      return dt.getFullYear() === y && dt.getMonth() === m - 1 && dt.getDate() === d ? dt : null;
    }
    const dmy = s.match(/^(\d{2})[./-](\d{2})[./-](\d{4})$/);
    if (dmy) {
      const d = Number(dmy[1]);
      const m = Number(dmy[2]);
      const y = Number(dmy[3]);
      const dt = new Date(y, m - 1, d);
      return dt.getFullYear() === y && dt.getMonth() === m - 1 && dt.getDate() === d ? dt : null;
    }
    const fallback = new Date(s);
    return Number.isNaN(fallback.getTime()) ? null : fallback;
  }
  function notify(message, kind) { ui.notify?.(message, kind || "success"); }
  function showError(err, fallback) { notify(ui.getErrorMessage?.(err, fallback) || fallback, "danger"); }
  function byId(id) { return document.getElementById(id); }
  function statusPill(status) {
    const normalized = text(status).toLowerCase();
    if (normalized === "active") return { cls: "es-status-pill is-active", label: "Active" };
    if (normalized === "draft") return { cls: "es-status-pill is-draft", label: "Draft" };
    if (normalized === "archived") return { cls: "es-status-pill is-archived", label: "Archived" };
    return { cls: "es-status-pill is-info", label: text(status) || "-" };
  }

  function cycleById(id) {
    const key = text(id).toLowerCase();
    return cycles.find((x) => text(x.id).toLowerCase() === key) || null;
  }
  function cycleLabel(id) {
    const row = cycleById(id);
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
    const fromPositions = workbook.positionDisplayName?.(value);
    if (text(fromPositions)) return text(fromPositions);
    if (typeof value === "string") return text(value);
    return text(value.positionName || value.name || value.roleName || value.title || value.code || value.id || "");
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

  function setSectionState(el, ok) {
    if (!el) return;
    el.className = `es-status-pill ${ok ? "is-ready" : "is-blocked"}`;
    el.textContent = ok ? "Complete" : "Blocked";
  }
  function renderReadinessList(el, items) {
    if (!el) return;
    const list = (items || []).filter(Boolean);
    if (!list.length) {
      el.innerHTML = '<li class="text-muted">None</li>';
      return;
    }
    el.innerHTML = list.map((x) => `<li>${x}</li>`).join("");
  }
  function clearFormError() {
    const host = byId("strategy-period-detail-form-error");
    if (!host) return;
    host.classList.add("d-none");
    host.innerHTML = "";
  }
  function showFormError(messages) {
    const host = byId("strategy-period-detail-form-error");
    if (!host) return;
    const list = (messages || []).filter(Boolean);
    if (!list.length) return clearFormError();
    host.classList.remove("d-none");
    host.innerHTML = `<strong>Could not update Strategy Period.</strong><ul class="mb-0">${list.map((x) => `<li>${x}</li>`).join("")}</ul>`;
  }

  function collectReadiness() {
    const payload = payload();
    const missing = [];
    if (!payload.planningCycleId) missing.push("Parent Planning Cycle");
    if (!payload.name) missing.push("Name");
    if (!payload.ownerEmployeeId) missing.push("Owner (Employee)");
    if (!payload.companyId) missing.push("Company");
    if (!payload.reviewCadence) missing.push("Review Cadence");
    if (!payload.startDate) missing.push("Start Date");
    if (!payload.endDate) missing.push("End Date");

    const blockers = [];
    const startDt = parseDateValue(payload.startDate);
    const endDt = parseDateValue(payload.endDate);
    if (startDt && endDt && endDt.getTime() < startDt.getTime()) {
      blockers.push("End Date must be on or after Start Date.");
    }
    const parent = cycleById(payload.planningCycleId);
    const cycleFrom = parseDateValue(parent?.effectiveFrom);
    const cycleTo = parseDateValue(parent?.effectiveTo);
    if (startDt && cycleFrom && startDt.getTime() < cycleFrom.getTime()) {
      blockers.push("Start Date is before parent planning cycle Effective From.");
    }
    if (endDt && cycleTo && endDt.getTime() > cycleTo.getTime()) {
      blockers.push("End Date is after parent planning cycle Effective To.");
    }

    const identityReady = Boolean(payload.planningCycleId && payload.name && payload.ownerEmployeeId);
    const scopeReady = Boolean(payload.companyId);
    const timingReady = Boolean(payload.reviewCadence && payload.startDate && payload.endDate) && blockers.length === 0;
    const ready = missing.length === 0 && blockers.length === 0;
    return { payload, missing, blockers, identityReady, scopeReady, timingReady, ready };
  }

  function updateReadiness() {
    const snapshot = collectReadiness();
    if (readinessIndicatorEl) {
      readinessIndicatorEl.className = `es-status-pill ${snapshot.ready ? "is-ready" : "is-blocked"}`;
      readinessIndicatorEl.textContent = `Readiness: ${snapshot.ready ? "Ready" : "Blocked"}`;
    }
    if (readinessTextEl) {
      readinessTextEl.textContent = snapshot.ready
        ? "Strategy period changes are ready to save."
        : "Resolve required fields and conflicts before saving.";
    }
    renderReadinessList(readinessMissingEl, snapshot.missing);
    renderReadinessList(readinessBlockersEl, snapshot.blockers);
    setSectionState(identityStateEl, snapshot.identityReady);
    setSectionState(scopeStateEl, snapshot.scopeReady);
    setSectionState(timingStateEl, snapshot.timingReady);
    return snapshot;
  }

  function render() {
    const badge = byId("strategy-period-status-badge");
    const metadata = byId("strategy-period-detail-metadata");
    if (!period) {
      if (badge) {
        badge.className = "es-status-pill is-info";
        badge.textContent = "-";
      }
      if (metadata) metadata.textContent = "Strategy period not found.";
      syncDetailActionButtons();
      return;
    }
    const status = statusPill(period.status);
    if (badge) {
      badge.className = status.cls;
      badge.textContent = status.label;
    }
    if (metadata) {
      metadata.innerHTML = `
      <div class="es-meta-grid">
        <div class="es-meta-item"><span class="es-meta-label">Name</span><div class="es-meta-value">${period.name || "-"}</div></div>
        <div class="es-meta-item"><span class="es-meta-label">Code</span><div class="es-meta-value">${period.code || "-"}</div></div>
        <div class="es-meta-item"><span class="es-meta-label">Parent Planning Cycle</span><div class="es-meta-value">${cycleLabel(period.planningCycleId)}</div></div>
        <div class="es-meta-item"><span class="es-meta-label">Owner</span><div class="es-meta-value">${ownerLabel(period.ownerEmployeeId)}</div></div>
        <div class="es-meta-item"><span class="es-meta-label">Company</span><div class="es-meta-value">${companyLabel(period.companyId)}</div></div>
        <div class="es-meta-item"><span class="es-meta-label">Business Unit / Function</span><div class="es-meta-value">${period.businessUnitId || "-"}</div></div>
        <div class="es-meta-item"><span class="es-meta-label">Region / Geography</span><div class="es-meta-value">${period.regionId || "-"}</div></div>
        <div class="es-meta-item"><span class="es-meta-label">Review Cadence</span><div class="es-meta-value">${period.reviewCadence || "-"}</div></div>
        <div class="es-meta-item"><span class="es-meta-label">Start Date</span><div class="es-meta-value">${fmtDate(period.startDate)}</div></div>
        <div class="es-meta-item"><span class="es-meta-label">End Date</span><div class="es-meta-value">${fmtDate(period.endDate)}</div></div>
        <div class="es-meta-item"><span class="es-meta-label">Default for Scope</span><div class="es-meta-value">${period.isDefaultForScope ? "Yes" : "No"}</div></div>
        <div class="es-meta-item"><span class="es-meta-label">Notes</span><div class="es-meta-value">${period.notes || "-"}</div></div>
      </div>
    `;
    }
    syncDetailActionButtons();
  }

  function syncDetailActionButtons() {
    const editBtn = byId("strategy-period-detail-edit");
    const activateBtn = byId("strategy-period-detail-activate");
    const archiveBtn = byId("strategy-period-detail-archive");
    const status = text(period?.status).toLowerCase();
    const canEdit = status === "draft" || status === "active";
    const canActivate = status === "draft";
    const canArchive = status === "draft" || status === "active";
    const archiveBlockedByUsage = usageSnapshot.goals > 0 || usageSnapshot.objectives > 0;

    if (editBtn) editBtn.classList.toggle("d-none", !canEdit);
    if (activateBtn) activateBtn.classList.toggle("d-none", !canActivate);
    if (archiveBtn) {
      archiveBtn.classList.toggle("d-none", !canArchive);
      archiveBtn.disabled = canArchive && archiveBlockedByUsage;
      archiveBtn.title = archiveBlockedByUsage
        ? `Cannot archive while linked to ${usageSnapshot.goals} goal(s) and ${usageSnapshot.objectives} objective(s).`
        : "";
    }
  }

  function fillForm() {
    byId("strategy-period-detail-cycle").value = period?.planningCycleId || "";
    byId("strategy-period-detail-name").value = period?.name || "";
    byId("strategy-period-detail-code").value = period?.code || "";
    byId("strategy-period-detail-owner").value = period?.ownerEmployeeId || "";
    byId("strategy-period-detail-company").value = period?.companyId || "";
    byId("strategy-period-detail-bu").value = period?.businessUnitId || "";
    byId("strategy-period-detail-region").value = period?.regionId || "";
    byId("strategy-period-detail-start").value = isoDate(period?.startDate);
    byId("strategy-period-detail-end").value = isoDate(period?.endDate);
    byId("strategy-period-detail-review").value = period?.reviewCadence || "";
    byId("strategy-period-detail-default").checked = Boolean(period?.isDefaultForScope);
    byId("strategy-period-detail-notes").value = period?.notes || "";
    clearFormError();
    updateReadiness();
  }

  function payload() {
    return {
      planningCycleId: text(byId("strategy-period-detail-cycle")?.value),
      name: text(byId("strategy-period-detail-name")?.value),
      code: text(byId("strategy-period-detail-code")?.value),
      ownerEmployeeId: text(byId("strategy-period-detail-owner")?.value),
      companyId: text(byId("strategy-period-detail-company")?.value),
      businessUnitId: text(byId("strategy-period-detail-bu")?.value) || null,
      regionId: text(byId("strategy-period-detail-region")?.value) || null,
      startDate: text(byId("strategy-period-detail-start")?.value),
      endDate: text(byId("strategy-period-detail-end")?.value),
      reviewCadence: text(byId("strategy-period-detail-review")?.value),
      isDefaultForScope: Boolean(byId("strategy-period-detail-default")?.checked),
      notes: text(byId("strategy-period-detail-notes")?.value),
      status: period?.status || "Draft",
      scenarioType: period?.scenarioType || null,
      versionLabel: period?.versionLabel || null
    };
  }

  async function loadUsageSummary() {
    const box = byId("strategy-period-usage-summary");
    const goalsChip = byId("strategy-period-usage-goals-chip");
    const objectivesChip = byId("strategy-period-usage-objectives-chip");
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
      if (box) {
        box.textContent = `Goals using this Strategy Period: ${goalIds.length}. Objectives inheriting via those goals: ${objectivesViaGoals}.`;
      }
      if (goalsChip) goalsChip.textContent = `Goals: ${goalIds.length}`;
      if (objectivesChip) objectivesChip.textContent = `Objectives: ${objectivesViaGoals}`;
      usageSnapshot = { goals: goalIds.length, objectives: objectivesViaGoals };
      syncDetailActionButtons();
    } catch {
      if (box) box.textContent = "Usage summary unavailable.";
      usageSnapshot = { goals: 0, objectives: 0 };
      syncDetailActionButtons();
    }
  }

  function renderConstraintsSummary() {
    const box = byId("strategy-period-constraints-summary");
    if (!box || !period) return;
    const parent = cycleById(period.planningCycleId);
    const parentFrom = parseDateValue(parent?.effectiveFrom);
    const parentTo = parseDateValue(parent?.effectiveTo);
    const periodFrom = parseDateValue(period.startDate);
    const periodTo = parseDateValue(period.endDate);
    const issues = [];
    if (periodFrom && periodTo && periodTo.getTime() < periodFrom.getTime()) issues.push("Date range conflict: End Date is before Start Date.");
    if (parentFrom && periodFrom && periodFrom.getTime() < parentFrom.getTime()) issues.push("Scope-date conflict: Start Date is before parent cycle Effective From.");
    if (parentTo && periodTo && periodTo.getTime() > parentTo.getTime()) issues.push("Scope-date conflict: End Date is after parent cycle Effective To.");
    const assignable = text(period.status).toLowerCase() === "active" ? "Eligible for goal assignment (subject to scope/date fit)." : "Not assignable until status is Active.";
    const usageGuard = usageSnapshot.goals > 0 || usageSnapshot.objectives > 0
      ? `Archive guard: currently in use by ${usageSnapshot.goals} goal(s) and ${usageSnapshot.objectives} objective(s).`
      : "Archive guard: no linked usage detected.";
    box.innerHTML = `
      <div class="mb-2">${assignable}</div>
      <div class="mb-2">${usageGuard}</div>
      ${issues.length ? `<div>${issues.map((x) => `<div>${x}</div>`).join("")}</div>` : '<div>No blocking constraints detected.</div>'}
    `;
  }

  async function load() {
    await workbook.ensureUsersLoaded?.();
    await workbook.ensurePositionsLoaded?.();
    const [l, c, p] = await Promise.all([
      window.strategyEnterpriseMetaApi?.lookups?.().catch(() => ({})),
      api.listCycles().catch(() => []),
      api.getStrategyPeriod(periodId)
    ]);
    lookups = l || {};
    ownerLookup = ownerReferencesFromSources();
    cycles = Array.isArray(c) ? c : [];
    period = p || null;

    workbook.fillSelect?.(byId("strategy-period-detail-cycle"), cycles.map((x) => ({ value: x.id, label: `${x.code} - ${x.name}` })), { placeholder: "Select", keepCurrent: true });
    workbook.fillSelect?.(byId("strategy-period-detail-owner"), ownerLookup.map((x) => ({ value: x.ownerId, label: x.displayName })), { placeholder: "Select owner", keepCurrent: true });
    workbook.fillSelect?.(byId("strategy-period-detail-review"), lookups.reviewCadences || [], { placeholder: "Select", keepCurrent: true });
    workbook.fillSelect?.(byId("strategy-period-detail-company"), workbook.companyOptions?.() || [], { placeholder: "Select company", keepCurrent: true });
    workbook.fillSelect?.(byId("strategy-period-detail-bu"), lookups.businessUnits || [], { placeholder: "Select business unit", keepCurrent: true });
    workbook.fillSelect?.(byId("strategy-period-detail-region"), lookups.regions || [], { placeholder: "Select region", keepCurrent: true });
    render();
    await loadUsageSummary();
    renderConstraintsSummary();
    updateReadiness();
  }

  byId("strategy-period-detail-edit")?.addEventListener("click", () => {
    fillForm();
    modal.show();
  });
  byId("strategy-period-detail-save")?.addEventListener("click", async () => {
    try {
      const snapshot = updateReadiness();
      if (!snapshot.ready) {
        const messages = [...snapshot.missing.map((x) => `${x} is required.`), ...snapshot.blockers];
        showFormError(messages);
        return;
      }
      clearFormError();
      await api.updateStrategyPeriod(periodId, payload());
      modal.hide();
      notify("Strategy period updated.");
      await load();
    } catch (err) {
      showFormError(["Could not update strategy period."]);
      showError(err, "Could not update strategy period.");
    }
  });
  byId("strategy-period-detail-activate")?.addEventListener("click", async () => {
    try {
      await api.activatePeriod(periodId);
      notify("Strategy period activated.");
      await load();
    } catch (err) { showError(err, "Could not activate strategy period."); }
  });
  byId("strategy-period-detail-archive")?.addEventListener("click", async () => {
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

  ["strategy-period-detail-cycle", "strategy-period-detail-name", "strategy-period-detail-owner", "strategy-period-detail-company", "strategy-period-detail-bu", "strategy-period-detail-region", "strategy-period-detail-start", "strategy-period-detail-end", "strategy-period-detail-review", "strategy-period-detail-default"]
    .forEach((id) => byId(id)?.addEventListener("change", updateReadiness));
  byId("strategy-period-detail-notes")?.addEventListener("input", updateReadiness);
  byId("strategy-period-detail-name")?.addEventListener("input", updateReadiness);

  load().catch((err) => showError(err, "Could not load strategy period detail."));
})(window, document);
