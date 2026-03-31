(function (window, document) {
  "use strict";

  const api = window.strategyPlanningApi;
  const ui = window.enterpriseStrategyUi || {};
  const workbook = window.enterpriseWorkbookOptions || {};
  const tableBody = document.querySelector("#strategy-periods-table tbody");
  const modalEl = document.getElementById("strategyPeriodEditorModal");
  const modal = modalEl ? new bootstrap.Modal(modalEl) : null;
  const isCreatePage = String(window.strategyPeriodEditorMode || "").trim().toLowerCase() === "create-page";
  const prefillCycleId = String(window.strategyPeriodPrefillCycleId || "").trim();
  const strategyPeriodsListUrl = "/management-governance/enterprise-strategy-business-performance/planning/strategy-periods";
  const strategyPeriodCreateUrl = "/management-governance/enterprise-strategy-business-performance/planning/strategy-periods/create";

  const readinessIndicatorEl = document.getElementById("strategy-period-readiness-indicator");
  const readinessTextEl = document.getElementById("strategy-period-readiness-text");
  const readinessMissingEl = document.getElementById("strategy-period-readiness-missing");
  const readinessBlockersEl = document.getElementById("strategy-period-readiness-blockers");
  const identityStateEl = document.getElementById("strategy-period-sec-identity-state");
  const scopeStateEl = document.getElementById("strategy-period-sec-scope-state");
  const ownershipStateEl = document.getElementById("strategy-period-sec-ownership-state");
  const timingStateEl = document.getElementById("strategy-period-sec-timing-state");
  const scopeSummaryEl = document.getElementById("strategy-period-scope-summary");
  const parentHorizonHintEl = document.getElementById("strategy-period-parent-horizon-hint");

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
    "strategy-period-company",
    "strategy-period-owner-company",
    "strategy-period-owner-position",
    "strategy-period-current-owner-person-display",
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
    if (normalized === "active") return '<span class="es-status-pill is-active">Active</span>';
    if (normalized === "draft") return '<span class="es-status-pill is-draft">Draft</span>';
    if (normalized === "archived") return '<span class="es-status-pill is-archived">Archived</span>';
    return `<span class="es-status-pill is-info">${text(status) || "-"}</span>`;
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
    if (key.includes("ownercompany")) return "strategy-period-owner-company";
    if (key.includes("ownerposition")) return "strategy-period-owner-position";
    if (key.includes("currentownerperson") || key.includes("owneremployeeid")) return "strategy-period-current-owner-person-display";
    if (key.includes("owner")) return "strategy-period-current-owner-person-display";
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
      if (line.includes("owner company")) out.add("strategy-period-owner-company");
      if (line.includes("owner position")) out.add("strategy-period-owner-position");
      if (line.includes("current owner person")) out.add("strategy-period-current-owner-person-display");
      if (line.includes("owner")) out.add("strategy-period-current-owner-person-display");
      if (line.includes("company")) out.add("strategy-period-company");
      if (line.includes("review cadence")) out.add("strategy-period-review");
      if (line.includes("start date")) out.add("strategy-period-start");
      if (line.includes("end date")) out.add("strategy-period-end");
      if (line.includes("on or after start date")) {
        out.add("strategy-period-start");
        out.add("strategy-period-end");
      }
      if (line.includes("planning cycle horizon")) {
        out.add("strategy-period-cycle");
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
  function positionLabel(positionId) {
    return text(workbook.positionDisplayName?.(positionId) || positionId);
  }
  function setOwnershipHelp(id, message) {
    const el = byId(id);
    if (el) el.textContent = message;
  }
  function ownershipSummaryText() {
    const company = companyLabel(byId("strategy-period-owner-company")?.value);
    const position = positionLabel(byId("strategy-period-owner-position")?.value);
    const person = text(byId("strategy-period-current-owner-person-display")?.value);
    return [company || "-", position || "-", person || "-"].join(" -> ");
  }
  function syncOwnershipSummary() {
    const summaryEl = byId("strategy-period-accountability-summary");
    if (summaryEl) summaryEl.value = ownershipSummaryText();
  }
  function resolveOwnerState() {
    const companyId = text(byId("strategy-period-owner-company")?.value);
    const positionId = text(byId("strategy-period-owner-position")?.value);
    const personId = text(byId("strategy-period-current-owner-person")?.value);
    const incumbents = companyId && positionId
      ? (workbook.usersForOwnershipContext?.(companyId, positionId, { activeOnly: true }) || [])
      : [];
    const validPeople = companyId && positionId
      ? (workbook.usersForOwnershipContext?.(companyId, positionId, { activeOnly: false }) || [])
      : [];
    return {
      companyId,
      positionId,
      personId,
      incumbents,
      incumbent: incumbents[0] || null,
      currentMatches: personId ? validPeople.some((user) => text(user.id || user.value) === personId) : false,
      requiresNamedOwner: Boolean(positionId && incumbents.length)
    };
  }
  function syncCurrentOwnerPerson() {
    const hiddenEl = byId("strategy-period-current-owner-person");
    const displayEl = byId("strategy-period-current-owner-person-display");
    if (!hiddenEl || !displayEl) return;
    const state = resolveOwnerState();
    if (!state.companyId || !state.positionId) {
      hiddenEl.value = "";
      displayEl.value = "";
      setOwnershipHelp("strategy-period-current-owner-person-help", "Current Owner Person is resolved automatically from the active incumbent.");
      syncOwnershipSummary();
      return;
    }
    if (state.incumbent) {
      hiddenEl.value = text(state.incumbent.id || state.incumbent.value);
      displayEl.value = text(state.incumbent.fullName || state.incumbent.label);
      setOwnershipHelp("strategy-period-current-owner-person-help", `Active incumbent resolved for ${positionLabel(state.positionId)}.`);
    } else {
      hiddenEl.value = "";
      displayEl.value = "";
      setOwnershipHelp("strategy-period-current-owner-person-help", "No current incumbent found.");
    }
    syncOwnershipSummary();
  }
  function syncOwnerCompanyFromScope() {
    const scopeCompanyId = text(byId("strategy-period-company")?.value);
    const ownerCompanyEl = byId("strategy-period-owner-company");
    if (!ownerCompanyEl) return;
    const options = scopeCompanyId ? [{ value: scopeCompanyId, label: companyLabel(scopeCompanyId) }] : [];
    workbook.fillSelect?.(ownerCompanyEl, options, {
      placeholder: scopeCompanyId ? "Select owner company / org" : "Select scope first",
      keepCurrent: false
    });
    ownerCompanyEl.disabled = !scopeCompanyId;
    ownerCompanyEl.value = scopeCompanyId;
    setOwnershipHelp(
      "strategy-period-owner-company-help",
      scopeCompanyId
        ? `Ownership is constrained by the selected scope company (${companyLabel(scopeCompanyId)}).`
        : "Select scope first to define the owner company / org context."
    );
  }
  async function refreshOwnerPositions() {
    const companyId = text(byId("strategy-period-owner-company")?.value);
    const positionEl = byId("strategy-period-owner-position");
    if (!positionEl) return;
    const current = text(positionEl.value);
    if (!companyId) {
      workbook.fillSelect?.(positionEl, [], { placeholder: "Select owner company / org first", keepCurrent: false });
      positionEl.value = "";
      positionEl.disabled = true;
      setOwnershipHelp("strategy-period-owner-position-help", "Owner Position becomes available after a valid owner company / org is set.");
      syncCurrentOwnerPerson();
      return;
    }
    let positionState = workbook.positionLoadState?.() || { status: "idle", error: "" };
    const hasLoadedOptions = (workbook.positionOptions?.() || []).length > 0;
    if ((!hasLoadedOptions || positionState.status === "idle" || positionState.status === "loading") && typeof workbook.ensurePositionsLoaded === "function") {
      positionEl.disabled = true;
      setOwnershipHelp("strategy-period-owner-position-help", "Loading available positions...");
      try {
        await workbook.ensurePositionsLoaded();
      } catch (_) {
      }
      positionState = workbook.positionLoadState?.() || positionState;
    }
    if (positionState.status === "error") {
      workbook.fillSelect?.(positionEl, [], { placeholder: "Position service unavailable", keepCurrent: false });
      positionEl.value = "";
      positionEl.disabled = true;
      setOwnershipHelp("strategy-period-owner-position-help", positionState.error || "Position data could not be loaded.");
      syncCurrentOwnerPerson();
      return;
    }
    setOwnershipHelp("strategy-period-owner-position-help", "Loading available positions...");
    const scopedOptions = workbook.positionOptionsForCompany?.(companyId) || [];
    const options = scopedOptions.length ? scopedOptions : (workbook.positionOptions?.() || []);
    if (current && !options.some((option) => text(option.value) === current)) {
      options.unshift({ value: current, label: positionLabel(current) || current });
    }
    workbook.fillSelect?.(positionEl, options, { placeholder: options.length ? "Select owner position" : "No positions available", keepCurrent: false });
    positionEl.disabled = options.length === 0;
    if (current && options.some((option) => text(option.value) === current)) {
      positionEl.value = current;
    } else {
      positionEl.value = "";
    }
    setOwnershipHelp(
      "strategy-period-owner-position-help",
      options.length
        ? (scopedOptions.length
          ? `Owner Position is filtered by ${companyLabel(companyId)}.`
          : `Showing API position list for ${companyLabel(companyId)}.`)
        : `No positions available from the Position API.`
    );
    syncCurrentOwnerPerson();
  }

  function companyOptionsFromLookups() {
    if (Array.isArray(companyCache) && companyCache.length) return companyCache;
    const fromWorkbook = workbook.companyOptions?.() || [];
    if (fromWorkbook.length) return fromWorkbook;
    return [];
  }

  function companyLabel(id) {
    const options = companyOptionsFromLookups();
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

  function setSummaryCards(list, goalRows) {
    const total = (list || []).length;
    const active = (list || []).filter((x) => isStatus(x, "Active")).length;
    const draft = (list || []).filter((x) => isStatus(x, "Draft")).length;
    const inUseIds = new Set((goalRows || [])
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
    tableBody.innerHTML = `
      <tr>
        <td colspan="12" class="text-center py-3">
          <div class="es-empty-state-note">Loading strategy periods...</div>
        </td>
      </tr>`;
  }

  function payload() {
    return {
      planningCycleId: text(byId("strategy-period-cycle")?.value),
      name: text(byId("strategy-period-name")?.value),
      code: text(byId("strategy-period-code")?.value),
      companyId: text(byId("strategy-period-company")?.value),
      ownerCompanyId: text(byId("strategy-period-owner-company")?.value),
      ownerPositionId: text(byId("strategy-period-owner-position")?.value),
      currentOwnerPersonId: text(byId("strategy-period-current-owner-person")?.value),
      ownerEmployeeId: text(byId("strategy-period-current-owner-person")?.value),
      businessUnitId: text(byId("strategy-period-bu")?.value) || null,
      regionId: text(byId("strategy-period-region")?.value) || null,
      startDate: text(byId("strategy-period-start")?.value),
      endDate: text(byId("strategy-period-end")?.value),
      reviewCadence: text(byId("strategy-period-review")?.value),
      isDefaultForScope: Boolean(byId("strategy-period-default")?.checked),
      notes: text(byId("strategy-period-notes")?.value),
      status: text(byId("strategy-period-status")?.value) || "Draft"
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

  function selectedLabel(el) {
    if (!el) return "";
    const idx = el.selectedIndex;
    if (idx < 0) return "";
    const option = el.options[idx];
    if (!option) return "";
    if (!text(option.value)) return "";
    return text(option.textContent || option.label || option.value);
  }

  function updateDerivedScopeSummary() {
    const company = selectedLabel(byId("strategy-period-company"));
    const bu = selectedLabel(byId("strategy-period-bu"));
    const region = selectedLabel(byId("strategy-period-region"));
    const scope = [company || "-", bu || "-", region || "-"].join(" / ");
    if (scopeSummaryEl) scopeSummaryEl.value = scope;
  }

  function updateParentHorizonHint() {
    const cycle = cycleById(byId("strategy-period-cycle")?.value);
    if (!parentHorizonHintEl) return;
    const from = text(cycle?.effectiveFrom).slice(0, 10);
    const to = text(cycle?.effectiveTo).slice(0, 10);
    if (!cycle || !from || !to) {
      parentHorizonHintEl.textContent = "Parent cycle horizon constraints are validated automatically.";
      return;
    }
    parentHorizonHintEl.textContent = `Parent cycle horizon: ${from} to ${to}. Strategy period dates must fit inside this range.`;
  }

  function collectReadiness() {
    const p = payload();
    const missing = [];
    if (!p.planningCycleId) missing.push("Parent Planning Cycle");
    if (!p.name) missing.push("Name");
    if (!p.companyId) missing.push("Company");
    if (!p.ownerCompanyId) missing.push("Owner Company / Org");
    if (!p.ownerPositionId) missing.push("Owner Position");
    const ownerState = resolveOwnerState();
    if (ownerState.requiresNamedOwner && !p.currentOwnerPersonId) missing.push("Current Owner Person");
    if (!p.reviewCadence) missing.push("Review Cadence");
    if (!p.startDate) missing.push("Start Date");
    if (!p.endDate) missing.push("End Date");

    const blockers = [];
    if (p.startDate && p.endDate && p.endDate < p.startDate) {
      blockers.push("End Date must be on or after Start Date.");
    }

    const cycle = cycleById(p.planningCycleId);
    const cycleFrom = text(cycle?.effectiveFrom).slice(0, 10);
    const cycleTo = text(cycle?.effectiveTo).slice(0, 10);
    if (p.startDate && cycleFrom && p.startDate < cycleFrom) {
      blockers.push("Start Date is before parent planning cycle Effective From.");
    }
    if (p.endDate && cycleTo && p.endDate > cycleTo) {
      blockers.push("End Date is after parent planning cycle Effective To.");
    }
    if (p.currentOwnerPersonId && !ownerState.currentMatches) {
      blockers.push("Current Owner Person must be resolved from the selected position.");
    }
    if (p.ownerCompanyId && p.companyId && text(p.ownerCompanyId).toLowerCase() !== text(p.companyId).toLowerCase()) {
      blockers.push("Owner Company / Org must stay within the selected scope.");
    }

    const identityReady = Boolean(p.planningCycleId && p.name);
    const scopeReady = Boolean(p.companyId);
    const ownershipReady = Boolean(p.ownerCompanyId && p.ownerPositionId && (!ownerState.requiresNamedOwner || p.currentOwnerPersonId))
      && !blockers.some((item) => item.toLowerCase().includes("owner"));
    const timingReady = Boolean(p.reviewCadence && p.startDate && p.endDate) && !blockers.some((item) => item.toLowerCase().includes("date"));
    const ready = missing.length === 0 && blockers.length === 0;
    return { missing, blockers, ready, identityReady, scopeReady, ownershipReady, timingReady };
  }

  function updateReadiness() {
    updateDerivedScopeSummary();
    updateParentHorizonHint();
    const snapshot = collectReadiness();
    if (readinessIndicatorEl) {
      readinessIndicatorEl.className = `es-status-pill ${snapshot.ready ? "is-ready" : "is-blocked"}`;
      readinessIndicatorEl.textContent = `Readiness: ${snapshot.ready ? "Ready" : "Blocked"}`;
    }
    if (readinessTextEl) {
      readinessTextEl.textContent = snapshot.ready
        ? "Strategy period can be saved and evaluated for activation."
        : "Complete required fields and resolve date/scope conflicts.";
    }
    renderReadinessList(readinessMissingEl, snapshot.missing);
    renderReadinessList(readinessBlockersEl, snapshot.blockers);
    setSectionState(identityStateEl, snapshot.identityReady);
    setSectionState(scopeStateEl, snapshot.scopeReady);
    setSectionState(ownershipStateEl, snapshot.ownershipReady);
    setSectionState(timingStateEl, snapshot.timingReady);
    return snapshot;
  }

  async function resetForm() {
    editId = "";
    const titleEl = byId("strategy-period-modal-title");
    if (titleEl) titleEl.textContent = "Create Strategy Period";
    ["strategy-period-name", "strategy-period-code", "strategy-period-company", "strategy-period-bu", "strategy-period-region", "strategy-period-start", "strategy-period-end", "strategy-period-notes"]
      .forEach((id) => {
        const el = byId(id);
        if (el) el.value = "";
      });
    if (byId("strategy-period-status")) byId("strategy-period-status").value = "Draft";
    if (byId("strategy-period-owner-company")) byId("strategy-period-owner-company").value = "";
    if (byId("strategy-period-owner-position")) byId("strategy-period-owner-position").value = "";
    if (byId("strategy-period-current-owner-person")) byId("strategy-period-current-owner-person").value = "";
    if (byId("strategy-period-current-owner-person-display")) byId("strategy-period-current-owner-person-display").value = "";
    if (byId("strategy-period-cycle")) byId("strategy-period-cycle").value = "";
    if (byId("strategy-period-review")) byId("strategy-period-review").value = "";
    const def = byId("strategy-period-default");
    if (def) def.checked = false;
    syncOwnerCompanyFromScope();
    await refreshOwnerPositions();
    refreshAutoCode();
    clearFormError();
    clearFieldErrors();
    updateReadiness();
  }

  async function fillForm(row) {
    byId("strategy-period-cycle").value = row?.planningCycleId || "";
    byId("strategy-period-name").value = row?.name || "";
    byId("strategy-period-code").value = row?.code || "";
    byId("strategy-period-status").value = row?.status || "Draft";
    byId("strategy-period-company").value = row?.companyId || "";
    byId("strategy-period-bu").value = row?.businessUnitId || "";
    byId("strategy-period-region").value = row?.regionId || "";
    syncOwnerCompanyFromScope();
    byId("strategy-period-owner-company").value = row?.ownerCompanyId || row?.companyId || "";
    await refreshOwnerPositions();
    byId("strategy-period-owner-position").value = row?.ownerPositionId || "";
    byId("strategy-period-current-owner-person").value = row?.currentOwnerPersonId || row?.ownerEmployeeId || "";
    byId("strategy-period-current-owner-person-display").value = workbook.userDisplayName?.(row?.currentOwnerPersonId || row?.ownerEmployeeId || "") || text(row?.currentOwnerPersonId || row?.ownerEmployeeId || "");
    syncCurrentOwnerPerson();
    byId("strategy-period-start").value = (row?.startDate || "").slice(0, 10);
    byId("strategy-period-end").value = (row?.endDate || "").slice(0, 10);
    byId("strategy-period-review").value = row?.reviewCadence || "";
    byId("strategy-period-default").checked = Boolean(row?.isDefaultForScope);
    byId("strategy-period-notes").value = row?.notes || "";
    updateReadiness();
  }

  function render() {
    if (!tableBody) return;
    if (!periods.length) {
      tableBody.innerHTML = `
        <tr>
          <td colspan="12" class="text-center py-4">
            <div class="es-empty-state-title mb-1">No strategy periods found</div>
            <div class="es-empty-state-note mb-2">Create a strategy period or adjust filters to restore matching records.</div>
            <a class="btn btn-sm btn-primary esbp-create-btn" href="${strategyPeriodCreateUrl}">Create Strategy Period</a>
          </td>
        </tr>`;
      return;
    }
    const usage = usageByPeriod();
    tableBody.innerHTML = periods.map((p) => {
      const u = usage.get(text(p.id)) || { goals: 0, objectives: 0 };
      const status = text(p.status).toLowerCase();
      const canView = Boolean(p.id);
      const canEdit = status === "draft";
      const canActivate = status === "draft";
      const canArchive = status === "draft" || status === "active";
      const actionItems = [
        canView ? { action: "view", label: "View", href: `/management-governance/enterprise-strategy-business-performance/planning/strategy-periods/${encodeURIComponent(p.id)}` } : null,
        canEdit ? { action: "edit", label: "Edit" } : null,
        canActivate ? { action: "activate", label: "Activate" } : null,
        canArchive ? { action: "archive", label: "Archive / Delete" } : null
      ].filter(Boolean);
      return `
      <tr class="strategy-period-register-row">
        <td class="strategy-period-col-name">${p.name || ""}</td>
        <td class="strategy-period-col-owner">${ownerLabel(p.ownerEmployeeId)}</td>
        <td class="strategy-period-col-cycle">${cycleName(p.planningCycleId)}</td>
        <td class="strategy-period-col-company">${companyLabel(p.companyId)}</td>
        <td class="strategy-period-col-bu">${p.businessUnitId || "-"}</td>
        <td class="strategy-period-col-region">${p.regionId || "-"}</td>
        <td class="strategy-period-col-date">${fmtDate(p.startDate)}</td>
        <td class="strategy-period-col-date">${fmtDate(p.endDate)}</td>
        <td class="strategy-period-col-review">${p.reviewCadence || "-"}</td>
        <td class="strategy-period-col-usage">
          <div class="es-usage-chip-row">
            <span class="es-usage-chip">${u.goals} goal(s)</span>
            <span class="es-usage-chip">${u.objectives} objective(s)</span>
          </div>
        </td>
        <td class="strategy-period-col-status">${statusBadge(p.status)}</td>
        <td class="text-end strategy-period-col-actions">
          ${window.enterpriseRowActionsMenu?.render?.(p.id, actionItems) || ""}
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

  async function wireLookups() {
    const companyOptions = companyOptionsFromLookups();
    ownerLookup = ownerReferencesFromSources();
    const ownerOptions = ownerLookup.map((x) => ({ value: text(x.ownerId || x.value), label: text(x.displayName || x.label || x.ownerId || x.value) })).filter((x) => x.value);
    workbook.fillSelect?.(byId("strategy-period-status-filter"), lookups.strategyPeriodLifecycleStatuses || [], { placeholder: "All statuses", keepCurrent: true });
    workbook.fillSelect?.(byId("strategy-period-review"), lookups.reviewCadences || [], { placeholder: "Select", keepCurrent: true });
    workbook.fillSelect?.(byId("strategy-period-review-filter"), lookups.reviewCadences || [], { placeholder: "All review cadences", keepCurrent: true });
    workbook.fillSelect?.(byId("strategy-period-cycle-filter"), cycles.map((x) => ({ value: x.id, label: `${x.name} - ${ownerLabel(x.ownerId)}` })), { placeholder: "All planning cycles", keepCurrent: true });
    workbook.fillSelect?.(byId("strategy-period-cycle"), cycles.map((x) => ({ value: x.id, label: `${x.name} - ${ownerLabel(x.ownerId)}` })), { placeholder: "Select", keepCurrent: true });
    workbook.fillSelect?.(byId("strategy-period-company-filter"), companyOptions, { placeholder: "All companies", keepCurrent: true });
    workbook.fillSelect?.(byId("strategy-period-company"), companyOptions, { placeholder: "Select company", keepCurrent: true });
    workbook.fillSelect?.(byId("strategy-period-bu"), lookups.businessUnits || [], { placeholder: "Select business unit", keepCurrent: true });
    workbook.fillSelect?.(byId("strategy-period-region"), lookups.regions || [], { placeholder: "Select region", keepCurrent: true });
    syncOwnerCompanyFromScope();
    await refreshOwnerPositions();
    updateReadiness();
  }

  async function load() {
    showLoadingState();
    await workbook.ensureLookupsLoaded?.();
    await workbook.ensureUsersLoaded?.();
    await workbook.ensureCompaniesLoaded?.();
    await workbook.ensurePositionsLoaded?.();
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
    await wireLookups();
    if (isCreatePage && !editId) {
      await resetForm();
      if (prefillCycleId && byId("strategy-period-cycle")) {
        byId("strategy-period-cycle").value = prefillCycleId;
        if (window.jQuery && window.jQuery(byId("strategy-period-cycle")).hasClass("select2-hidden-accessible")) {
          window.jQuery(byId("strategy-period-cycle")).trigger("change.select2");
        }
      }
      refreshAutoCode();
      updateReadiness();
    }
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
      if (!draftPayload.companyId) {
        localErrors.push("Company is required.");
        localFieldIds.add("strategy-period-company");
      }
      if (!draftPayload.ownerCompanyId) {
        localErrors.push("Owner Company / Org is required.");
        localFieldIds.add("strategy-period-owner-company");
      }
      if (!draftPayload.ownerPositionId) {
        localErrors.push("Owner Position is required.");
        localFieldIds.add("strategy-period-owner-position");
      }
      const ownerState = resolveOwnerState();
      if (ownerState.requiresNamedOwner && !draftPayload.currentOwnerPersonId) {
        localErrors.push("Current Owner Person must be resolved from the selected position.");
        localFieldIds.add("strategy-period-current-owner-person-display");
      }
      if (draftPayload.currentOwnerPersonId && !ownerState.currentMatches) {
        localErrors.push("Current Owner Person must be resolved from the selected position.");
        localFieldIds.add("strategy-period-current-owner-person-display");
      }
      if (draftPayload.ownerCompanyId && draftPayload.companyId && text(draftPayload.ownerCompanyId).toLowerCase() !== text(draftPayload.companyId).toLowerCase()) {
        localErrors.push("Owner Company / Org must stay within the selected scope.");
        localFieldIds.add("strategy-period-owner-company");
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
      const parentCycle = cycleById(draftPayload.planningCycleId);
      const cycleFrom = text(parentCycle?.effectiveFrom).slice(0, 10);
      const cycleTo = text(parentCycle?.effectiveTo).slice(0, 10);
      if (draftPayload.startDate && cycleFrom && draftPayload.startDate < cycleFrom) {
        localErrors.push("Start Date must be on or after parent planning cycle Effective From.");
        localFieldIds.add("strategy-period-cycle");
        localFieldIds.add("strategy-period-start");
      }
      if (draftPayload.endDate && cycleTo && draftPayload.endDate > cycleTo) {
        localErrors.push("End Date must be on or before parent planning cycle Effective To.");
        localFieldIds.add("strategy-period-cycle");
        localFieldIds.add("strategy-period-end");
      }
      if (localErrors.length) {
        showFormError(localErrors);
        showFieldErrors([...localFieldIds]);
        updateReadiness();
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
      if (isCreatePage && !editId) {
        window.location.assign(strategyPeriodsListUrl);
        return;
      }
      modal?.hide();
      await load();
    } catch (err) {
      const details = backendErrors(err, "Could not save strategy period.");
      showFormError(details);
      showFieldErrors(backendFieldIds(err, details));
      updateReadiness();
      showError(err, details[0] || "Could not save strategy period.");
    }
  }

  tableBody?.addEventListener("click", async (event) => {
    const btn = event.target.closest(".es-row-action-item, button[data-action]");
    if (!btn) return;
    const id = btn.dataset.id || btn.dataset.rowId;
    const action = btn.dataset.action;
    if (!id || !action) return;
    try {
      if (action === "view") return;
      if (action === "edit") {
        event.preventDefault();
        editId = id;
        byId("strategy-period-modal-title").textContent = "Edit Strategy Period";
        await fillForm(await api.getStrategyPeriod(id));
        modal.show();
        return;
      }
      if (action === "activate") {
        event.preventDefault();
        await api.activatePeriod(id);
      }
      if (action === "archive") {
        event.preventDefault();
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

  byId("strategy-period-create")?.addEventListener("click", async () => { await load(); await resetForm(); modal.show(); });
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
    .forEach((id) => byId(id)?.addEventListener(id === "strategy-period-name" ? "input" : "change", () => {
      refreshAutoCode();
      updateReadiness();
    }));
  byId("strategy-period-cycle")?.addEventListener("change", () => {
    updateReadiness();
  });
  byId("strategy-period-company")?.addEventListener("change", () => {
    clearInvalidField("strategy-period-company");
    clearInvalidField("strategy-period-owner-company");
    clearInvalidField("strategy-period-owner-position");
    clearInvalidField("strategy-period-current-owner-person-display");
    syncOwnerCompanyFromScope();
    refreshOwnerPositions().finally(() => updateReadiness());
    refreshAutoCode();
  });
  byId("strategy-period-owner-company")?.addEventListener("change", () => {
    clearInvalidField("strategy-period-owner-company");
    clearInvalidField("strategy-period-owner-position");
    clearInvalidField("strategy-period-current-owner-person-display");
    refreshOwnerPositions().finally(() => updateReadiness());
  });
  byId("strategy-period-owner-position")?.addEventListener("change", () => {
    clearInvalidField("strategy-period-owner-position");
    clearInvalidField("strategy-period-current-owner-person-display");
    syncCurrentOwnerPerson();
    updateReadiness();
  });
  ["strategy-period-bu", "strategy-period-region", "strategy-period-start", "strategy-period-end", "strategy-period-default", "strategy-period-notes"]
    .forEach((id) => byId(id)?.addEventListener(id.includes("notes") ? "input" : "change", () => {
      if (id === "strategy-period-bu" || id === "strategy-period-region") {
        clearInvalidField("strategy-period-owner-company");
        clearInvalidField("strategy-period-owner-position");
        clearInvalidField("strategy-period-current-owner-person-display");
        syncOwnerCompanyFromScope();
        refreshOwnerPositions().finally(() => updateReadiness());
        return;
      }
      updateReadiness();
    }));
  editableFieldIds.forEach((fieldId) => {
    const el = byId(fieldId);
    if (!el) return;
    const eventName = el.tagName === "SELECT" ? "change" : "input";
    el.addEventListener(eventName, () => {
      clearInvalidField(fieldId);
      updateReadiness();
    });
  });

  load().catch((err) => showError(err, "Could not load strategy periods."));
})(window, document);
