(function (window, document) {
  "use strict";

  const cycleId = String(window.planningCycleDetailId || "").trim();
  const api = window.strategyPlanningApi;
  const goalsApi = window.strategyGoalsApi;
  const objectivesApi = window.strategyObjectivesApi;
  const ui = window.enterpriseStrategyUi || {};
  const workbook = window.enterpriseWorkbookOptions || {};
  const tableBody = document.querySelector("#planning-cycle-periods-table tbody");
  const editModalEl = document.getElementById("planningCycleDetailEditorModal");
  const addPeriodModalEl = document.getElementById("planningCycleAddPeriodModal");
  const editModal = editModalEl ? new bootstrap.Modal(editModalEl) : null;
  const addPeriodModal = addPeriodModalEl ? new bootstrap.Modal(addPeriodModalEl) : null;

  const detailReadinessIndicatorEl = document.getElementById("planning-cycle-detail-readiness-indicator");
  const detailReadinessTextEl = document.getElementById("planning-cycle-detail-readiness-text");
  const detailReadinessMissingEl = document.getElementById("planning-cycle-detail-readiness-missing");
  const detailReadinessBlockersEl = document.getElementById("planning-cycle-detail-readiness-blockers");
  const detailIdentityStateEl = document.getElementById("planning-cycle-detail-sec-identity-state");
  const detailHorizonStateEl = document.getElementById("planning-cycle-detail-sec-horizon-state");

  const addPeriodReadinessIndicatorEl = document.getElementById("cycle-period-readiness-indicator");
  const addPeriodReadinessTextEl = document.getElementById("cycle-period-readiness-text");
  const addPeriodReadinessMissingEl = document.getElementById("cycle-period-readiness-missing");
  const addPeriodReadinessBlockersEl = document.getElementById("cycle-period-readiness-blockers");
  const addPeriodIdentityStateEl = document.getElementById("cycle-period-sec-identity-state");
  const addPeriodScopeStateEl = document.getElementById("cycle-period-sec-scope-state");
  const addPeriodTimingStateEl = document.getElementById("cycle-period-sec-timing-state");

  let cycle = null;
  let periods = [];
  let lookups = {};
  let ownerRefs = [];

  function text(v) { return String(v || "").trim(); }
  function fmtDate(v) {
    if (!v) return "-";
    const d = new Date(v);
    return Number.isNaN(d.getTime()) ? "-" : d.toLocaleDateString();
  }
  function isoDate(v) { return text(v).slice(0, 10); }
  function notify(message, kind) { ui.notify?.(message, kind || "success"); }
  function showError(err, fallback) { notify(ui.getErrorMessage?.(err, fallback) || fallback, "danger"); }
  function byId(id) { return document.getElementById(id); }
  function isStatus(row, value) { return text(row?.status).toLowerCase() === value.toLowerCase(); }
  function statusPill(status) {
    const normalized = text(status).toLowerCase();
    if (normalized === "active") return { cls: "es-status-pill is-active", label: "Active" };
    if (normalized === "draft") return { cls: "es-status-pill is-draft", label: "Draft" };
    if (normalized === "archived") return { cls: "es-status-pill is-archived", label: "Archived" };
    return { cls: "es-status-pill is-info", label: text(status) || "-" };
  }

  function ownerLabel(ownerId) {
    const id = text(ownerId).toLowerCase();
    if (!id) return "-";
    const hit = ownerRefs.find((x) => text(x.ownerId || x.value).toLowerCase() === id);
    return text(hit?.displayName || hit?.label || ownerId);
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
  function companyLabel(companyId) {
    const options = workbook.companyOptions?.() || [];
    const hit = options.find((x) => text(x.value).toLowerCase() === text(companyId).toLowerCase());
    return hit?.label || companyId || "-";
  }
  function clearPeriodFormError() {
    const host = byId("cycle-period-form-error");
    if (!host) return;
    host.classList.add("d-none");
    host.innerHTML = "";
  }
  function showPeriodFormError(lines) {
    const host = byId("cycle-period-form-error");
    if (!host) return;
    const list = (lines || []).filter(Boolean);
    if (!list.length) return clearPeriodFormError();
    host.classList.remove("d-none");
    host.innerHTML = `<strong>Could not create Strategy Period.</strong><ul class="mb-0">${list.map((x) => `<li>${x}</li>`).join("")}</ul>`;
  }
  function clearCycleFormError() {
    const host = byId("planning-cycle-detail-form-error");
    if (!host) return;
    host.classList.add("d-none");
    host.innerHTML = "";
  }
  function showCycleFormError(lines) {
    const host = byId("planning-cycle-detail-form-error");
    if (!host) return;
    const list = (lines || []).filter(Boolean);
    if (!list.length) return clearCycleFormError();
    host.classList.remove("d-none");
    host.innerHTML = `<strong>Could not update Planning Cycle.</strong><ul class="mb-0">${list.map((x) => `<li>${x}</li>`).join("")}</ul>`;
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

  function normalizeCodePart(value) {
    return text(value).toUpperCase().replace(/[^A-Z0-9]+/g, "").slice(0, 6);
  }

  function autoPeriodCode() {
    const cyclePart = normalizeCodePart(cycle?.name || "CYCLE");
    const namePart = normalizeCodePart(document.getElementById("cycle-period-name")?.value || "PERIOD");
    const stamp = Date.now().toString().slice(-6);
    return `SP-${cyclePart || "CYCLE"}-${namePart || "PERIOD"}-${stamp}`;
  }

  function cyclePayload() {
    return {
      name: text(document.getElementById("planning-cycle-detail-name")?.value),
      code: text(document.getElementById("planning-cycle-detail-code")?.value),
      planningCycleType: text(document.getElementById("planning-cycle-detail-type")?.value),
      ownerId: text(document.getElementById("planning-cycle-detail-owner")?.value),
      description: text(document.getElementById("planning-cycle-detail-description")?.value),
      effectiveFrom: text(document.getElementById("planning-cycle-detail-effective-from")?.value),
      effectiveTo: text(document.getElementById("planning-cycle-detail-effective-to")?.value),
      status: cycle?.status || "Draft"
    };
  }

  function periodPayload() {
    const codeEl = document.getElementById("cycle-period-code");
    if (codeEl && !text(codeEl.value)) {
      codeEl.value = autoPeriodCode();
    }
    return {
      planningCycleId: cycleId,
      name: text(document.getElementById("cycle-period-name")?.value),
      code: text(document.getElementById("cycle-period-code")?.value),
      ownerEmployeeId: text(document.getElementById("cycle-period-owner")?.value),
      companyId: text(document.getElementById("cycle-period-company")?.value),
      businessUnitId: text(document.getElementById("cycle-period-bu")?.value) || null,
      regionId: text(document.getElementById("cycle-period-region")?.value) || null,
      startDate: text(document.getElementById("cycle-period-start")?.value),
      endDate: text(document.getElementById("cycle-period-end")?.value),
      reviewCadence: text(document.getElementById("cycle-period-review")?.value),
      status: "Draft",
      isDefaultForScope: Boolean(byId("cycle-period-default")?.checked),
      notes: text(document.getElementById("cycle-period-notes")?.value)
    };
  }

  function collectCycleEditReadiness() {
    const payload = cyclePayload();
    const missing = [];
    if (!payload.name) missing.push("Name");
    if (!payload.planningCycleType) missing.push("Planning Cycle Type");
    if (!payload.ownerId) missing.push("Owner (Employee)");
    if (!payload.effectiveFrom) missing.push("Effective From");
    if (!payload.effectiveTo) missing.push("Effective To");
    const blockers = [];
    if (payload.effectiveFrom && payload.effectiveTo && payload.effectiveTo < payload.effectiveFrom) {
      blockers.push("Effective To must be on or after Effective From.");
    }
    const identityReady = Boolean(payload.name && payload.planningCycleType && payload.ownerId);
    const horizonReady = Boolean(payload.effectiveFrom && payload.effectiveTo) && blockers.length === 0;
    const ready = missing.length === 0 && blockers.length === 0;
    return { payload, missing, blockers, identityReady, horizonReady, ready };
  }

  function updateCycleEditReadiness() {
    const snapshot = collectCycleEditReadiness();
    if (detailReadinessIndicatorEl) {
      detailReadinessIndicatorEl.className = `es-status-pill ${snapshot.ready ? "is-ready" : "is-blocked"}`;
      detailReadinessIndicatorEl.textContent = `Readiness: ${snapshot.ready ? "Ready" : "Blocked"}`;
    }
    if (detailReadinessTextEl) {
      detailReadinessTextEl.textContent = snapshot.ready
        ? "Planning cycle changes are ready to save."
        : "Resolve required fields and horizon blockers.";
    }
    renderReadinessList(detailReadinessMissingEl, snapshot.missing);
    renderReadinessList(detailReadinessBlockersEl, snapshot.blockers);
    setSectionState(detailIdentityStateEl, snapshot.identityReady);
    setSectionState(detailHorizonStateEl, snapshot.horizonReady);
    return snapshot;
  }

  function collectAddPeriodReadiness() {
    const payload = periodPayload();
    const missing = [];
    if (!payload.name) missing.push("Name");
    if (!payload.ownerEmployeeId) missing.push("Owner (Employee)");
    if (!payload.companyId) missing.push("Company");
    if (!payload.reviewCadence) missing.push("Review Cadence");
    if (!payload.startDate) missing.push("Start Date");
    if (!payload.endDate) missing.push("End Date");

    const blockers = [];
    if (payload.startDate && payload.endDate && payload.endDate < payload.startDate) {
      blockers.push("End Date must be on or after Start Date.");
    }
    const cycleFrom = isoDate(cycle?.effectiveFrom);
    const cycleTo = isoDate(cycle?.effectiveTo);
    if (payload.startDate && cycleFrom && payload.startDate < cycleFrom) {
      blockers.push("Start Date is before parent cycle Effective From.");
    }
    if (payload.endDate && cycleTo && payload.endDate > cycleTo) {
      blockers.push("End Date is after parent cycle Effective To.");
    }

    const identityReady = Boolean(payload.name && payload.ownerEmployeeId);
    const scopeReady = Boolean(payload.companyId);
    const timingReady = Boolean(payload.reviewCadence && payload.startDate && payload.endDate) && blockers.length === 0;
    const ready = missing.length === 0 && blockers.length === 0;
    return { payload, missing, blockers, identityReady, scopeReady, timingReady, ready };
  }

  function updateAddPeriodReadiness() {
    const snapshot = collectAddPeriodReadiness();
    if (addPeriodReadinessIndicatorEl) {
      addPeriodReadinessIndicatorEl.className = `es-status-pill ${snapshot.ready ? "is-ready" : "is-blocked"}`;
      addPeriodReadinessIndicatorEl.textContent = `Readiness: ${snapshot.ready ? "Ready" : "Blocked"}`;
    }
    if (addPeriodReadinessTextEl) {
      const from = isoDate(cycle?.effectiveFrom);
      const to = isoDate(cycle?.effectiveTo);
      addPeriodReadinessTextEl.textContent = snapshot.ready
        ? "Strategy period can be created."
        : `Complete required fields and keep dates inside cycle horizon${from && to ? ` (${from} to ${to})` : ""}.`;
    }
    renderReadinessList(addPeriodReadinessMissingEl, snapshot.missing);
    renderReadinessList(addPeriodReadinessBlockersEl, snapshot.blockers);
    setSectionState(addPeriodIdentityStateEl, snapshot.identityReady);
    setSectionState(addPeriodScopeStateEl, snapshot.scopeReady);
    setSectionState(addPeriodTimingStateEl, snapshot.timingReady);
    return snapshot;
  }

  function renderCycle() {
    const badge = document.getElementById("planning-cycle-status-badge");
    const box = document.getElementById("planning-cycle-detail-metadata");
    if (!cycle) {
      if (badge) {
        badge.className = "es-status-pill is-info";
        badge.textContent = "-";
      }
      if (box) box.textContent = "Planning cycle not found.";
      return;
    }
    if (badge) {
      const status = statusPill(cycle.status);
      badge.className = status.cls;
      badge.textContent = status.label;
    }
    if (!box) return;
    box.innerHTML = `
      <div class="es-meta-grid">
        <div class="es-meta-item"><span class="es-meta-label">Code</span><div class="es-meta-value">${cycle.code || "-"}</div></div>
        <div class="es-meta-item"><span class="es-meta-label">Name</span><div class="es-meta-value">${cycle.name || "-"}</div></div>
        <div class="es-meta-item"><span class="es-meta-label">Planning Cycle Type</span><div class="es-meta-value">${cycle.planningCycleType || "-"}</div></div>
        <div class="es-meta-item"><span class="es-meta-label">Owner</span><div class="es-meta-value">${ownerLabel(cycle.ownerId)}</div></div>
        <div class="es-meta-item"><span class="es-meta-label">Effective From</span><div class="es-meta-value">${fmtDate(cycle.effectiveFrom)}</div></div>
        <div class="es-meta-item"><span class="es-meta-label">Effective To</span><div class="es-meta-value">${fmtDate(cycle.effectiveTo)}</div></div>
        <div class="es-meta-item"><span class="es-meta-label">Description</span><div class="es-meta-value">${cycle.description || "-"}</div></div>
        <div class="es-meta-item"><span class="es-meta-label">Updated On</span><div class="es-meta-value">${fmtDate(cycle.updatedOn || cycle.updatedAt)}</div></div>
      </div>
    `;
  }

  async function renderUsageSummary() {
    const summaryEl = byId("planning-cycle-usage-summary");
    const goalsChip = byId("planning-cycle-usage-goals");
    const objectivesChip = byId("planning-cycle-usage-objectives");
    const periodsChip = byId("planning-cycle-usage-periods");
    const periodIds = new Set((periods || []).map((x) => text(x.id)).filter(Boolean));
    let goalsCount = 0;
    let objectivesCount = 0;
    if (periodIds.size) {
      try {
        const [goalsResp, objectivesResp] = await Promise.all([
          goalsApi?.list?.("").catch(() => null),
          objectivesApi?.list?.("").catch(() => null)
        ]);
        const goals = Array.isArray(goalsResp?.items) ? goalsResp.items : [];
        const objectives = Array.isArray(objectivesResp?.items) ? objectivesResp.items : [];
        const scopedGoalIds = goals
          .filter((g) => periodIds.has(text(g?.strategyPeriodId)))
          .map((g) => text(g.id))
          .filter(Boolean);
        goalsCount = scopedGoalIds.length;
        objectivesCount = objectives.filter((o) => scopedGoalIds.includes(text(o.parentGoalId))).length;
      } catch {
        // Keep fallback counts.
      }
    }
    if (goalsChip) goalsChip.textContent = `Goals: ${goalsCount}`;
    if (objectivesChip) objectivesChip.textContent = `Objectives: ${objectivesCount}`;
    if (periodsChip) periodsChip.textContent = `Strategy Periods: ${periods.length}`;
    if (summaryEl) {
      const from = isoDate(cycle?.effectiveFrom);
      const to = isoDate(cycle?.effectiveTo);
      summaryEl.textContent = periodIds.size
        ? `This cycle has ${periods.length} linked strategy period(s) with ${goalsCount} linked goal(s) and ${objectivesCount} downstream objective(s). Horizon: ${from || "-"} to ${to || "-"}.`
        : "No linked strategy periods yet. Add a strategy period to begin downstream goal/objective usage.";
    }
  }

  function renderPeriods() {
    if (!tableBody) return;
    if (!periods.length) {
      tableBody.innerHTML = `
        <tr>
          <td colspan="10" class="text-center py-4">
            <div class="es-empty-state-title mb-1">No linked strategy periods</div>
            <div class="es-empty-state-note">Use “Add Strategy Period” to create the first scoped period for this cycle.</div>
          </td>
        </tr>`;
      if (byId("planning-cycle-linked-total")) byId("planning-cycle-linked-total").textContent = "0 total";
      if (byId("planning-cycle-linked-active")) byId("planning-cycle-linked-active").textContent = "0 active";
      if (byId("planning-cycle-linked-draft")) byId("planning-cycle-linked-draft").textContent = "0 draft";
      if (byId("planning-cycle-linked-archived")) byId("planning-cycle-linked-archived").textContent = "0 archived";
      return;
    }
    const active = periods.filter((x) => isStatus(x, "Active")).length;
    const draft = periods.filter((x) => isStatus(x, "Draft")).length;
    const archived = periods.filter((x) => isStatus(x, "Archived")).length;
    if (byId("planning-cycle-linked-total")) byId("planning-cycle-linked-total").textContent = `${periods.length} total`;
    if (byId("planning-cycle-linked-active")) byId("planning-cycle-linked-active").textContent = `${active} active`;
    if (byId("planning-cycle-linked-draft")) byId("planning-cycle-linked-draft").textContent = `${draft} draft`;
    if (byId("planning-cycle-linked-archived")) byId("planning-cycle-linked-archived").textContent = `${archived} archived`;
    tableBody.innerHTML = periods.map((p) => `
      <tr>
        <td>${p.code || ""}</td>
        <td>${p.name || ""}</td>
        <td>${companyLabel(p.companyId)}</td>
        <td>${p.businessUnitId || "-"}</td>
        <td>${p.regionId || "-"}</td>
        <td>${fmtDate(p.startDate)}</td>
        <td>${fmtDate(p.endDate)}</td>
        <td>${p.reviewCadence || "-"}</td>
        <td><span class="${statusPill(p.status).cls}">${statusPill(p.status).label}</span></td>
        <td class="text-end"><a class="btn btn-sm btn-outline-secondary" href="/management-governance/enterprise-strategy-business-performance/planning/strategy-periods/${encodeURIComponent(p.id)}">Open</a></td>
      </tr>
    `).join("");
  }

  function fillEditForm() {
    document.getElementById("planning-cycle-detail-name").value = cycle?.name || "";
    document.getElementById("planning-cycle-detail-code").value = cycle?.code || "";
    document.getElementById("planning-cycle-detail-type").value = cycle?.planningCycleType || "";
    document.getElementById("planning-cycle-detail-owner").value = cycle?.ownerId || "";
    document.getElementById("planning-cycle-detail-description").value = cycle?.description || "";
    document.getElementById("planning-cycle-detail-effective-from").value = isoDate(cycle?.effectiveFrom);
    document.getElementById("planning-cycle-detail-effective-to").value = isoDate(cycle?.effectiveTo);
    clearCycleFormError();
    updateCycleEditReadiness();
  }

  function resetAddPeriodForm() {
    ["cycle-period-name", "cycle-period-code", "cycle-period-owner", "cycle-period-company", "cycle-period-bu", "cycle-period-region", "cycle-period-review", "cycle-period-start", "cycle-period-end", "cycle-period-notes"]
      .forEach((id) => { const el = byId(id); if (el) el.value = ""; });
    if (byId("cycle-period-default")) byId("cycle-period-default").checked = false;
    if (byId("cycle-period-code")) byId("cycle-period-code").value = autoPeriodCode();
    clearPeriodFormError();
    updateAddPeriodReadiness();
  }

  async function load() {
    await workbook.ensureUsersLoaded?.();
    await workbook.ensurePositionsLoaded?.();
    const [l, c, list] = await Promise.all([
      window.strategyEnterpriseMetaApi?.lookups?.().catch(() => ({})),
      api.getCycle(cycleId),
      api.listStrategyPeriods(cycleId).catch(() => [])
    ]);
    lookups = l || {};
    ownerRefs = ownerReferencesFromSources();
    cycle = c || null;
    periods = Array.isArray(list) ? list : [];
    workbook.fillSelect?.(document.getElementById("planning-cycle-detail-type"), lookups.planningCycleTypes || [], { placeholder: "Select", keepCurrent: true });
    workbook.fillSelect?.(document.getElementById("planning-cycle-detail-owner"), ownerRefs.map((x) => ({ value: x.ownerId, label: x.displayName })), { placeholder: "Select owner", keepCurrent: true });
    workbook.fillSelect?.(document.getElementById("cycle-period-review"), lookups.reviewCadences || [], { placeholder: "Select", keepCurrent: true });
    workbook.fillSelect?.(document.getElementById("cycle-period-owner"), ownerRefs.map((x) => ({ value: x.ownerId, label: x.displayName })), { placeholder: "Select owner", keepCurrent: true });
    workbook.fillSelect?.(document.getElementById("cycle-period-company"), workbook.companyOptions?.() || [], { placeholder: "Select company", keepCurrent: true });
    workbook.fillSelect?.(document.getElementById("cycle-period-bu"), lookups.businessUnits || [], { placeholder: "Select business unit", keepCurrent: true });
    workbook.fillSelect?.(document.getElementById("cycle-period-region"), lookups.regions || [], { placeholder: "Select region", keepCurrent: true });
    renderCycle();
    renderPeriods();
    await renderUsageSummary();
    updateCycleEditReadiness();
    updateAddPeriodReadiness();
  }

  async function saveCycle() {
    try {
      clearCycleFormError();
      const snapshot = collectCycleEditReadiness();
      if (!snapshot.ready) {
        const lines = [...snapshot.missing.map((x) => `${x} is required.`), ...snapshot.blockers];
        showCycleFormError(lines);
        updateCycleEditReadiness();
        return;
      }
      await api.updateCycle(cycleId, snapshot.payload);
      editModal.hide();
      notify("Planning cycle updated.");
      await load();
    } catch (err) {
      showCycleFormError(["Could not update planning cycle."]);
      updateCycleEditReadiness();
      showError(err, "Could not update planning cycle.");
    }
  }

  async function createPeriod() {
    try {
      clearPeriodFormError();
      const snapshot = collectAddPeriodReadiness();
      if (!snapshot.ready) {
        const lines = [...snapshot.missing.map((x) => `${x} is required.`), ...snapshot.blockers];
        showPeriodFormError(lines);
        updateAddPeriodReadiness();
        return;
      }
      await api.createStrategyPeriod(snapshot.payload);
      addPeriodModal.hide();
      notify("Strategy period created.");
      await load();
    } catch (err) {
      const payload = err?.payload;
      const errors = payload?.errors || payload?.Errors || {};
      const lines = [];
      Object.values(errors).forEach((val) => {
        if (Array.isArray(val)) val.forEach((m) => lines.push(text(m)));
        else if (val) lines.push(text(val));
      });
      if (!lines.length && payload?.message) lines.push(text(payload.message));
      showPeriodFormError(lines.length ? lines : ["Could not create strategy period."]);
      updateAddPeriodReadiness();
      showError(err, lines[0] || "Could not create strategy period.");
    }
  }

  document.getElementById("planning-cycle-detail-edit")?.addEventListener("click", () => {
    fillEditForm();
    editModal.show();
  });
  document.getElementById("planning-cycle-detail-save")?.addEventListener("click", saveCycle);
  document.getElementById("planning-cycle-add-period")?.addEventListener("click", () => {
    resetAddPeriodForm();
    addPeriodModal.show();
  });
  document.getElementById("cycle-period-save")?.addEventListener("click", createPeriod);
  document.getElementById("planning-cycle-detail-archive")?.addEventListener("click", async () => {
    try {
      await api.archiveCycle(cycleId);
      notify("Planning cycle archived.");
      await load();
    } catch (err) { showError(err, "Could not archive planning cycle."); }
  });
  document.getElementById("planning-cycle-detail-activate")?.addEventListener("click", async () => {
    try {
      await api.activateCycle(cycleId);
      notify("Planning cycle activated.");
      await load();
    } catch (err) { showError(err, "Could not activate planning cycle."); }
  });

  ["planning-cycle-detail-name", "planning-cycle-detail-type", "planning-cycle-detail-owner", "planning-cycle-detail-effective-from", "planning-cycle-detail-effective-to", "planning-cycle-detail-description"]
    .forEach((id) => byId(id)?.addEventListener(id.includes("description") || id.includes("name") ? "input" : "change", updateCycleEditReadiness));
  ["cycle-period-name", "cycle-period-owner", "cycle-period-company", "cycle-period-bu", "cycle-period-region", "cycle-period-review", "cycle-period-start", "cycle-period-end", "cycle-period-default"]
    .forEach((id) => byId(id)?.addEventListener("change", updateAddPeriodReadiness));
  byId("cycle-period-notes")?.addEventListener("input", updateAddPeriodReadiness);
  byId("cycle-period-name")?.addEventListener("input", () => {
    const codeEl = byId("cycle-period-code");
    if (codeEl) codeEl.value = autoPeriodCode();
    updateAddPeriodReadiness();
  });

  load().catch((err) => showError(err, "Could not load planning cycle detail."));
})(window, document);
