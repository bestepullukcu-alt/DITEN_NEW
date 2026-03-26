(function (window, document) {
  "use strict";

  const tableBody = document.querySelector("#projects-table tbody");
  const detailCard = document.getElementById("project-detail-card");
  const detailContent = document.getElementById("project-detail-content");
  const detailLinkBtn = document.getElementById("project-detail-link-btn");
  const ppmModal = new bootstrap.Modal(document.getElementById("projectPpmModal"));
  const linkModal = new bootstrap.Modal(document.getElementById("projectLinkModal"));
  const ppmModalEl = document.getElementById("projectPpmModal");
  const linkModalEl = document.getElementById("projectLinkModal");
  const ppmErr = document.getElementById("project-ppm-error");
  const linkErr = document.getElementById("project-link-error");
  const initiativeList = document.getElementById("ppm-initiative-list");
  const projectList = document.getElementById("link-project-list");
  const headerRow = document.getElementById("projects-header-row");

  const state = { rows: [], filtered: [], initiatives: [], objectives: [], goals: [], kpis: [], selected: null };
  const byId = (id) => document.getElementById(id);
  const importFileInput = byId("project-import-file");
  const importWorkbookInput = byId("project-import-workbook-file");
  const importPageActionBtn = byId("project-data-import-page");
  const importWorkbookActionBtn = byId("project-data-import-workbook");
  const ppmCreateBtn = byId("project-ppm-create");
  const dateRegex = /^\d{4}-\d{2}-\d{2}$/;
  const workbook = window.enterpriseWorkbookOptions || {};
  const resolveUserId = (value) => workbook.userId?.(value) || String(value || "").trim();
  const resolveUserName = (value) => workbook.userDisplayName?.(value) || String(value || "").trim();
  const ppmRequiredIds = [
    "ppm-project-name",
    "ppm-parent-initiative",
    "ppm-project-owner",
    "ppm-project-sponsor",
    "ppm-project-status",
    "ppm-project-phase",
    "ppm-project-start-period",
    "ppm-project-end-period",
    "ppm-project-scope-mode",
    "ppm-project-delivery-company",
    "ppm-project-applicable-companies"
  ];
  const linkRequiredIds = ["link-project-id", "link-parent-initiative"];
  let ppmDirty = false;
  let linkDirty = false;

  function extractLeadingId(value) {
    const raw = String(value || "").trim();
    if (!raw) return "";
    const m = raw.match(/^([^—-]+)\s*[—-]\s*/);
    return m ? m[1].trim() : raw;
  }
  function getVal(id) {
    return byId(id)?.value?.trim() || "";
  }
  function getMultiVals(id) {
    return Array.from(byId(id)?.selectedOptions || []).map((x) => String(x.value || "").trim()).filter(Boolean);
  }
  function parseNumber(str) {
    const raw = String(str || "").trim();
    if (!raw) return null;
    const n = parseFloat(raw.replace(/[^0-9.-]/g, ""));
    return Number.isFinite(n) ? n : null;
  }
  function setVisible(el, show) {
    if (!el) return;
    const host = el.closest(".form-control-validation") || el.closest(".col-12") || el.parentElement;
    if (host) host.classList.toggle("d-none", !show);
    el.disabled = !show;
  }
  function applyScopeModeRules() {
    const scopeMode = getVal("ppm-project-scope-mode");
    const delivery = byId("ppm-project-delivery-company");
    const applicable = byId("ppm-project-applicable-companies");
    const isMulti = scopeMode === "MultiCompany";
    setVisible(applicable, isMulti);
    if (delivery) delivery.required = scopeMode === "SingleCompany" || isMulti;
    if (applicable) applicable.required = isMulti;
    if (!isMulti && applicable) {
      Array.from(applicable.options || []).forEach((o) => { o.selected = false; });
      window.enterpriseModalFormUtils?.clearFieldError?.(applicable);
      if (window.jQuery) window.jQuery(applicable).trigger("change.select2");
    }
    if (scopeMode === "Enterprise" && delivery) delivery.required = false;
  }
  function applyBudgetTypeRules() {
    const budgetType = getVal("ppm-project-budget-type");
    const capex = byId("ppm-project-capex");
    const opex = byId("ppm-project-opex");
    if (!budgetType) { setVisible(capex, false); setVisible(opex, false); return; }
    if (budgetType === "CapEx") { setVisible(capex, true); setVisible(opex, false); return; }
    if (budgetType === "OpEx") { setVisible(capex, false); setVisible(opex, true); return; }
    setVisible(capex, true); setVisible(opex, true);
  }
  function openSectionForField(fieldId) {
    const el = byId(fieldId);
    const section = el?.closest("details.es-collapsible-group");
    if (section) section.open = true;
  }

  function ensureInputDatalist(inputId, listId, values) {
    const input = byId(inputId);
    if (!input) return;
    input.setAttribute("list", listId);
    let dl = byId(listId);
    if (!dl) {
      dl = document.createElement("datalist");
      dl.id = listId;
      input.insertAdjacentElement("afterend", dl);
    }
    workbook.fillDatalist?.(dl, values || []);
  }

  const filters = {
    search: byId("project-search"),
    status: byId("project-filter-status"),
    phase: byId("project-filter-phase"),
    risk: byId("project-filter-risk"),
    parentGoal: byId("project-filter-parent-goal"),
    parentObjective: byId("project-filter-parent-objective"),
    parentInitiative: byId("project-filter-parent-initiative"),
    owner: byId("project-filter-owner"),
    sponsor: byId("project-filter-sponsor"),
    delivery: byId("project-filter-delivery"),
    readiness: byId("project-filter-readiness"),
    deliveryCompany: byId("project-filter-delivery-company"),
    fundingCompany: byId("project-filter-funding-company"),
    scope: byId("project-filter-scope")
  };
  let tableControls = null;
  let pager = null;
  let filterSummaryHost = null;
  let filterDrawer = null;
  try {
    tableControls = window.enterpriseTableControls?.create({
      pageKey: "projects",
      storageKey: "projectsTableLayout",
      columnsButtonId: "project-columns-btn",
      columns: [
        { key: "projectId", label: "Project ID", defaultVisible: false },
        { key: "projectName", label: "Project", defaultVisible: true },
        { key: "parentInitiativeId", label: "Parent Initiative ID", defaultVisible: false },
        { key: "parentObjectiveId", label: "Parent Objective ID", defaultVisible: false },
        { key: "parentGoalId", label: "Parent Goal ID", defaultVisible: false },
        { key: "initiative", label: "Initiative", defaultVisible: true },
        { key: "objective", label: "Objective", defaultVisible: true },
        { key: "goal", label: "Goal", defaultVisible: true },
        { key: "ownerPm", label: "PM / Owner", defaultVisible: true },
        { key: "sponsor", label: "Sponsor", defaultVisible: true },
        { key: "status", label: "Status", defaultVisible: true },
        { key: "phase", label: "Stage / Phase", defaultVisible: true },
        { key: "deliveryType", label: "Delivery Type", defaultVisible: false },
        { key: "deliveryCompanyId", label: "Delivery Company", defaultVisible: false },
        { key: "fundingCompanyId", label: "Funding / Owning Company", defaultVisible: false },
        { key: "riskRating", label: "Risk Rating", defaultVisible: true },
        { key: "readinessStatus", label: "Readiness Status", defaultVisible: true },
        { key: "startDate", label: "Start Date", defaultVisible: false },
        { key: "endDate", label: "End Date", defaultVisible: false },
        { key: "entityScope", label: "Entity Scope", defaultVisible: false },
        { key: "version", label: "Version", defaultVisible: false },
        { key: "actions", label: "Actions", defaultVisible: true }
      ],
      onChange: () => applyFilters()
    }) || null;
  } catch (err) {
    console.error("projects table controls init failed", err);
  }
  filterSummaryHost = document.getElementById("project-active-filters")
    || window.enterpriseTablePageUtils?.ensureFilterSummaryHost?.(document.getElementById("project-open-filters")?.parentElement || null, "projects");
  pager = window.enterpriseTablePageUtils?.createPager?.({
    pageKey: "projectsTable",
    tableEl: document.getElementById("projects-table"),
    tableControls,
    defaultPageSize: 25,
    onChange: () => applyFilters(false)
  });
  const fallbackColumns = [
    { key: "projectId", label: "Project ID" }, { key: "projectName", label: "Project" },
    { key: "parentInitiativeId", label: "Parent Initiative ID" }, { key: "parentObjectiveId", label: "Parent Objective ID" },
    { key: "parentGoalId", label: "Parent Goal ID" }, { key: "ownerPm", label: "PM / Owner" },
    { key: "sponsor", label: "Sponsor" }, { key: "status", label: "Status" }, { key: "phase", label: "Stage / Phase" },
    { key: "deliveryCompanyId", label: "Delivery Company" }, { key: "fundingCompanyId", label: "Funding / Owning Company" },
    { key: "riskRating", label: "Risk Rating" }, { key: "readinessStatus", label: "Readiness Status" },
    { key: "version", label: "Version" }, { key: "actions", label: "Actions" }
  ];
  const filterLabels = {
    search: "Search",
    status: "Status",
    phase: "Stage / Phase",
    risk: "Risk Rating",
    parentGoal: "Parent Goal",
    parentObjective: "Parent Objective",
    parentInitiative: "Parent Initiative",
    owner: "PM / Owner",
    sponsor: "Sponsor",
    delivery: "Delivery Type",
    deliveryCompany: "Delivery Company",
    fundingCompany: "Funding / Owning Company",
    readiness: "Readiness Status",
    scope: "Entity Scope"
  };

  function deriveFromInitiative(initiativeId) {
    const ini = state.initiatives.find((x) => x.initiativeId === initiativeId);
    return { objectiveId: ini?.parentObjectiveId || "", goalId: ini?.parentGoalId || "" };
  }

  function getCell(r, key) {
    if (key === "projectId") return r.projectId || "-";
    if (key === "projectName") return r.projectName || "-";
    if (key === "parentInitiativeId") return r.parentInitiativeId || "-";
    if (key === "parentObjectiveId") return r.parentObjectiveId || "-";
    if (key === "parentGoalId") return r.parentGoalId || "-";
    if (key === "initiative") return r.initiative || "-";
    if (key === "objective") return r.objective || "-";
    if (key === "goal") return r.goal || "-";
    if (key === "ownerPm") return resolveUserName(r.ownerPm) || "-";
    if (key === "sponsor") return r.sponsor || "-";
    if (key === "status") return r.status || "-";
    if (key === "phase") return r.phase || "-";
    if (key === "deliveryType") return r.deliveryType || "-";
    if (key === "deliveryCompanyId") return r.deliveryCompanyId || "-";
    if (key === "fundingCompanyId") return r.fundingCompanyId || "-";
    if (key === "riskRating") return r.riskRating || "-";
    if (key === "readinessStatus") return r.readinessStatus || "-";
    if (key === "startDate") return r.startDate || "-";
    if (key === "endDate") return r.endDate || "-";
    if (key === "entityScope") return r.entityScope || "-";
    if (key === "version") return String(r.version ?? 0);
    if (key === "actions") return window.enterpriseRowActionsMenu?.render?.(r.projectId, [
      { action: "view", label: "View" },
      { action: "editTraceability", label: "Edit traceability" },
      { action: "openPpm", label: "Open in PPM" },
      { action: "linkToggle", label: "Link existing / unlink" },
      { divider: true },
      { action: "exportRow", label: "Export row" }
    ]) || "";
    return "";
  }

  function render(rows) {
    tableBody.innerHTML = "";
    const cols = tableControls?.getVisibleColumns?.() || fallbackColumns;
    const hdr = headerRow || document.querySelector("#projects-table thead tr");
    if (hdr) {
      hdr.innerHTML = cols.map((c) => {
      if (c.key === "actions") return `<th data-col-key="${c.key}" class="text-end es-row-actions-col"><span class="es-table-head-label">${c.label}</span></th>`;
      return `<th data-col-key="${c.key}"><span class="es-col-drag-handle me-1" title="Drag to reorder">⋮⋮</span><button type="button" class="btn btn-link btn-sm p-0 text-decoration-none es-table-head-label project-sort" data-key="${c.key}">${c.label}${tableControls?.sortIndicator?.(c.key) || ""}</button></th>`;
    }).join("");
    }
    rows.forEach((r) => {
      const tr = document.createElement("tr");
      tr.style.cursor = "pointer";
      tr.innerHTML = cols.map((c) => `<td class="${c.key === "actions" ? "text-end es-row-actions-col" : ""}">${getCell(r, c.key)}</td>`).join("");
      tr.addEventListener("click", () => selectRow(r));
      tr.querySelectorAll(".es-row-action-item").forEach((el) => {
        el.addEventListener("click", (e) => {
          e.stopPropagation();
          const action = String(el.dataset.action || "");
          if (action === "view") {
            selectRow(r);
            return;
          }
          e.preventDefault();
          if (action === "editTraceability") {
            selectRow(r);
            openLinkModal(r);
            return;
          }
          if (action === "openPpm") {
            notify("Opening in PPM is not yet wired for this environment.", "warning");
            return;
          }
          if (action === "linkToggle") {
            selectRow(r);
            openLinkModal(r);
            return;
          }
          if (action === "exportRow") {
            window.enterpriseWorkbookIo?.exportCsv?.("project_row.csv", toProjectSheetRows([r]));
          }
        });
      });
      tableBody.appendChild(tr);
    });
    if (!rows.length) {
      const tr = document.createElement("tr");
      tr.innerHTML = `<td colspan="${cols.length}" class="text-center text-muted py-3">No projects found for the current filters.</td>`;
      tableBody.appendChild(tr);
    }
    (hdr || document).querySelectorAll(".project-sort").forEach((btn) => btn.addEventListener("click", () => tableControls?.cycleSort?.(btn.dataset.key)));
    window.enterpriseTablePageUtils?.bindHeaderColumnDrag?.(hdr, {
      onReorder: (fromKey, toKey) => tableControls?.moveColumnTo?.(fromKey, toKey)
    });
  }

  function selectRow(r) {
    state.selected = r;
    detailCard.classList.remove("d-none");
    detailContent.innerHTML = `<strong>${r.projectId}</strong> - ${r.projectName}<br/>Initiative: ${r.initiative}<br/>Status: ${r.status}<br/>PM: ${resolveUserName(r.ownerPm) || "-"}<br/>Risk: ${r.riskRating}`;
  }

  function applyFilters(resetPage = true) {
    const q = String(filters.search.value || "").trim().toLowerCase();
    state.filtered = state.rows.filter((r) => {
      const blob = [r.projectId, r.projectName, r.parentInitiativeId, r.parentObjectiveId, r.parentGoalId, resolveUserName(r.ownerPm), resolveUserId(r.ownerPm), r.sponsor, r.deliveryCompanyId, r.fundingCompanyId, r.status, r.phase, r.successMetric].join(" ").toLowerCase();
      if (q && !blob.includes(q)) return false;
      if (filters.status.value && r.status !== filters.status.value) return false;
      if (filters.phase.value && r.phase !== filters.phase.value) return false;
      if (filters.risk.value && r.riskRating !== filters.risk.value) return false;
      if (filters.parentGoal.value && r.parentGoalId !== filters.parentGoal.value) return false;
      if (filters.parentObjective.value && r.parentObjectiveId !== filters.parentObjective.value) return false;
      if (filters.parentInitiative.value && r.parentInitiativeId !== filters.parentInitiative.value) return false;
      if (filters.owner.value && resolveUserId(r.ownerPm) !== filters.owner.value) return false;
      if (filters.sponsor.value && r.sponsor !== filters.sponsor.value) return false;
      if (filters.delivery.value && r.deliveryType !== filters.delivery.value) return false;
      if (filters.deliveryCompany.value && String(r.deliveryCompanyId || "").toLowerCase() !== String(filters.deliveryCompany.value || "").toLowerCase()) return false;
      if (filters.fundingCompany.value && String(r.fundingCompanyId || "").toLowerCase() !== String(filters.fundingCompany.value || "").toLowerCase()) return false;
      if (filters.readiness.value && r.readinessStatus !== filters.readiness.value) return false;
      if (filters.scope.value && !String(r.entityScope || "").toLowerCase().includes(String(filters.scope.value).toLowerCase())) return false;
      return true;
    });
    tableControls?.setFilters?.({
      search: filters.search.value,
      status: filters.status.value,
      phase: filters.phase.value,
      risk: filters.risk.value,
      parentGoal: filters.parentGoal.value,
      parentObjective: filters.parentObjective.value,
      parentInitiative: filters.parentInitiative.value,
      owner: filters.owner.value,
      sponsor: filters.sponsor.value,
      delivery: filters.delivery.value,
      deliveryCompany: filters.deliveryCompany.value,
      fundingCompany: filters.fundingCompany.value,
      readiness: filters.readiness.value,
      scope: filters.scope.value
    });
    filterDrawer?.setAppliedState(tableControls?.getFilters?.() || {});
    state.filtered = tableControls?.sortRows?.(state.filtered, (r, key) => r[key] ?? "") || state.filtered;
    if (resetPage) pager?.resetToFirstPage?.();
    const paged = pager?.paginate?.(state.filtered) || state.filtered;
    render(paged);
  }

  function hydrateOptions() {
    const uniq = (arr) => [...new Set(arr.filter(Boolean))];
    const companies = workbook.companies || [];
    const companyLabel = (c) => workbook.companyLabel ? workbook.companyLabel(c) : (c.companyName || c.companyId || "");
    workbook.fillSelect?.(filters.status, workbook.lifecycleStatus || state.rows.map((x) => x.status), { placeholder: "Status" });
    workbook.fillSelect?.(filters.phase, workbook.projectStageValues || uniq(state.rows.map((x) => x.phase)), { placeholder: "Stage / Phase" });
    workbook.fillSelect?.(filters.risk, workbook.complexityRiskScale || state.rows.map((x) => x.riskRating), { placeholder: "Risk Rating" });
    workbook.fillSelect?.(filters.parentGoal, uniq(state.rows.map((x) => x.parentGoalId)), { placeholder: "Parent Goal" });
    workbook.fillSelect?.(filters.parentObjective, uniq(state.rows.map((x) => x.parentObjectiveId)), { placeholder: "Parent Objective" });
    workbook.fillSelect?.(filters.parentInitiative, uniq(state.rows.map((x) => x.parentInitiativeId)), { placeholder: "Parent Initiative" });
    workbook.fillSelect?.(filters.owner, workbook.userOptions?.() || [], { placeholder: "PM / Owner" });
    workbook.fillSelect?.(filters.sponsor, workbook.projectSponsorValues || uniq(state.rows.map((x) => x.sponsor)), { placeholder: "Sponsor" });
    workbook.fillSelect?.(filters.delivery, workbook.projectDeliveryValues || uniq(state.rows.map((x) => x.deliveryType)), { placeholder: "Delivery Type" });
    workbook.fillSelect?.(filters.readiness, workbook.readinessValues || uniq(state.rows.map((x) => x.readinessStatus)), { placeholder: "Readiness Status" });
    workbook.fillDatalist?.(document.getElementById("project-company-list"), companies.map((c) => companyLabel(c)));
    initiativeList.innerHTML = state.initiatives.map((i) => `<option value="${i.initiativeId}"></option><option value="${i.initiativeId} — ${i.initiativeName || ""}"></option>`).join("");
    projectList.innerHTML = state.rows.map((p) => `<option value="${p.projectId}"></option><option value="${p.projectId} — ${p.projectName || ""}"></option>`).join("");
    workbook.fillSelect?.(byId("ppm-project-owner"), workbook.userOptions?.() || [], { placeholder: "Select owner" });
    workbook.fillSelect?.(byId("ppm-project-sponsor"), workbook.projectSponsorValues || uniq(state.rows.map((x) => x.sponsor)), { placeholder: "" });
    workbook.fillSelect?.(byId("ppm-project-status"), workbook.lifecycleStatus || uniq(state.rows.map((x) => x.status)), { placeholder: "" });
    workbook.fillSelect?.(byId("ppm-project-phase"), workbook.projectStageValues || uniq(state.rows.map((x) => x.phase)), { placeholder: "" });
    workbook.fillSelect?.(byId("ppm-project-delivery-type"), workbook.projectDeliveryValues || uniq(state.rows.map((x) => x.deliveryType)), { placeholder: "" });
    workbook.fillSelect?.(byId("ppm-project-success-metric"), state.kpis.length ? state.kpis.map((x) => x.name || x.kpiName || x.id) : uniq(state.rows.map((x) => x.successMetric)), { placeholder: "" });
    workbook.fillSelect?.(byId("ppm-project-entity-scope"), workbook.entityScopes || uniq(state.rows.map((x) => x.entityScope)), { placeholder: "" });
    workbook.fillSelect?.(byId("ppm-project-priority"), workbook.priorities || ["Critical", "High", "Medium", "Low"], { placeholder: "" });
    workbook.fillSelect?.(byId("ppm-project-risk-rating"), workbook.complexityRiskScale || uniq(state.rows.map((x) => x.riskRating)), { placeholder: "" });
    workbook.fillSelect?.(byId("ppm-project-readiness"), workbook.readinessValues || uniq(state.rows.map((x) => x.readinessStatus)), { placeholder: "" });
    workbook.fillSelect?.(byId("ppm-project-scope-mode"), workbook.scopeModeValues || ["Enterprise", "SingleCompany", "MultiCompany"], { placeholder: "" });
    workbook.fillSelect?.(byId("ppm-project-currency"), workbook.currencyCodes || ["USD", "EUR", "GBP", "AED", "SAR"], { placeholder: "" });
    workbook.fillSelect?.(byId("ppm-project-budget-type"), workbook.budgetTypeValues || ["CapEx", "OpEx", "Mixed"], { placeholder: "" });
    workbook.fillSelect?.(byId("ppm-project-budget-basis"), workbook.budgetBasisValues || ["Top-down", "Bottom-up", "Hybrid"], { placeholder: "" });
    const fillCompanySelect = (el) => {
      if (!el) return;
      const cur = el.multiple ? Array.from(el.selectedOptions || []).map((o) => o.value).filter(Boolean) : [el.value].filter(Boolean);
      el.innerHTML = el.multiple ? "" : '<option value=""></option>';
      companies.forEach((c) => { const opt = document.createElement("option"); opt.value = c.companyId || ""; opt.textContent = companyLabel(c); if (cur.includes(opt.value)) opt.selected = true; el.appendChild(opt); });
    };
    fillCompanySelect(byId("ppm-project-delivery-company"));
    fillCompanySelect(byId("ppm-project-funding-company"));
    fillCompanySelect(byId("ppm-project-applicable-companies"));
    if (window.jQuery) {
      window.jQuery("#ppm-project-delivery-company").trigger("change.select2");
      window.jQuery("#ppm-project-funding-company").trigger("change.select2");
      window.jQuery("#ppm-project-applicable-companies").trigger("change.select2");
    }
    ensureInputDatalist("project-filter-scope", "project-filter-scope-list", workbook.entityScopes || uniq(state.rows.map((x) => x.entityScope)));
    applyScopeModeRules();
    applyBudgetTypeRules();
    const saved = tableControls?.getFilters?.() || {};
    Object.entries(saved).forEach(([k, v]) => { if (filters[k]) filters[k].value = v; });
    filterDrawer = window.enterpriseFilterDrawer?.create?.({
      pageKey: "projects",
      triggerId: "project-open-filters",
      drawerId: "projectFilterDrawer",
      applyButtonId: "project-apply-filters",
      cancelButtonId: "project-cancel-filters",
      clearButtonId: "project-clear-filters",
      chipHostId: "project-active-filters",
      fields: {
        search: filters.search,
        status: filters.status,
        phase: filters.phase,
        risk: filters.risk,
        parentGoal: filters.parentGoal,
        parentObjective: filters.parentObjective,
        parentInitiative: filters.parentInitiative,
        owner: filters.owner,
        sponsor: filters.sponsor,
        delivery: filters.delivery,
        deliveryCompany: filters.deliveryCompany,
        fundingCompany: filters.fundingCompany,
        readiness: filters.readiness,
        scope: filters.scope
      },
      labels: filterLabels,
      defaults: {
        search: "",
        status: "",
        phase: "",
        risk: "",
        parentGoal: "",
        parentObjective: "",
        parentInitiative: "",
        owner: "",
        sponsor: "",
        delivery: "",
        deliveryCompany: "",
        fundingCompany: "",
        readiness: "",
        scope: ""
      },
      onApply: () => applyFilters(true)
    }) || filterDrawer;
    filterDrawer?.setAppliedState(saved);
  }

  function openLinkModal(item) {
    linkErr.classList.add("d-none");
    byId("link-project-id").value = item?.projectId || "";
    byId("link-parent-initiative").value = item?.parentInitiativeId || "";
    byId("link-project-parent-objective").value = item?.parentObjectiveId || "";
    byId("link-project-parent-goal").value = item?.parentGoalId || "";
    byId("link-project-note").value = item?.contributionNote || "";
    linkDirty = false;
    linkRequiredIds.forEach((id) => window.enterpriseModalFormUtils?.clearFieldError?.(byId(id)));
    window.enterpriseModalFormUtils?.showValidationSummary?.(linkErr, []);
    linkModal.show();
  }

  function validateLinkForm() {
    const projectId = extractLeadingId(byId("link-project-id")?.value?.trim() || "");
    const parentInitiativeId = extractLeadingId(byId("link-parent-initiative")?.value?.trim() || "");
    const errors = [];
    if (!projectId) errors.push("Project search is required.");
    if (!parentInitiativeId) errors.push("Parent Initiative is required.");
    return errors;
  }

  function linkFieldErrorMap() {
    const out = new Map();
    const projectId = extractLeadingId(byId("link-project-id")?.value?.trim() || "");
    const parentInitiativeId = extractLeadingId(byId("link-parent-initiative")?.value?.trim() || "");
    if (!projectId) out.set("link-project-id", "Project search is required.");
    if (!parentInitiativeId) out.set("link-parent-initiative", "Parent Initiative is required.");
    return out;
  }

  function validatePpmForm() {
    const errors = [];
    if (!getVal("ppm-project-name")) errors.push("Project Name is required.");
    if (!extractLeadingId(getVal("ppm-parent-initiative"))) errors.push("Parent Initiative is required.");
    if (!getVal("ppm-project-owner")) errors.push("Project Owner / PM is required.");
    if (!getVal("ppm-project-sponsor")) errors.push("Project Sponsor is required.");
    if (!getVal("ppm-project-status")) errors.push("Project Status is required.");
    if (!getVal("ppm-project-phase")) errors.push("Stage / Phase is required.");
    const startDate = getVal("ppm-project-start-period");
    const endDate = getVal("ppm-project-end-period");
    if (!startDate) errors.push("Start Date is required.");
    if (!endDate) errors.push("End Date is required.");
    if (startDate && !dateRegex.test(startDate)) errors.push("Start Date must be YYYY-MM-DD.");
    if (endDate && !dateRegex.test(endDate)) errors.push("End Date must be YYYY-MM-DD.");
    if (startDate && endDate && dateRegex.test(startDate) && dateRegex.test(endDate) && new Date(endDate) < new Date(startDate)) errors.push("End Date must be on or after Start Date.");
    const scopeMode = getVal("ppm-project-scope-mode");
    if (!scopeMode) errors.push("Scope Mode is required.");
    if ((scopeMode === "SingleCompany" || scopeMode === "MultiCompany") && !getVal("ppm-project-delivery-company")) errors.push("Delivery Company is required.");
    if (scopeMode === "MultiCompany" && !getMultiVals("ppm-project-applicable-companies").length) errors.push("Applicable Companies required for Multi-Company scope.");
    const budgetAmt = parseNumber(byId("ppm-project-budget-amount")?.value);
    if (budgetAmt !== null) {
      if (!getVal("ppm-project-currency")) errors.push("Currency required when budget amount is entered.");
      if (!getVal("ppm-project-budget-type")) errors.push("Budget Type required when budget amount is entered.");
    }
    return errors;
  }

  function ppmFieldErrorMap() {
    const out = new Map();
    if (!getVal("ppm-project-name")) out.set("ppm-project-name", "Required.");
    if (!extractLeadingId(getVal("ppm-parent-initiative"))) out.set("ppm-parent-initiative", "Required.");
    if (!getVal("ppm-project-owner")) out.set("ppm-project-owner", "Required.");
    if (!getVal("ppm-project-sponsor")) out.set("ppm-project-sponsor", "Required.");
    if (!getVal("ppm-project-status")) out.set("ppm-project-status", "Required.");
    if (!getVal("ppm-project-phase")) out.set("ppm-project-phase", "Required.");
    const startDate = getVal("ppm-project-start-period"), endDate = getVal("ppm-project-end-period");
    if (!startDate) out.set("ppm-project-start-period", "Required.");
    if (!endDate) out.set("ppm-project-end-period", "Required.");
    if (startDate && !dateRegex.test(startDate)) out.set("ppm-project-start-period", "YYYY-MM-DD format.");
    if (endDate && !dateRegex.test(endDate)) out.set("ppm-project-end-period", "YYYY-MM-DD format.");
    if (startDate && endDate && dateRegex.test(startDate) && dateRegex.test(endDate) && new Date(endDate) < new Date(startDate)) out.set("ppm-project-end-period", "Must be >= Start Date.");
    const scopeMode = getVal("ppm-project-scope-mode");
    if (!scopeMode) out.set("ppm-project-scope-mode", "Required.");
    if ((scopeMode === "SingleCompany" || scopeMode === "MultiCompany") && !getVal("ppm-project-delivery-company")) out.set("ppm-project-delivery-company", "Required.");
    if (scopeMode === "MultiCompany" && !getMultiVals("ppm-project-applicable-companies").length) out.set("ppm-project-applicable-companies", "Required for Multi-Company.");
    return out;
  }

  async function createProjectInPpm() {
    const projectName = getVal("ppm-project-name");
    const parentInitiativeId = extractLeadingId(getVal("ppm-parent-initiative"));
    const derived = deriveFromInitiative(parentInitiativeId);
    byId("ppm-project-parent-objective").value = derived.objectiveId;
    byId("ppm-project-parent-goal").value = derived.goalId;
    const errors = validatePpmForm();
    const fieldMap = ppmFieldErrorMap();
    ppmRequiredIds.forEach((id) => window.enterpriseModalFormUtils?.clearFieldError?.(byId(id)));
    fieldMap.forEach((msg, id) => window.enterpriseModalFormUtils?.setFieldError?.(byId(id), msg));
    if (errors.length) {
      window.enterpriseModalFormUtils?.showValidationSummary?.(ppmErr, ["Please fill the required fields highlighted in red.", ...errors]);
      Array.from(fieldMap.keys()).forEach(openSectionForField);
      window.enterpriseModalFormUtils?.focusFirstInvalid?.(ppmModalEl);
      return;
    }
    if (!window.projectStrategyApi?.createStrategyLinked) {
      window.enterpriseModalFormUtils?.showValidationSummary?.(ppmErr, ["Strategy API not available. Hard refresh and retry."]);
      return;
    }
    window.enterpriseModalFormUtils?.setSubmitting?.(ppmCreateBtn, true, "Create in PPM", "Creating...");
    try {
      const applicableCompanyIds = getMultiVals("ppm-project-applicable-companies");
      const body = {
        project: {
          projectName, description: getVal("ppm-project-description"),
          ownerPm: resolveUserId(getVal("ppm-project-owner")), sponsor: getVal("ppm-project-sponsor"),
          status: getVal("ppm-project-status") || "Planned", phase: getVal("ppm-project-phase"),
          deliveryType: getVal("ppm-project-delivery-type"), priorityCode: getVal("ppm-project-priority"),
          startDate: getVal("ppm-project-start-period") || null, endDate: getVal("ppm-project-end-period") || null,
          successMetric: getVal("ppm-project-success-metric"), metricBaseline: getVal("ppm-project-metric-baseline"), metricTarget: getVal("ppm-project-metric-target"),
          entityScopeCode: getVal("ppm-project-entity-scope"),
          budgetAmount: parseNumber(byId("ppm-project-budget-amount")?.value), budgetTypeCode: getVal("ppm-project-budget-type"),
          currencyCode: getVal("ppm-project-currency"), budgetBasisCode: getVal("ppm-project-budget-basis"),
          capexAmount: parseNumber(byId("ppm-project-capex")?.value), opexAmount: parseNumber(byId("ppm-project-opex")?.value),
          budgetSummary: getVal("ppm-project-budget-amount"),
          riskRating: getVal("ppm-project-risk-rating"), readinessStatus: getVal("ppm-project-readiness"),
          deliveryCompanyId: getVal("ppm-project-delivery-company"), fundingCompanyId: getVal("ppm-project-funding-company"),
          scopeModeCode: getVal("ppm-project-scope-mode"), applicableCompanyIds, notes: getVal("ppm-project-trace-note")
        },
        strategyContext: {
          parentInitiativeId, parentObjectiveId: derived.objectiveId || "", parentGoalId: derived.goalId || "",
          scopeModeCode: getVal("ppm-project-scope-mode"), primaryStrategyCompanyId: getVal("ppm-project-delivery-company"),
          applicableCompanyIds, strategyTraceabilityNote: getVal("ppm-project-trace-note"),
          contributionWeight: 0, sourceTemplateId: null, sourceTemplateVersion: null,
          createProjectTemplate: byId("ppm-create-template")?.checked === true
        }
      };
      await window.projectStrategyApi.createStrategyLinked(body);
      await load();
      ppmModal.hide();
      ppmDirty = false;
      notify("Project created in PPM master with strategy linkage.");
    } catch (err) {
      window.enterpriseModalFormUtils?.showValidationSummary?.(ppmErr, window.enterpriseModalFormUtils?.backendErrors?.(err, "Create in PPM failed."));
      window.enterpriseModalFormUtils?.focusFirstInvalid?.(ppmModalEl);
    } finally {
      window.enterpriseModalFormUtils?.setSubmitting?.(ppmCreateBtn, false, "Create in PPM");
    }
  }

  function linkExistingProject() {
    const projectId = extractLeadingId(byId("link-project-id").value.trim());
    const parentInitiativeId = extractLeadingId(byId("link-parent-initiative").value.trim());
    const linkErrors = validateLinkForm();
    const linkMap = linkFieldErrorMap();
    linkRequiredIds.forEach((id) => window.enterpriseModalFormUtils?.clearFieldError?.(byId(id)));
    linkMap.forEach((msg, id) => window.enterpriseModalFormUtils?.setFieldError?.(byId(id), msg));
    if (linkErrors.length) {
      window.enterpriseModalFormUtils?.showValidationSummary?.(linkErr, linkErrors);
      window.enterpriseModalFormUtils?.focusFirstInvalid?.(linkModalEl);
      return;
    }
    const row = state.rows.find((x) => x.projectId === projectId);
    if (!row) {
      window.enterpriseModalFormUtils?.showValidationSummary?.(linkErr, ["Select an existing project."]);
      window.enterpriseModalFormUtils?.focusFirstInvalid?.(linkModalEl);
      return;
    }
    const derived = deriveFromInitiative(parentInitiativeId);
    row.parentInitiativeId = parentInitiativeId || row.parentInitiativeId;
    row.parentObjectiveId = derived.objectiveId || row.parentObjectiveId;
    row.parentGoalId = derived.goalId || row.parentGoalId;
    row.contributionNote = byId("link-project-note").value.trim();
    applyFilters();
    selectRow(row);
    linkModal.hide();
    linkDirty = false;
    window.enterpriseModalFormUtils?.showValidationSummary?.(linkErr, []);
    notify("Existing project linked to strategy context.");
  }

  function exportCsv() {
    const rows = state.filtered.length ? state.filtered : state.rows;
    const cols = window.enterpriseTablePageUtils?.visibleExportColumns?.(tableControls, fallbackColumns) || fallbackColumns.filter((c) => c.key !== "actions");
    window.enterpriseTablePageUtils?.exportVisibleCsv?.("projects_list.csv", rows, cols, (r, key) => r[key] ?? "");
  }

  function toProjectSheetRows(rows) {
    return (rows || []).map((r) => ({
      "Project ID": r.projectId,
      "Parent Initiative ID": r.parentInitiativeId,
      "Parent Objective ID": r.parentObjectiveId,
      "Parent Goal ID": r.parentGoalId,
      "Goal": r.goal,
      "Objective": r.objective,
      "Initiative": r.initiative,
      "Project": r.projectName,
      "Project Description": r.description,
      "Project Owner / PM": resolveUserName(r.ownerPm),
      "Project Owner / PM ID": resolveUserId(r.ownerPm),
      "Project Sponsor": r.sponsor,
      "Project Status": r.status,
      "Stage / Phase": r.phase,
      "Start Date": r.startDate,
      "End Date": r.endDate,
      "Milestone Flag / Key Deliverable": r.milestoneFlag,
      "Dependency IDs": r.dependencyIds,
      "Delivery Type": r.deliveryType,
      "Delivery Company": r.deliveryCompanyId || "",
      "Funding / Owning Company": r.fundingCompanyId || "",
      "Project Success Metric": r.successMetric,
      "Metric Baseline": r.metricBaseline,
      "Metric Target": r.metricTarget,
      "Entity Scope": r.entityScope,
      "Budget / CapEx / OpEx": r.budgetSummary,
      "Risk Rating": r.riskRating,
      "Readiness Status": r.readinessStatus,
      "Decision Ref": r.decisionReference,
      "Evidence Ref": r.evidenceReference,
      "Version": r.version
    }));
  }

  function exportXlsx() {
    const rows = state.filtered.length ? state.filtered : state.rows;
    const cols = window.enterpriseTablePageUtils?.visibleExportColumns?.(tableControls, fallbackColumns) || fallbackColumns.filter((c) => c.key !== "actions");
    const visibleRows = rows.map((r) => {
      const out = {};
      cols.forEach((c) => { out[c.label] = r[c.key] ?? ""; });
      return out;
    });
    window.enterpriseWorkbookIo?.exportWorkbook("projects_list.xlsx", { Projects_List: visibleRows });
  }

  function importProjectRows(rows) {
    let added = 0;
    let updated = 0;
    let invalid = 0;
    (rows || []).forEach((r) => {
      const id = String(r["Project ID"] || "").trim();
      const name = String(r["Project"] || "").trim();
      if (!id || !name) {
        invalid++;
        return;
      }
      const existing = state.rows.find((x) => x.projectId === id);
      const mapped = {
        projectId: id,
        parentInitiativeId: String(r["Parent Initiative ID"] || ""),
        parentObjectiveId: String(r["Parent Objective ID"] || ""),
        parentGoalId: String(r["Parent Goal ID"] || ""),
        goal: String(r["Goal"] || ""),
        objective: String(r["Objective"] || ""),
        initiative: String(r["Initiative"] || ""),
        projectName: name,
        description: String(r["Project Description"] || ""),
        ownerPm: resolveUserId(String(r["Project Owner / PM ID"] || r["Project Owner / PM"] || "")),
        sponsor: String(r["Project Sponsor"] || ""),
        status: String(r["Project Status"] || ""),
        phase: String(r["Stage / Phase"] || ""),
        startDate: String(r["Start Date"] || ""),
        endDate: String(r["End Date"] || ""),
        milestoneFlag: String(r["Milestone Flag / Key Deliverable"] || ""),
        dependencyIds: String(r["Dependency IDs"] || ""),
        deliveryType: String(r["Delivery Type"] || ""),
        deliveryCompanyId: String(r["Delivery Company"] || ""),
        fundingCompanyId: String(r["Funding / Owning Company"] || ""),
        successMetric: String(r["Project Success Metric"] || ""),
        metricBaseline: String(r["Metric Baseline"] || ""),
        metricTarget: String(r["Metric Target"] || ""),
        entityScope: String(r["Entity Scope"] || ""),
        budgetSummary: String(r["Budget / CapEx / OpEx"] || ""),
        riskRating: String(r["Risk Rating"] || ""),
        readinessStatus: String(r["Readiness Status"] || ""),
        decisionReference: String(r["Decision Ref"] || ""),
        evidenceReference: String(r["Evidence Ref"] || ""),
        version: Number(r["Version"] || 1)
      };
      if (existing) {
        Object.assign(existing, mapped);
        updated++;
      } else {
        state.rows.unshift(mapped);
        added++;
      }
    });
    hydrateOptions();
    applyFilters();
    return { added, updated, invalid };
  }

  async function load() {
    try {
      await workbook.ensureLookupsLoaded?.();
      await workbook.ensureUsersLoaded?.();
      await workbook.ensureCompaniesLoaded?.();
      const [projects, initiatives, objectives, goals, kpis, companies] = await Promise.all([
        window.projectStrategyApi.list(),
        window.initiativeStrategyApi.list("page=1&pageSize=5000"),
        window.strategyObjectivesApi.list(),
        window.strategyGoalsApi.list(),
        window.strategyKpisApi?.list?.() || Promise.resolve({ items: [] }),
        window.strategyCompaniesApi?.list?.() || Promise.resolve({ items: [] })
      ]);
      state.rows = (projects?.items || []).map((x) => ({
        projectId: x.projectId, parentInitiativeId: x.parentInitiativeId, parentObjectiveId: x.parentObjectiveId, parentGoalId: x.parentGoalId,
        goal: x.parentGoalId, objective: x.parentObjectiveId, initiative: x.parentInitiativeId, projectName: x.projectName, description: x.description || "",
        ownerPm: resolveUserId(x.ownerPm || ""), sponsor: x.sponsor || "", status: x.status || "", phase: x.phase || "", startDate: x.startDate || "", endDate: x.endDate || "",
        milestoneFlag: x.milestoneFlag || "", dependencyIds: x.dependencyIds || "", deliveryType: x.deliveryType || "", deliveryCompanyId: x.deliveryCompanyId || "", fundingCompanyId: x.fundingCompanyId || "", successMetric: x.successMetric || "",
        metricBaseline: x.metricBaseline || "", metricTarget: x.metricTarget || "", entityScope: x.entityScope || "", budgetSummary: x.budgetSummary || "",
        riskRating: x.riskRating || "", readinessStatus: x.readinessStatus || "", decisionReference: x.decisionReference || "", evidenceReference: x.evidenceReference || "", version: x.version || 1
      }));
      state.initiatives = initiatives?.items || [];
      state.objectives = objectives?.items || [];
      state.goals = goals?.items || [];
      state.kpis = kpis?.items || [];
      const loadedCompanies = (companies?.items || []).filter((x) => x?.companyId);
      if (loadedCompanies.length) workbook.companies = loadedCompanies;
    } catch {
      state.rows = [];
    }
    hydrateOptions();
    applyFilters();
  }

  const notify = (m, k = "success") => {
    window.enterpriseStrategyUi?.notify?.(m, k);
  };

  byId("project-create-ppm")?.addEventListener("click", async () => {
    await load();
    ppmErr.classList.add("d-none");
    byId("ppm-sec-identity") && (byId("ppm-sec-identity").open = true);
    byId("ppm-sec-strategy") && (byId("ppm-sec-strategy").open = true);
    byId("ppm-sec-delivery") && (byId("ppm-sec-delivery").open = true);
    byId("ppm-sec-success") && (byId("ppm-sec-success").open = false);
    byId("ppm-sec-budget") && (byId("ppm-sec-budget").open = false);
    byId("ppm-sec-company") && (byId("ppm-sec-company").open = false);
    if (!getVal("ppm-project-status")) byId("ppm-project-status").value = "Planned";
    if (!getVal("ppm-project-phase")) byId("ppm-project-phase").value = "Build";
    if (!getVal("ppm-project-delivery-type")) byId("ppm-project-delivery-type").value = "Implementation";
    if (!getVal("ppm-project-priority")) byId("ppm-project-priority").value = "Medium";
    if (!getVal("ppm-project-risk-rating")) byId("ppm-project-risk-rating").value = "Medium";
    if (!getVal("ppm-project-readiness")) byId("ppm-project-readiness").value = "Planned";
    if (!getVal("ppm-project-scope-mode")) byId("ppm-project-scope-mode").value = "Enterprise";
    const scheme = String(workbook.projectNumberingScheme || "").trim();
    if (byId("ppm-project-id-preview")) byId("ppm-project-id-preview").value = scheme ? `Will be generated (${scheme})` : "Will be generated on create";
    applyScopeModeRules();
    applyBudgetTypeRules();
    ppmModal.show();
  });
  byId("project-link-existing")?.addEventListener("click", () => openLinkModal(state.selected));
  byId("project-sync")?.addEventListener("click", async () => { await load(); notify("Synced from PPM."); });
  byId("project-export")?.addEventListener("click", exportCsv);
  byId("project-export-xlsx")?.addEventListener("click", exportXlsx);
  byId("project-export-workbook")?.addEventListener("click", async () => {
    try {
      if (!window.enterpriseWorkbookIo?.buildAllSheets || !window.enterpriseWorkbookIo?.exportWorkbook) {
        notify("Workbook export engine not loaded. Please hard refresh and retry.", "error");
        return;
      }
      const sheets = await window.enterpriseWorkbookIo.buildAllSheets();
      window.enterpriseWorkbookIo.exportWorkbook("enterprise_strategy_workbook.xlsx", sheets || {});
    } catch (err) {
      notify(window.enterpriseStrategyUi?.getErrorMessage(err, "Workbook export failed") || "Workbook export failed", "error");
    }
  });
  importFileInput?.addEventListener("change", async () => {
    const file = importFileInput.files?.[0];
    if (!file) return;
    try {
      if (!window.enterpriseWorkbookIo?.parseFile) {
        notify("Import engine not loaded. Please hard refresh and retry.", "error");
        return;
      }
      const parsed = await window.enterpriseWorkbookIo.parseFile(file);
      const res = importProjectRows(parsed?.rows || []);
      notify(`Projects import complete. Added ${res.added}, updated ${res.updated}, invalid ${res.invalid}.`);
    } catch (err) {
      notify(window.enterpriseStrategyUi?.getErrorMessage(err, "Import failed") || "Import failed", "error");
    } finally {
      importFileInput.value = "";
    }
  });
  importWorkbookInput?.addEventListener("change", async () => {
    const file = importWorkbookInput.files?.[0];
    if (!file) return;
    try {
      if (!window.enterpriseWorkbookIo?.parseFile) {
        notify("Workbook import engine not loaded. Please hard refresh and retry.", "error");
        return;
      }
      const parsed = await window.enterpriseWorkbookIo.parseFile(file);
      const res = importProjectRows(parsed?.sheets?.Projects_List || []);
      notify(`Workbook projects import complete. Added ${res.added}, updated ${res.updated}, invalid ${res.invalid}.`);
    } catch (err) {
      notify(window.enterpriseStrategyUi?.getErrorMessage(err, "Workbook import failed") || "Workbook import failed", "error");
    } finally {
      importWorkbookInput.value = "";
    }
  });
  importPageActionBtn?.addEventListener("click", () => importFileInput?.click());
  importWorkbookActionBtn?.addEventListener("click", () => importWorkbookInput?.click());
  byId("project-ppm-create")?.addEventListener("click", createProjectInPpm);
  byId("project-link-confirm")?.addEventListener("click", linkExistingProject);
  function onParentInitiativeChange() {
    const d = deriveFromInitiative(extractLeadingId(getVal("ppm-parent-initiative")));
    byId("ppm-project-parent-objective").value = d.objectiveId;
    byId("ppm-project-parent-goal").value = d.goalId;
  }
  byId("ppm-parent-initiative")?.addEventListener("change", onParentInitiativeChange);
  byId("ppm-project-scope-mode")?.addEventListener("change", applyScopeModeRules);
  byId("ppm-project-budget-type")?.addEventListener("change", applyBudgetTypeRules);
  if (window.jQuery) {
    window.jQuery("#ppm-project-scope-mode").on("change", applyScopeModeRules);
    window.jQuery("#ppm-project-budget-type").on("change", applyBudgetTypeRules);
    window.jQuery("#ppm-parent-initiative").on("change", onParentInitiativeChange);
  }
  byId("link-parent-initiative")?.addEventListener("change", () => {
    const d = deriveFromInitiative(extractLeadingId(byId("link-parent-initiative").value.trim()));
    byId("link-project-parent-objective").value = d.objectiveId;
    byId("link-project-parent-goal").value = d.goalId;
  });
  detailLinkBtn?.addEventListener("click", () => openLinkModal(state.selected));

  ppmModalEl?.querySelectorAll("input,select,textarea").forEach((el) => {
    el.addEventListener("input", () => {
      ppmDirty = true;
      window.enterpriseModalFormUtils?.showValidationSummary?.(ppmErr, []);
      if (ppmRequiredIds.includes(el.id)) {
        const map = ppmFieldErrorMap();
        window.enterpriseModalFormUtils?.setFieldError?.(el, map.get(el.id) || "");
      }
    });
    el.addEventListener("change", () => {
      ppmDirty = true;
      window.enterpriseModalFormUtils?.showValidationSummary?.(ppmErr, []);
      if (ppmRequiredIds.includes(el.id)) {
        const map = ppmFieldErrorMap();
        window.enterpriseModalFormUtils?.setFieldError?.(el, map.get(el.id) || "");
      }
    });
  });
  linkModalEl?.querySelectorAll("input,select,textarea").forEach((el) => {
    el.addEventListener("input", () => {
      linkDirty = true;
      window.enterpriseModalFormUtils?.showValidationSummary?.(linkErr, []);
      if (linkRequiredIds.includes(el.id)) {
        const map = linkFieldErrorMap();
        window.enterpriseModalFormUtils?.setFieldError?.(el, map.get(el.id) || "");
      }
    });
    el.addEventListener("change", () => {
      linkDirty = true;
      window.enterpriseModalFormUtils?.showValidationSummary?.(linkErr, []);
      if (linkRequiredIds.includes(el.id)) {
        const map = linkFieldErrorMap();
        window.enterpriseModalFormUtils?.setFieldError?.(el, map.get(el.id) || "");
      }
    });
  });
  window.enterpriseModalFormUtils?.bindDirtyCloseGuard?.(ppmModalEl, () => ppmDirty);
  window.enterpriseModalFormUtils?.bindDirtyCloseGuard?.(linkModalEl, () => linkDirty);
  window.enterpriseModalFormUtils?.blockEnterSubmit?.(ppmModalEl);
  window.enterpriseModalFormUtils?.blockEnterSubmit?.(linkModalEl);

  load().catch(() => {});
})(window, document);
