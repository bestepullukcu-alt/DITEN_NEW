(function (window, document) {
  "use strict";

  const api = window.strategyPlanningApi;
  const workbook = window.enterpriseWorkbookOptions || {};
  const ui = window.enterpriseStrategyUi || {};
  const tableBody = document.querySelector("#planning-cycles-table tbody");
  const modalEl = document.getElementById("planningCycleEditorModal");
  const modal = modalEl ? new bootstrap.Modal(modalEl) : null;
  const isCreatePage = String(window.planningCycleEditorMode || "").trim().toLowerCase() === "create-page";
  const planningCyclesListUrl = "/management-governance/enterprise-strategy-business-performance/planning/cycles";
  const planningCycleCreateUrl = "/management-governance/enterprise-strategy-business-performance/planning/cycles/create";

  const readinessIndicatorEl = document.getElementById("planning-cycle-readiness-indicator");
  const readinessTextEl = document.getElementById("planning-cycle-readiness-text");
  const readinessMissingEl = document.getElementById("planning-cycle-readiness-missing");
  const readinessBlockersEl = document.getElementById("planning-cycle-readiness-blockers");
  const identityStateEl = document.getElementById("planning-cycle-sec-identity-state");
  const horizonStateEl = document.getElementById("planning-cycle-sec-horizon-state");

  let lookups = {};
  let rows = [];
  let editId = "";
  let ownerLookup = [];
  let searchTimer = null;
  const editableFieldIds = [
    "planning-cycle-name",
    "planning-cycle-code",
    "planning-cycle-type",
    "planning-cycle-owner-company",
    "planning-cycle-owner-position",
    "planning-cycle-current-owner-person-display",
    "planning-cycle-effective-from",
    "planning-cycle-effective-to"
  ];

  function text(v) { return String(v || "").trim(); }
  function fmtDate(v) {
    if (!v) return "-";
    const d = new Date(v);
    return Number.isNaN(d.getTime()) ? "-" : d.toLocaleDateString();
  }
  function notify(message, kind) { ui.notify?.(message, kind || "success"); }
  function showError(err, fallback) { notify(ui.getErrorMessage?.(err, fallback) || fallback, "danger"); }
  function isStatus(row, value) { return text(row?.status).toLowerCase() === value.toLowerCase(); }
  function statusBadge(status) {
    const normalized = text(status).toLowerCase();
    if (normalized === "active") return '<span class="es-status-pill is-active">Active</span>';
    if (normalized === "draft") return '<span class="es-status-pill is-draft">Draft</span>';
    if (normalized === "archived") return '<span class="es-status-pill is-archived">Archived</span>';
    return `<span class="es-status-pill is-info">${text(status) || "-"}</span>`;
  }
  function byId(id) { return document.getElementById(id); }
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
  function selectedLabel(el) {
    return text(el?.selectedOptions?.[0]?.textContent || el?.selectedOptions?.[0]?.label || "");
  }
  function companyLabel(companyId) {
    return text(workbook.companyDisplayName?.(companyId) || companyId);
  }
  function positionLabel(positionId) {
    return text(workbook.positionDisplayName?.(positionId) || positionId);
  }
  function ownershipSummaryText() {
    const company = companyLabel(byId("planning-cycle-owner-company")?.value);
    const position = positionLabel(byId("planning-cycle-owner-position")?.value);
    const person = text(byId("planning-cycle-current-owner-person-display")?.value);
    return [company || "-", position || "-", person || "-"].join(" -> ");
  }
  function syncOwnershipSummary() {
    const summaryEl = byId("planning-cycle-accountability-summary");
    if (summaryEl) summaryEl.value = ownershipSummaryText();
  }
  function setOwnershipHelp(id, message) {
    const el = byId(id);
    if (el) el.textContent = message;
  }
  function resolveCurrentOwnerState() {
    const companyId = text(byId("planning-cycle-owner-company")?.value);
    const positionId = text(byId("planning-cycle-owner-position")?.value);
    const personId = text(byId("planning-cycle-current-owner-person")?.value);
    const incumbents = companyId && positionId
      ? (workbook.usersForOwnershipContext?.(companyId, positionId, { activeOnly: true }) || [])
      : [];
    const currentMatches = personId
      ? Boolean((workbook.usersForOwnershipContext?.(companyId, positionId, { activeOnly: false }) || []).some((user) => text(user.id || user.value) === personId))
      : false;
    return {
      companyId,
      positionId,
      personId,
      incumbents,
      incumbent: incumbents[0] || null,
      currentMatches,
      requiresNamedOwner: Boolean(positionId && incumbents.length)
    };
  }
  function syncCurrentOwnerPerson() {
    const hiddenEl = byId("planning-cycle-current-owner-person");
    const displayEl = byId("planning-cycle-current-owner-person-display");
    if (!hiddenEl || !displayEl) return;
    const state = resolveCurrentOwnerState();
    if (!state.companyId || !state.positionId) {
      hiddenEl.value = "";
      displayEl.value = "";
      setOwnershipHelp("planning-cycle-current-owner-person-help", "Current Owner Person is resolved automatically from the active incumbent.");
      syncOwnershipSummary();
      return;
    }
    if (state.incumbent) {
      hiddenEl.value = text(state.incumbent.id || state.incumbent.value);
      displayEl.value = text(state.incumbent.fullName || state.incumbent.label);
      setOwnershipHelp("planning-cycle-current-owner-person-help", `Active incumbent resolved for ${positionLabel(state.positionId)}.`);
    } else {
      hiddenEl.value = "";
      displayEl.value = "";
      setOwnershipHelp("planning-cycle-current-owner-person-help", "No current incumbent found.");
    }
    syncOwnershipSummary();
  }
  async function refreshOwnerPositions() {
    const companyId = text(byId("planning-cycle-owner-company")?.value);
    const positionEl = byId("planning-cycle-owner-position");
    if (!positionEl) return;
    const current = text(positionEl.value);
    if (!companyId) {
      workbook.fillSelect?.(positionEl, [], { placeholder: "Select owner company / org first", keepCurrent: false });
      positionEl.value = "";
      positionEl.disabled = true;
      setOwnershipHelp("planning-cycle-owner-position-help", "Select Owner Company / Org to load valid positions.");
      syncCurrentOwnerPerson();
      return;
    }
    let positionState = workbook.positionLoadState?.() || { status: "idle", error: "" };
    const hasLoadedOptions = (workbook.positionOptions?.() || []).length > 0;
    if ((!hasLoadedOptions || positionState.status === "idle" || positionState.status === "loading") && typeof workbook.ensurePositionsLoaded === "function") {
      positionEl.disabled = true;
      setOwnershipHelp("planning-cycle-owner-position-help", "Loading available positions...");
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
      setOwnershipHelp("planning-cycle-owner-position-help", positionState.error || "Position data could not be loaded.");
      syncCurrentOwnerPerson();
      return;
    }
    setOwnershipHelp("planning-cycle-owner-position-help", "Loading available positions...");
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
      "planning-cycle-owner-position-help",
      options.length
        ? (scopedOptions.length
          ? `Owner Position is filtered by ${companyLabel(companyId)}.`
          : `Showing API position list for ${companyLabel(companyId)}.`)
        : `No positions available from the Position API.`
    );
    syncCurrentOwnerPerson();
  }
  function fillOwnerCompanySelects() {
    const options = workbook.companyOptions?.() || [];
    workbook.fillSelect?.(byId("planning-cycle-owner-company"), options, { placeholder: "Select owner company / org", keepCurrent: true });
  }
  function setSummaryCards(items) {
    const all = items || [];
    const total = all.length;
    const active = all.filter((x) => isStatus(x, "Active")).length;
    const draft = all.filter((x) => isStatus(x, "Draft")).length;
    const archived = all.filter((x) => isStatus(x, "Archived")).length;
    if (byId("planning-cycle-total")) byId("planning-cycle-total").textContent = String(total);
    if (byId("planning-cycle-active")) byId("planning-cycle-active").textContent = String(active);
    if (byId("planning-cycle-draft")) byId("planning-cycle-draft").textContent = String(draft);
    if (byId("planning-cycle-archived")) byId("planning-cycle-archived").textContent = String(archived);
  }

  function normalizeCodePart(value) {
    return text(value).toUpperCase().replace(/[^A-Z0-9]+/g, "").slice(0, 6);
  }

  function planningTypeCode(value) {
    const v = text(value).toLowerCase();
    if (!v) return "GEN";
    if (v.includes("annual")) return "ANN";
    if (v.includes("multi")) return "MYS";
    if (v.includes("rolling")) return "ROL";
    if (v.includes("quarter")) return "QRP";
    if (v.includes("transform")) return "TRH";
    return normalizeCodePart(value) || "GEN";
  }

  function autoPlanningCycleCode() {
    const namePart = normalizeCodePart(byId("planning-cycle-name")?.value);
    const typePart = planningTypeCode(byId("planning-cycle-type")?.value);
    const stamp = Date.now().toString().slice(-6);
    return `PC-${typePart}-${namePart || "CYCLE"}-${stamp}`;
  }

  function refreshAutoCode() {
    if (editId) return;
    const codeEl = byId("planning-cycle-code");
    if (!codeEl) return;
    codeEl.value = autoPlanningCycleCode();
  }

  function errorHost() { return byId("planning-cycle-form-error"); }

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
    host.innerHTML = `<strong>Could not save Planning Cycle.</strong><ul class="mb-0">${list.map((x) => `<li>${x}</li>`).join("")}</ul>`;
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
    if (key.includes("name")) return "planning-cycle-name";
    if (key.includes("code")) return "planning-cycle-code";
    if (key.includes("planningcycletype") || key.includes("type")) return "planning-cycle-type";
    if (key.includes("ownercompany")) return "planning-cycle-owner-company";
    if (key.includes("ownerposition")) return "planning-cycle-owner-position";
    if (key.includes("currentownerperson")) return "planning-cycle-current-owner-person-display";
    if (key.includes("owner")) return "planning-cycle-current-owner-person-display";
    if (key.includes("effectivefrom")) return "planning-cycle-effective-from";
    if (key.includes("effectiveto")) return "planning-cycle-effective-to";
    return "";
  }

  function inferFieldIdsFromMessages(messages) {
    const out = new Set();
    (messages || []).map((x) => text(x).toLowerCase()).forEach((line) => {
      if (line.includes("name")) out.add("planning-cycle-name");
      if (line.includes("code")) out.add("planning-cycle-code");
      if (line.includes("planning cycle type") || line.includes("type is required")) out.add("planning-cycle-type");
      if (line.includes("owner company")) out.add("planning-cycle-owner-company");
      if (line.includes("owner position")) out.add("planning-cycle-owner-position");
      if (line.includes("current owner person")) out.add("planning-cycle-current-owner-person-display");
      if (line.includes("owner")) out.add("planning-cycle-current-owner-person-display");
      if (line.includes("effective from")) out.add("planning-cycle-effective-from");
      if (line.includes("effective to")) out.add("planning-cycle-effective-to");
      if (line.includes("on or after effective from")) {
        out.add("planning-cycle-effective-from");
        out.add("planning-cycle-effective-to");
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
        lines.push("You do not have permission to create or edit Planning Cycles.");
      }
      const details = envelopeError.details || envelopeError.Details;
      if (details && typeof details === "object") {
        Object.values(details).forEach((val) => {
          if (Array.isArray(val)) val.forEach((m) => lines.push(text(m)));
          else if (val) lines.push(text(val));
        });
      }
    }
    if (!lines.length && err?.status === 403) lines.push("You do not have permission to create or edit Planning Cycles.");
    if (payload?.correlationId) lines.push(`Reference ID: ${payload.correlationId}`);
    if (!lines.length) lines.push(fallback);
    return [...new Set(lines.filter(Boolean))];
  }

  function payloadFromForm() {
    if (!editId && !text(byId("planning-cycle-code")?.value)) {
      refreshAutoCode();
    }
    return {
      name: text(byId("planning-cycle-name")?.value),
      code: text(byId("planning-cycle-code")?.value),
      planningCycleType: text(byId("planning-cycle-type")?.value),
      status: text(byId("planning-cycle-status")?.value) || "Draft",
      ownerCompanyId: text(byId("planning-cycle-owner-company")?.value),
      ownerPositionId: text(byId("planning-cycle-owner-position")?.value),
      currentOwnerPersonId: text(byId("planning-cycle-current-owner-person")?.value),
      ownerId: text(byId("planning-cycle-current-owner-person")?.value) || text(byId("planning-cycle-owner-position")?.value),
      description: text(byId("planning-cycle-description")?.value),
      effectiveFrom: text(byId("planning-cycle-effective-from")?.value),
      effectiveTo: text(byId("planning-cycle-effective-to")?.value)
    };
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

  function collectReadiness() {
    const p = payloadFromForm();
    const missing = [];
    if (!p.name) missing.push("Name");
    if (!p.planningCycleType) missing.push("Planning Cycle Type");
    if (!p.ownerCompanyId) missing.push("Owner Company / Org");
    if (!p.ownerPositionId) missing.push("Owner Position");
    const ownerState = resolveCurrentOwnerState();
    if (ownerState.requiresNamedOwner && !p.currentOwnerPersonId) missing.push("Current Owner Person");
    if (!p.effectiveFrom) missing.push("Effective From");
    if (!p.effectiveTo) missing.push("Effective To");

    const blockers = [];
    if (p.effectiveFrom && p.effectiveTo && p.effectiveTo < p.effectiveFrom) {
      blockers.push("Effective To must be on or after Effective From.");
    }
    if (p.currentOwnerPersonId && !ownerState.currentMatches) {
      blockers.push("Current Owner Person must be resolved from the selected position.");
    }

    const identityReady = Boolean(p.name && p.planningCycleType && p.ownerCompanyId && p.ownerPositionId && (!ownerState.requiresNamedOwner || p.currentOwnerPersonId));
    const horizonReady = Boolean(p.effectiveFrom && p.effectiveTo) && !blockers.length;
    const ready = missing.length === 0 && blockers.length === 0;
    return { missing, blockers, ready, identityReady, horizonReady };
  }

  function updateReadiness() {
    const snapshot = collectReadiness();
    if (readinessIndicatorEl) {
      readinessIndicatorEl.className = `es-status-pill ${snapshot.ready ? "is-ready" : "is-blocked"}`;
      readinessIndicatorEl.textContent = `Readiness: ${snapshot.ready ? "Ready" : "Blocked"}`;
    }
    if (readinessTextEl) {
      readinessTextEl.textContent = snapshot.ready
        ? "Cycle can be saved and moved through lifecycle actions."
        : "Complete required fields and resolve blockers to continue.";
    }
    renderReadinessList(readinessMissingEl, snapshot.missing);
    renderReadinessList(readinessBlockersEl, snapshot.blockers);
    setSectionState(identityStateEl, snapshot.identityReady);
    setSectionState(horizonStateEl, snapshot.horizonReady);
    return snapshot;
  }

  async function fillForm(row) {
    byId("planning-cycle-name").value = row?.name || "";
    byId("planning-cycle-code").value = row?.code || "";
    byId("planning-cycle-type").value = row?.planningCycleType || "";
    byId("planning-cycle-status").value = row?.status || "Draft";
    byId("planning-cycle-owner-company").value = row?.ownerCompanyId || "";
    await refreshOwnerPositions();
    byId("planning-cycle-owner-position").value = row?.ownerPositionId || "";
    byId("planning-cycle-current-owner-person").value = row?.currentOwnerPersonId || row?.ownerId || "";
    byId("planning-cycle-current-owner-person-display").value = workbook.userDisplayName?.(row?.currentOwnerPersonId || row?.ownerId || "") || text(row?.currentOwnerPersonId || row?.ownerId || "");
    syncCurrentOwnerPerson();
    byId("planning-cycle-description").value = row?.description || "";
    byId("planning-cycle-effective-from").value = (row?.effectiveFrom || "").slice(0, 10);
    byId("planning-cycle-effective-to").value = (row?.effectiveTo || "").slice(0, 10);
    updateReadiness();
  }

  async function resetForm() {
    await fillForm(null);
    editId = "";
    const titleEl = byId("planning-cycle-modal-title");
    if (titleEl) titleEl.textContent = "Create Planning Cycle";
    if (byId("planning-cycle-status")) byId("planning-cycle-status").value = "Draft";
    refreshAutoCode();
    clearFormError();
    clearFieldErrors();
    updateReadiness();
  }

  function renderTable() {
    if (!tableBody) return;
    if (!rows.length) {
      tableBody.innerHTML = `
        <tr>
          <td colspan="9" class="text-center py-4">
            <div class="es-empty-state-title mb-1">No planning cycles found</div>
            <div class="es-empty-state-note mb-2">Create your first planning cycle or adjust filters to widen results.</div>
            <a class="btn btn-sm btn-primary esbp-create-btn" href="${planningCycleCreateUrl}">Create Planning Cycle</a>
          </td>
        </tr>`;
      return;
    }
    tableBody.innerHTML = rows.map((x) => {
      const status = String(x.status || "").toLowerCase();
      const canView = Boolean(x.id);
      const canEdit = status === "draft";
      const canActivate = status === "draft";
      const canArchive = status === "draft" || status === "active";
      const actionItems = [
        canView ? { action: "view", label: "View", href: `/management-governance/enterprise-strategy-business-performance/planning/cycles/${encodeURIComponent(x.id)}` } : null,
        canEdit ? { action: "edit", label: "Edit" } : null,
        canActivate ? { action: "activate", label: "Activate" } : null,
        canArchive ? { action: "archive", label: "Archive / Delete" } : null
      ].filter(Boolean);
      return `
      <tr>
        <td>${x.code || ""}</td>
        <td>${x.name || ""}</td>
        <td>${x.planningCycleType || ""}</td>
        <td>${ownerLabel(x.ownerId)}</td>
        <td>${statusBadge(x.status)}</td>
        <td>${fmtDate(x.effectiveFrom)}</td>
        <td>${fmtDate(x.effectiveTo)}</td>
        <td>${fmtDate(x.updatedOn || x.updatedAt)}</td>
        <td class="text-end">
          ${window.enterpriseRowActionsMenu?.render?.(x.id, actionItems) || ""}
        </td>
      </tr>`;
    }).join("");
  }

  function fillOwnerSelects() {
    ownerLookup = ownerReferencesFromSources();
    const ownerOptions = ownerLookup.map((x) => ({
      value: text(x.ownerId || x.value),
      label: text(x.displayName || x.label || x.ownerId || x.value)
    })).filter((x) => x.value);
    if (ownerOptions.length) {
      workbook.fillSelect?.(byId("planning-cycle-owner-filter"), ownerOptions, { placeholder: "All owners", keepCurrent: true });
      workbook.fillSelect?.(byId("planning-cycle-owner"), ownerOptions, { placeholder: "Select owner", keepCurrent: true });
      return;
    }
    workbook.fillUserSelect?.(byId("planning-cycle-owner-filter"), { placeholder: "All owners", keepCurrent: true });
    workbook.fillUserSelect?.(byId("planning-cycle-owner"), { placeholder: "Select owner", keepCurrent: true });
  }

  async function wireLookups() {
    const statuses = lookups.planningLifecycleStatuses || [];
    const types = lookups.planningCycleTypes || [];
    workbook.fillSelect?.(byId("planning-cycle-status-filter"), statuses, { placeholder: "All statuses", keepCurrent: true });
    workbook.fillSelect?.(byId("planning-cycle-type-filter"), types, { placeholder: "All planning cycle types", keepCurrent: true });
    workbook.fillSelect?.(byId("planning-cycle-type"), types, { placeholder: "Select", keepCurrent: true });
    fillOwnerSelects();
    fillOwnerCompanySelects();
    await refreshOwnerPositions();
    updateReadiness();
  }

  function applyClientFilters(list) {
    const ownerFilter = text(byId("planning-cycle-owner-filter")?.value).toLowerCase();
    if (!ownerFilter) return list;
    return (list || []).filter((x) => text(x.ownerId).toLowerCase() === ownerFilter);
  }

  function showLoadingState() {
    if (!tableBody) return;
    tableBody.innerHTML = `
      <tr>
        <td colspan="9" class="text-center py-3">
          <div class="es-empty-state-note">Loading planning cycles...</div>
        </td>
      </tr>`;
  }

  async function load() {
    showLoadingState();
    await workbook.ensureLookupsLoaded?.();
    await workbook.ensureUsersLoaded?.();
    await workbook.ensureCompaniesLoaded?.();
    await workbook.ensurePositionsLoaded?.();
    const search = text(byId("planning-cycle-search")?.value);
    const status = text(byId("planning-cycle-status-filter")?.value);
    const type = text(byId("planning-cycle-type-filter")?.value);
    const [lookupResult, listResult] = await Promise.allSettled([
      window.strategyEnterpriseMetaApi?.lookups?.().catch(() => ({})),
      api.listCycles(search, status).catch(() => [])
    ]);
    lookups = lookupResult.status === "fulfilled" ? (lookupResult.value || {}) : {};
    await wireLookups();
    const all = listResult.status === "fulfilled" && Array.isArray(listResult.value) ? listResult.value : [];
    const byType = type ? all.filter((x) => text(x.planningCycleType).toLowerCase() === type.toLowerCase()) : all;
    rows = applyClientFilters(byType);
    setSummaryCards(all);
    renderTable();
  }

  async function save() {
    try {
      clearFormError();
      clearFieldErrors();
      const payload = payloadFromForm();
      const localErrors = [];
      const localFieldIds = new Set();
      if (!payload.name) {
        localErrors.push("Name is required.");
        localFieldIds.add("planning-cycle-name");
      }
      if (!payload.code) {
        localErrors.push("Code could not be generated. Please change Name or Planning Cycle Type.");
        localFieldIds.add("planning-cycle-code");
      }
      if (!payload.planningCycleType) {
        localErrors.push("Planning Cycle Type is required.");
        localFieldIds.add("planning-cycle-type");
      }
      if (!payload.ownerCompanyId) {
        localErrors.push("Owner Company / Org is required.");
        localFieldIds.add("planning-cycle-owner-company");
      }
      if (!payload.ownerPositionId) {
        localErrors.push("Owner Position is required.");
        localFieldIds.add("planning-cycle-owner-position");
      }
      const ownerState = resolveCurrentOwnerState();
      if (ownerState.requiresNamedOwner && !payload.currentOwnerPersonId) {
        localErrors.push("Current Owner Person must be resolved from the selected position.");
        localFieldIds.add("planning-cycle-current-owner-person-display");
      }
      if (payload.currentOwnerPersonId && !ownerState.currentMatches) {
        localErrors.push("Current Owner Person must be resolved from the selected position.");
        localFieldIds.add("planning-cycle-current-owner-person-display");
      }
      if (!payload.effectiveFrom) {
        localErrors.push("Effective From is required.");
        localFieldIds.add("planning-cycle-effective-from");
      }
      if (!payload.effectiveTo) {
        localErrors.push("Effective To is required.");
        localFieldIds.add("planning-cycle-effective-to");
      }
      if (payload.effectiveFrom && payload.effectiveTo && payload.effectiveTo < payload.effectiveFrom) {
        localErrors.push("Effective To must be on or after Effective From.");
        localFieldIds.add("planning-cycle-effective-from");
        localFieldIds.add("planning-cycle-effective-to");
      }
      if (localErrors.length) {
        showFormError(localErrors);
        showFieldErrors([...localFieldIds]);
        updateReadiness();
        return;
      }
      if (editId) {
        await api.updateCycle(editId, payload);
        notify("Planning cycle updated.");
      } else {
        await api.createCycle(payload);
        notify("Planning cycle created.");
      }
      if (isCreatePage && !editId) {
        window.location.assign(planningCyclesListUrl);
        return;
      }
      modal?.hide();
      await load();
    } catch (err) {
      const details = backendErrors(err, "Could not save planning cycle.");
      showFormError(details);
      showFieldErrors(backendFieldIds(err, details));
      updateReadiness();
      showError(err, details[0] || "Could not save planning cycle.");
    }
  }

  async function onTableClick(event) {
    const btn = event.target.closest(".es-row-action-item, button[data-action]");
    if (!btn) return;
    const id = btn.dataset.id || btn.dataset.rowId;
    const action = btn.dataset.action;
    if (!id || !action) return;
    try {
      if (action === "view") return;
      if (action === "edit") {
        event.preventDefault();
        const row = await api.getCycle(id);
        editId = id;
        byId("planning-cycle-modal-title").textContent = "Edit Planning Cycle";
        await fillForm(row || {});
        modal?.show();
        return;
      }
      if (action === "activate") {
        event.preventDefault();
        await api.activateCycle(id);
        notify("Planning cycle activated.");
      } else if (action === "archive") {
        event.preventDefault();
        await api.archiveCycle(id);
        notify("Planning cycle archived.");
      }
      await load();
    } catch (err) {
      showError(err, "Planning cycle action failed.");
    }
  }

  function resetFilters() {
    if (byId("planning-cycle-search")) byId("planning-cycle-search").value = "";
    if (byId("planning-cycle-status-filter")) byId("planning-cycle-status-filter").value = "";
    if (byId("planning-cycle-type-filter")) byId("planning-cycle-type-filter").value = "";
    if (byId("planning-cycle-owner-filter")) byId("planning-cycle-owner-filter").value = "";
    if (window.jQuery) {
      ["planning-cycle-status-filter", "planning-cycle-type-filter", "planning-cycle-owner-filter"].forEach((id) => {
        const el = byId(id);
        if (el) window.jQuery(el).trigger("change.select2");
      });
    }
  }

  byId("planning-cycle-create")?.addEventListener("click", async () => { await load(); await resetForm(); modal?.show(); });
  byId("planning-cycle-save")?.addEventListener("click", save);
  byId("planning-cycle-refresh")?.addEventListener("click", () => load().catch((e) => showError(e, "Could not refresh planning cycles.")));
  byId("planning-cycle-reset")?.addEventListener("click", () => { resetFilters(); load().catch(() => {}); });
  byId("planning-cycle-search")?.addEventListener("input", () => {
    if (searchTimer) clearTimeout(searchTimer);
    searchTimer = setTimeout(() => load().catch(() => {}), 220);
  });
  byId("planning-cycle-status-filter")?.addEventListener("change", () => load().catch(() => {}));
  byId("planning-cycle-type-filter")?.addEventListener("change", () => load().catch(() => {}));
  byId("planning-cycle-owner-filter")?.addEventListener("change", () => load().catch(() => {}));
  byId("planning-cycle-name")?.addEventListener("input", () => { refreshAutoCode(); updateReadiness(); });
  byId("planning-cycle-type")?.addEventListener("change", () => { refreshAutoCode(); updateReadiness(); });
  byId("planning-cycle-owner-company")?.addEventListener("change", () => {
    clearInvalidField("planning-cycle-owner-company");
    clearInvalidField("planning-cycle-owner-position");
    clearInvalidField("planning-cycle-current-owner-person-display");
    refreshOwnerPositions().finally(() => updateReadiness());
  });
  byId("planning-cycle-owner-position")?.addEventListener("change", () => {
    clearInvalidField("planning-cycle-owner-position");
    clearInvalidField("planning-cycle-current-owner-person-display");
    syncCurrentOwnerPerson();
    updateReadiness();
  });
  editableFieldIds.forEach((fieldId) => {
    const el = byId(fieldId);
    if (!el) return;
    const eventName = el.tagName === "SELECT" ? "change" : "input";
    el.addEventListener(eventName, () => {
      clearInvalidField(fieldId);
      updateReadiness();
    });
  });
  tableBody?.addEventListener("click", onTableClick);

  load()
    .then(() => {
      if (isCreatePage) {
        refreshAutoCode();
        updateReadiness();
      }
    })
    .catch((err) => showError(err, "Could not load planning cycles."));
})(window, document);
