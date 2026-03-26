(function (window, document) {
  "use strict";

  const api = window.strategyPlanningApi;
  const ui = window.enterpriseStrategyUi || {};
  const workbook = window.enterpriseWorkbookOptions || {};
  const tableBody = document.querySelector("#strategy-periods-table tbody");
  const modal = new bootstrap.Modal(document.getElementById("strategyPeriodEditorModal"));

  let lookups = {};
  let cycles = [];
  let periods = [];
  let goals = [];
  let objectives = [];
  let companyCache = [];
  let editId = "";
  let searchTimer = null;
  let ownerLookup = [];
  const editableFieldIds = [
    "strategy-period-cycle",
    "strategy-period-name",
    "strategy-period-code",
    "strategy-period-owner",
    "strategy-period-company",
    "strategy-period-start",
    "strategy-period-end",
    "strategy-period-review"
  ];

  function text(v) { return String(v || "").trim(); }
  function fmtDate(v) {
    if (!v) return "-";
    const d = new Date(v);
    return Number.isNaN(d.getTime()) ? "-" : d.toLocaleDateString();
  }
  function notify(message, kind) { ui.notify?.(message, kind || "success"); }
  function showError(err, fallback) { notify(ui.getErrorMessage?.(err, fallback) || fallback, "danger"); }
  const byId = (id) => document.getElementById(id);
  const isStatus = (row, value) => text(row?.status).toLowerCase() === value.toLowerCase();
  function statusBadge(status) {
    const normalized = text(status).toLowerCase();
    if (normalized === "active") return '<span class="badge bg-label-success">Active</span>';
    if (normalized === "draft") return '<span class="badge bg-label-warning">Draft</span>';
    if (normalized === "archived") return '<span class="badge bg-label-secondary">Archived</span>';
    return `<span class="badge bg-light text-dark">${text(status) || "-"}</span>`;
  }

  function errorHost() { return byId("strategy-period-form-error"); }

  function clearFormError() {
    const host = errorHost();
    if (!host) return;
    host.classList.add("d-none");
    host.innerHTML = "";
  }

  function showFormError(errors) {
    const host = errorHost();
    if (!host) return;
    const list = (errors || []).filter(Boolean);
    if (!list.length) {
      clearFormError();
      return;
    }
    host.classList.remove("d-none");
    host.innerHTML = `<strong>Could not save Strategy Period.</strong><ul class="mb-0">${list.map((x) => `<li>${x}</li>`).join("")}</ul>`;
  }

  function clearInvalidField(fieldId) {
    const el = byId(fieldId);
    if (!el) return;
    el.classList.remove("is-invalid");
    const select2 = el.nextElementSibling;
    if (select2 && select2.classList.contains("select2-container")) {
      const selection = select2.querySelector(".select2-selection");
      selection?.classList.remove("is-invalid");
    }
  }

  function markInvalidField(fieldId) {
    const el = byId(fieldId);
    if (!el) return;
    el.classList.add("is-invalid");
    const select2 = el.nextElementSibling;
    if (select2 && select2.classList.contains("select2-container")) {
      const selection = select2.querySelector(".select2-selection");
      selection?.classList.add("is-invalid");
    }
  }

  function clearFieldErrors() {
    editableFieldIds.forEach(clearInvalidField);
  }

  function mapBackendKeyToFieldId(rawKey) {
    const key = text(rawKey).toLowerCase().replace(/[^a-z0-9]/g, "");
    if (!key) return "";
    if (key.includes("planningcycleid")) return "strategy-period-cycle";
    if (key.includes("name")) return "strategy-period-name";
    if (key.includes("code")) return "strategy-period-code";
    if (key.includes("owneremployeeid") || key.includes("ownerpositionid") || key.includes("owner")) return "strategy-period-owner";
    if (key.includes("companyid") || key.includes("company")) return "strategy-period-company";
    if (key.includes("startdate")) return "strategy-period-start";
    if (key.includes("enddate")) return "strategy-period-end";
    if (key.includes("reviewcadence") || key.includes("review")) return "strategy-period-review";
    return "";
  }

  function inferFieldIdsFromMessages(messages) {
    const out = new Set();
    (messages || []).map((x) => text(x).toLowerCase()).forEach((line) => {
      if (line.includes("parent planning cycle")) out.add("strategy-period-cycle");
      if (line.includes("name is required")) out.add("strategy-period-name");
      if (line.includes("code")) out.add("strategy-period-code");
      if (line.includes("owner")) out.add("strategy-period-owner");
      if (line.includes("company")) out.add("strategy-period-company");
      if (line.includes("review cadence")) out.add("strategy-period-review");
      if (line.includes("start date")) out.add("strategy-period-start");
      if (line.includes("end date")) out.add("strategy-period-end");
      if (line.includes("on or after start date")) {
        out.add("strategy-period-start");
        out.add("strategy-period-end");
      }
    });
    return out;
  }

  function backendFieldIds(err, messages) {
    const out = new Set();
    const payload = err?.payload;
    const errors = payload?.errors || payload?.Errors || null;
    if (errors && typeof errors === "object") {
      Object.keys(errors).forEach((key) => {
        const fieldId = mapBackendKeyToFieldId(key);
        if (fieldId) out.add(fieldId);
      });
    }
    inferFieldIdsFromMessages(messages).forEach((id) => out.add(id));
    return [...out];
  }

  function showFieldErrors(fieldIds) {
    clearFieldErrors();
    const ids = Array.isArray(fieldIds) ? fieldIds : [];
    ids.forEach((id) => markInvalidField(id));
  }

  function backendErrors(err, fallback) {
    const payload = err?.payload;
    const errors = payload?.errors || payload?.Errors || null;
    const envelopeError = payload?.error || payload?.Error || null;
    const lines = [];
    if (errors && typeof errors === "object") {
      Object.values(errors).forEach((val) => {
        if (Array.isArray(val)) val.forEach((m) => lines.push(text(m)));
        else if (val) lines.push(text(val));
      });
    }
    if (!lines.length && payload?.message) lines.push(text(payload.message));
    if (!lines.length && envelopeError && typeof envelopeError === "object") {
      const code = text(envelopeError.code || envelopeError.Code).toUpperCase();
      if (code === "FORBIDDEN" || err?.status === 403) {
        lines.push("You do not have permission to create or edit Strategy Periods.");
      }
      const details = envelopeError.details || envelopeError.Details;
      if (details && typeof details === "object") {
        Object.values(details).forEach((val) => {
          if (Array.isArray(val)) val.forEach((m) => lines.push(text(m)));
          else if (val) lines.push(text(val));
        });
      }
    }
    if (!lines.length && err?.status === 403) lines.push("You do not have permission to create or edit Strategy Periods.");
    if (payload?.correlationId) lines.push(`Reference ID: ${payload.correlationId}`);
    if (!lines.length) lines.push(fallback);
    return [...new Set(lines.filter(Boolean))];
  }

  function usageByPeriod() {
    const objectivesByGoal = new Map();
    (objectives || []).forEach((o) => {
      const goalId = text(o?.parentGoalId);
      if (!goalId) return;
      objectivesByGoal.set(goalId, (objectivesByGoal.get(goalId) || 0) + 1);
    });
    const usage = new Map();
    (goals || []).forEach((g) => {
      const periodId = text(g?.strategyPeriodId);
      if (!periodId) return;
      const current = usage.get(periodId) || { goals: 0, objectives: 0 };
      current.goals += 1;
      current.objectives += objectivesByGoal.get(text(g?.id)) || 0;
      usage.set(periodId, current);
    });
    return usage;
  }

  function cycleName(id) {
    const row = cycles.find((x) => text(x.id).toLowerCase() === text(id).toLowerCase());
    return row ? `${row.name} - ${ownerLabel(row.ownerId)}` : id || "-";
  }
  function cycleById(id) {
    const key = text(id).toLowerCase();
    return cycles.find((x) => text(x.id).toLowerCase() === key) || null;
  }

  function ownerLabel(ownerId) {
    const id = text(ownerId).toLowerCase();
    if (!id) return "-";
    const fromLookups = ownerLookup.find((x) => text(x.ownerId || x.value).toLowerCase() === id);
    if (fromLookups) return text(fromLookups.displayName || fromLookups.label || fromLookups.ownerId || ownerId);
    return workbook.userDisplayName?.(ownerId) || ownerId;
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
  function ensureOwnerOption(ownerId, fallbackLabel) {
    const owner = text(ownerId);
    if (!owner) return;
    const selectEl = byId("strategy-period-owner");
    if (!selectEl) return;
    const exists = Array.from(selectEl.options || []).some((o) => text(o.value) === owner);
    if (!exists) {
      const option = document.createElement("option");
      option.value = owner;
      option.textContent = text(fallbackLabel) || owner;
      selectEl.appendChild(option);
    }
  }
  function syncOwnerFromCycle() {
    const cycleId = text(byId("strategy-period-cycle")?.value);
    if (!cycleId) return;
    const ownerEl = byId("strategy-period-owner");
    if (!ownerEl || text(ownerEl.value)) return;
    const cycle = cycleById(cycleId);
    const cycleOwnerId = text(cycle?.ownerId);
    if (!cycleOwnerId) return;
    ensureOwnerOption(cycleOwnerId, ownerLabel(cycleOwnerId));
    ownerEl.value = cycleOwnerId;
    if (window.jQuery && window.jQuery(ownerEl).hasClass("select2-hidden-accessible")) {
      window.jQuery(ownerEl).trigger("change.select2");
    }
  }

  function companyOptionsFromLookups(lookupPayload) {
    if (Array.isArray(companyCache) && companyCache.length) return companyCache;
    const fromWorkbook = workbook.companyOptions?.() || [];
    if (fromWorkbook.length) return fromWorkbook;
    // Do not fallback to static lookup companies here (sample data risk).
    return [];
  }

  function companyLabel(id) {
    const options = companyOptionsFromLookups(lookups);
    const row = options.find((x) => text(x.value).toLowerCase() === text(id).toLowerCase());
    return row?.label || id || "-";
  }

  async function loadCompanyOptions() {
    try {
      const payload = await window.strategyCompaniesApi?.list?.();
      const rows = Array.isArray(payload?.items) ? payload.items : [];
      const normalized = rows
        .map((c) => {
          const value = text(c.companyId || c.id);
          const label = text(c.companyName || c.name || value);
          if (!value || !label) return null;
          return { value, label };
        })
        .filter(Boolean);
      if (normalized.length) {
        companyCache = normalized;
        return;
      }
    } catch {
      // Fall back below.
    }
    companyCache = workbook.companyOptions?.() || [];
  }

  function setSummaryCards(list, goals) {
    const total = (list || []).length;
    const active = (list || []).filter((x) => isStatus(x, "Active")).length;
    const draft = (list || []).filter((x) => isStatus(x, "Draft")).length;
    const inUseIds = new Set((goals || [])
      .map((x) => text(x.strategyPeriodId))
      .filter(Boolean));
    const inUse = (list || []).filter((x) => inUseIds.has(text(x.id))).length;
    if (byId("strategy-period-total")) byId("strategy-period-total").textContent = String(total);
    if (byId("strategy-period-active")) byId("strategy-period-active").textContent = String(active);
    if (byId("strategy-period-draft")) byId("strategy-period-draft").textContent = String(draft);
    if (byId("strategy-period-in-use")) byId("strategy-period-in-use").textContent = String(inUse);
  }

  function showLoadingState() {
    if (!tableBody) return;
    tableBody.innerHTML = '<tr><td colspan="12" class="text-muted py-3">Loading strategy periods...</td></tr>';
  }

  function payload() {
    return {
      planningCycleId: text(byId("strategy-period-cycle")?.value),
      name: text(byId("strategy-period-name")?.value),
      code: text(byId("strategy-period-code")?.value),
      ownerEmployeeId: text(byId("strategy-period-owner")?.value),
      companyId: text(byId("strategy-period-company")?.value),
      businessUnitId: text(byId("strategy-period-bu")?.value) || null,
      regionId: text(byId("strategy-period-region")?.value) || null,
      startDate: text(byId("strategy-period-start")?.value),
      endDate: text(byId("strategy-period-end")?.value),
      reviewCadence: text(byId("strategy-period-review")?.value),
      isDefaultForScope: Boolean(byId("strategy-period-default")?.checked),
      notes: text(byId("strategy-period-notes")?.value),
      status: "Draft"
    };
  }

  function normalizeCodePart(value) {
    return text(value).toUpperCase().replace(/[^A-Z0-9]+/g, "").slice(0, 6);
  }

  function reviewCode(value) {
    const v = text(value).toLowerCase();
    if (!v) return "REV";
    if (v.includes("month")) return "MON";
    if (v.includes("quarter")) return "QTR";
    if (v.includes("bi")) return "BIA";
    if (v.includes("annual")) return "ANN";
    return normalizeCodePart(value) || "REV";
  }

  function autoStrategyPeriodCode() {
    const cyclePart = normalizeCodePart(cycleName(byId("strategy-period-cycle")?.value).split("-")[0]);
    const companyPart = normalizeCodePart(companyLabel(byId("strategy-period-company")?.value));
    const reviewPart = reviewCode(byId("strategy-period-review")?.value);
    const stamp = Date.now().toString().slice(-6);
    return `SP-${cyclePart || "CYCLE"}-${companyPart || "COMP"}-${reviewPart}-${stamp}`;
  }

  function refreshAutoCode() {
    if (editId) return;
    const codeEl = byId("strategy-period-code");
    if (!codeEl) return;
    codeEl.value = autoStrategyPeriodCode();
  }

  function resetForm() {
    editId = "";
    byId("strategy-period-modal-title").textContent = "Create Strategy Period";
    ["strategy-period-name", "strategy-period-code", "strategy-period-company", "strategy-period-bu", "strategy-period-region", "strategy-period-start", "strategy-period-end", "strategy-period-notes"].forEach((id) => {
      const el = byId(id);
      if (el) el.value = "";
    });
    if (byId("strategy-period-owner")) byId("strategy-period-owner").value = "";
    const def = byId("strategy-period-default");
    if (def) def.checked = false;
    refreshAutoCode();
    clearFormError();
    clearFieldErrors();
  }

  function fillForm(row) {
    byId("strategy-period-cycle").value = row?.planningCycleId || "";
    byId("strategy-period-name").value = row?.name || "";
    byId("strategy-period-code").value = row?.code || "";
    const inheritedOwnerId = text(row?.ownerEmployeeId || cycleById(row?.planningCycleId)?.ownerId || "");
    ensureOwnerOption(inheritedOwnerId, ownerLabel(inheritedOwnerId));
    byId("strategy-period-owner").value = inheritedOwnerId;
    byId("strategy-period-company").value = row?.companyId || "";
    byId("strategy-period-bu").value = row?.businessUnitId || "";
    byId("strategy-period-region").value = row?.regionId || "";
    byId("strategy-period-start").value = (row?.startDate || "").slice(0, 10);
    byId("strategy-period-end").value = (row?.endDate || "").slice(0, 10);
    byId("strategy-period-review").value = row?.reviewCadence || "";
    byId("strategy-period-default").checked = Boolean(row?.isDefaultForScope);
    byId("strategy-period-notes").value = row?.notes || "";
  }

  function render() {
    if (!periods.length) {
      tableBody.innerHTML = `
        <tr>
          <td colspan="12" class="text-center py-4">
            <div class="fw-semibold mb-1">No strategy periods created yet.</div>
            <div class="text-muted small mb-2">Create a strategy period under a planning cycle to begin assignment to goals.</div>
            <button type="button" class="btn btn-sm btn-primary" id="strategy-period-empty-cta">Create Strategy Period</button>
          </td>
        </tr>`;
      byId("strategy-period-empty-cta")?.addEventListener("click", () => { resetForm(); modal.show(); });
      return;
    }
    const usage = usageByPeriod();
    tableBody.innerHTML = periods.map((p) => {
      const u = usage.get(text(p.id)) || { goals: 0, objectives: 0 };
      const inUse = u.goals > 0 || u.objectives > 0;
      const status = text(p.status).toLowerCase();
      const canOpen = status !== "draft";
      const canEdit = status === "draft";
      const canActivate = status === "draft";
      const canArchive = status === "draft" || status === "active";
      return `
      <tr>
        <td>${p.name || ""}</td>
        <td>${ownerLabel(p.ownerEmployeeId)}</td>
        <td>${cycleName(p.planningCycleId)}</td>
        <td>${companyLabel(p.companyId)}</td>
        <td>${p.businessUnitId || "-"}</td>
        <td>${p.regionId || "-"}</td>
        <td>${fmtDate(p.startDate)}</td>
        <td>${fmtDate(p.endDate)}</td>
        <td>${p.reviewCadence || "-"}</td>
        <td>
          <span class="badge ${inUse ? "bg-label-info" : "bg-label-secondary"}">${u.goals} goal(s)</span>
          <span class="badge ${inUse ? "bg-label-info" : "bg-label-secondary"}">${u.objectives} objective(s)</span>
        </td>
        <td>${statusBadge(p.status)}</td>
        <td class="text-end">
          <div class="btn-group btn-group-sm">
            ${canOpen ? `<a class="btn btn-outline-secondary" href="/management-governance/enterprise-strategy-business-performance/planning/strategy-periods/${encodeURIComponent(p.id)}">Open</a>` : ""}
            ${canEdit ? `<button class="btn btn-outline-primary" data-action="edit" data-id="${p.id}">Edit</button>` : ""}
            ${canActivate ? `<button class="btn btn-outline-success" data-action="activate" data-id="${p.id}">Activate</button>` : ""}
            ${canArchive ? `<button class="btn btn-outline-danger" data-action="archive" data-id="${p.id}">Archive</button>` : ""}
          </div>
        </td>
      </tr>
    `; }).join("");
  }

  function applyClientFilters(list) {
    const selectedCompanyId = text(byId("strategy-period-company-filter")?.value).toLowerCase();
    const selectedReview = text(byId("strategy-period-review-filter")?.value).toLowerCase();
    let filtered = list || [];
    if (selectedCompanyId) {
      filtered = filtered.filter((x) => text(x.companyId).toLowerCase() === selectedCompanyId);
    }
    if (selectedReview) {
      filtered = filtered.filter((x) => text(x.reviewCadence).toLowerCase() === selectedReview);
    }
    return filtered;
  }

  function wireLookups() {
    const companyOptions = companyOptionsFromLookups(lookups);
    ownerLookup = ownerReferencesFromSources();
    const ownerOptions = ownerLookup.map((x) => ({ value: text(x.ownerId || x.value), label: text(x.displayName || x.label || x.ownerId || x.value) })).filter((x) => x.value);
    workbook.fillSelect?.(byId("strategy-period-status-filter"), lookups.strategyPeriodLifecycleStatuses || [], { placeholder: "All statuses", keepCurrent: true });
    workbook.fillSelect?.(byId("strategy-period-review"), lookups.reviewCadences || [], { placeholder: "Select", keepCurrent: true });
    workbook.fillSelect?.(byId("strategy-period-review-filter"), lookups.reviewCadences || [], { placeholder: "All review cadences", keepCurrent: true });
    workbook.fillSelect?.(byId("strategy-period-cycle-filter"), cycles.map((x) => ({ value: x.id, label: `${x.name} - ${ownerLabel(x.ownerId)}` })), { placeholder: "All planning cycles", keepCurrent: true });
    workbook.fillSelect?.(byId("strategy-period-cycle"), cycles.map((x) => ({ value: x.id, label: `${x.name} - ${ownerLabel(x.ownerId)}` })), { placeholder: "Select", keepCurrent: true });
    workbook.fillSelect?.(byId("strategy-period-owner"), ownerOptions, { placeholder: "Select owner", keepCurrent: true });
    workbook.fillSelect?.(byId("strategy-period-company-filter"), companyOptions, { placeholder: "All companies", keepCurrent: true });
    workbook.fillSelect?.(byId("strategy-period-company"), companyOptions, { placeholder: "Select company", keepCurrent: true });
    workbook.fillSelect?.(byId("strategy-period-bu"), lookups.businessUnits || [], { placeholder: "Select business unit", keepCurrent: true });
    workbook.fillSelect?.(byId("strategy-period-region"), lookups.regions || [], { placeholder: "Select region", keepCurrent: true });
  }

  async function load() {
    showLoadingState();
    await workbook.ensureLookupsLoaded?.();
    await workbook.ensureUsersLoaded?.();
    await workbook.ensureCompaniesLoaded?.();
    const search = text(byId("strategy-period-search")?.value);
    const status = text(byId("strategy-period-status-filter")?.value);
    const planningCycleId = text(byId("strategy-period-cycle-filter")?.value);

    const [_, lookupPayload, cycleList, periodList, goalList, objectiveList] = await Promise.all([
      loadCompanyOptions(),
      window.strategyEnterpriseMetaApi?.lookups?.().catch(() => ({})),
      api.listCycles().catch(() => []),
      api.listStrategyPeriods(planningCycleId, search, status).catch(() => []),
      window.strategyGoalsApi?.list?.().catch(() => ({})),
      window.strategyObjectivesApi?.list?.().catch(() => ({}))
    ]);
    lookups = lookupPayload || {};
    cycles = Array.isArray(cycleList) ? cycleList : [];
    const all = Array.isArray(periodList) ? periodList : [];
    wireLookups();
    periods = applyClientFilters(all);
    goals = Array.isArray(goalList) ? goalList : (goalList?.items || []);
    objectives = Array.isArray(objectiveList) ? objectiveList : (objectiveList?.items || []);
    setSummaryCards(all, goals);
    render();
  }

  async function save() {
    try {
      clearFormError();
      clearFieldErrors();
      const draftPayload = payload();
      const localErrors = [];
      const localFieldIds = new Set();
      if (!draftPayload.planningCycleId) {
        localErrors.push("Parent Planning Cycle is required.");
        localFieldIds.add("strategy-period-cycle");
      }
      if (!draftPayload.name) {
        localErrors.push("Name is required.");
        localFieldIds.add("strategy-period-name");
      }
      if (!draftPayload.code) {
        localErrors.push("Code could not be generated. Update scope or review fields.");
        localFieldIds.add("strategy-period-code");
      }
      if (!draftPayload.ownerEmployeeId) {
        localErrors.push("Owner (Employee) is required.");
        localFieldIds.add("strategy-period-owner");
      }
      if (!draftPayload.companyId) {
        localErrors.push("Company is required.");
        localFieldIds.add("strategy-period-company");
      }
      if (!draftPayload.reviewCadence) {
        localErrors.push("Review Cadence is required.");
        localFieldIds.add("strategy-period-review");
      }
      if (!draftPayload.startDate || !draftPayload.endDate) {
        localErrors.push("Start Date and End Date are required.");
        if (!draftPayload.startDate) localFieldIds.add("strategy-period-start");
        if (!draftPayload.endDate) localFieldIds.add("strategy-period-end");
      }
      if (draftPayload.startDate && draftPayload.endDate && draftPayload.endDate < draftPayload.startDate) {
        localErrors.push("End Date must be on or after Start Date.");
        localFieldIds.add("strategy-period-start");
        localFieldIds.add("strategy-period-end");
      }
      if (localErrors.length) {
        showFormError(localErrors);
        showFieldErrors([...localFieldIds]);
        return;
      }
      if (editId) {
        const existing = await api.getStrategyPeriod(editId);
        await api.updateStrategyPeriod(editId, { ...existing, ...draftPayload });
        notify("Strategy period updated.");
      } else {
        await api.createStrategyPeriod(draftPayload);
        notify("Strategy period created.");
      }
      modal.hide();
      await load();
    } catch (err) {
      const details = backendErrors(err, "Could not save strategy period.");
      showFormError(details);
      showFieldErrors(backendFieldIds(err, details));
      showError(err, details[0] || "Could not save strategy period.");
    }
  }

  tableBody?.addEventListener("click", async (event) => {
    const btn = event.target.closest("button[data-action]");
    if (!btn) return;
    const id = btn.dataset.id;
    const action = btn.dataset.action;
    if (!id || !action) return;
    try {
      if (action === "edit") {
        editId = id;
        byId("strategy-period-modal-title").textContent = "Edit Strategy Period";
        fillForm(await api.getStrategyPeriod(id));
        modal.show();
        return;
      }
      if (action === "activate") await api.activatePeriod(id);
      if (action === "archive") {
        const usage = usageByPeriod().get(text(id)) || { goals: 0, objectives: 0 };
        if (usage.goals > 0 || usage.objectives > 0) {
          showError(null, `Cannot archive: this strategy period is in use by ${usage.goals} goal(s) and ${usage.objectives} objective(s).`);
          return;
        }
        await api.archivePeriod(id);
      }
      notify(`Strategy period ${action}d.`);
      await load();
    } catch (err) {
      const details = backendErrors(err, "Strategy period action failed.");
      showError(err, details[0] || "Strategy period action failed.");
    }
  });

  function resetFilters() {
    ["strategy-period-search", "strategy-period-status-filter", "strategy-period-cycle-filter", "strategy-period-company-filter", "strategy-period-review-filter"]
      .forEach((id) => {
        const el = byId(id);
        if (el) el.value = "";
      });
    if (window.jQuery) {
      ["strategy-period-status-filter", "strategy-period-cycle-filter", "strategy-period-company-filter", "strategy-period-review-filter"]
        .forEach((id) => {
          const el = byId(id);
          if (el) window.jQuery(el).trigger("change.select2");
        });
    }
  }

  byId("strategy-period-create")?.addEventListener("click", async () => { await load(); resetForm(); modal.show(); });
  byId("strategy-period-save")?.addEventListener("click", save);
  byId("strategy-period-refresh")?.addEventListener("click", () => load().catch(() => {}));
  byId("strategy-period-reset")?.addEventListener("click", () => { resetFilters(); load().catch(() => {}); });
  byId("strategy-period-search")?.addEventListener("input", () => {
    if (searchTimer) clearTimeout(searchTimer);
    searchTimer = setTimeout(() => load().catch(() => {}), 220);
  });
  ["strategy-period-status-filter", "strategy-period-cycle-filter", "strategy-period-company-filter", "strategy-period-review-filter"]
    .forEach((id) => byId(id)?.addEventListener("change", () => load().catch(() => {})));
  ["strategy-period-name", "strategy-period-cycle", "strategy-period-company", "strategy-period-review"]
    .forEach((id) => byId(id)?.addEventListener(id === "strategy-period-name" ? "input" : "change", refreshAutoCode));
  byId("strategy-period-cycle")?.addEventListener("change", () => {
    syncOwnerFromCycle();
  });
  editableFieldIds.forEach((fieldId) => {
    const el = byId(fieldId);
    if (!el) return;
    const eventName = el.tagName === "SELECT" ? "change" : "input";
    el.addEventListener(eventName, () => clearInvalidField(fieldId));
  });

  load().catch((err) => showError(err, "Could not load strategy periods."));
})(window, document);
