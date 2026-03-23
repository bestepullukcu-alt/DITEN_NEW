(function (window, document) {
  "use strict";

  const tableBody = document.querySelector("#goals-table tbody");
  const createBtn = document.getElementById("goal-create");
  const saveBtn = document.getElementById("goal-save");
  const addMetricBtn = document.getElementById("goal-add-metric");
  const metricHost = document.getElementById("goal-metrics-editor");
  const errorEl = document.getElementById("goal-form-error");
  const modalEl = document.getElementById("goalEditorModal");
  const modal = modalEl ? new bootstrap.Modal(modalEl) : null;
  const governanceModalEl = document.getElementById("goalGovernanceModal");
  const governanceModal = governanceModalEl ? new bootstrap.Modal(governanceModalEl) : null;
  const modalTitle = document.getElementById("goal-modal-title");
  const ownerList = document.getElementById("goal-owner-list");
  const headerRow = document.getElementById("goals-header-row");
  const filters = {
    search: document.getElementById("goal-search"),
    category: document.getElementById("goal-filter-category"),
    owner: document.getElementById("goal-filter-owner"),
    status: document.getElementById("goal-filter-status"),
    priority: document.getElementById("goal-filter-priority"),
    scopeMode: document.getElementById("goal-filter-scope-mode"),
    company: document.getElementById("goal-filter-company"),
    startYear: document.getElementById("goal-filter-start-year"),
    endYear: document.getElementById("goal-filter-end-year"),
    scope: document.getElementById("goal-filter-scope"),
    apply: document.getElementById("goal-apply-filters")
  };
  const importFileInput = document.getElementById("goal-import-file");
  const importWorkbookInput = document.getElementById("goal-import-workbook-file");
  const importPageActionBtn = document.getElementById("goal-data-import-page");
  const importWorkbookActionBtn = document.getElementById("goal-data-import-workbook");
  const exportCsvBtn = document.getElementById("goal-export-csv");
  const exportXlsxBtn = document.getElementById("goal-export-xlsx");
  const exportWorkbookBtn = document.getElementById("goal-export-workbook");
  let currentVersion = 0;
  let isEditMode = false;
  let isDirty = false;
  let hasSubmitAttempt = false;
  let allowModalClose = false;
  let cachedItems = [];
  let filteredItems = [];
  let filterSummaryHost = null;
  let pager = null;

  const fieldIds = [
    "goal-id", "goal-name", "goal-category", "goal-owner", "goal-status", "goal-priority", "goal-statement",
    "goal-planning-start-year", "goal-planning-end-year", "goal-entity-scope", "goal-change-log-ref",
    "goal-scope-mode", "goal-primary-company", "goal-applicable-companies", "goal-decision-reference", "goal-evidence-reference"
  ];

  const yearRegex = /^\d{4}$/;
  const workbook = window.enterpriseWorkbookOptions || {};
  const uniq = (values) => [...new Set((values || []).filter(Boolean).map((v) => String(v).trim()))];
  const notify = (m, k = "success") => window.enterpriseStrategyUi?.notify?.(m, k);
  const fallbackColumns = [
    { key: "id", label: "Goal ID" }, { key: "name", label: "Goal" }, { key: "category", label: "Category" },
    { key: "owner", label: "Owner" }, { key: "status", label: "Status" }, { key: "priority", label: "Priority" },
    { key: "scopeMode", label: "Scope Mode" }, { key: "primaryCompanyId", label: "Primary Company" }, { key: "applicableCompanyIds", label: "Applicable Companies" },
    { key: "startYear", label: "Start Year" }, { key: "endYear", label: "End Year" }, { key: "metricCount", label: "Metric Count" },
    { key: "version", label: "Version" }, { key: "actions", label: "Actions" }
  ];
  let tableControls = null;
  try {
    tableControls = window.enterpriseTableControls?.create({
      pageKey: "goals",
      storageKey: "goalsTableLayout",
      columnsButtonId: "goal-columns-btn",
      columns: [
        { key: "id", label: "Goal ID", defaultVisible: false },
        { key: "name", label: "Goal", defaultVisible: true },
        { key: "category", label: "Category", defaultVisible: true },
        { key: "owner", label: "Owner", defaultVisible: true },
        { key: "status", label: "Status", defaultVisible: true },
        { key: "priority", label: "Priority", defaultVisible: true },
        { key: "scopeMode", label: "Scope Mode", defaultVisible: false },
        { key: "primaryCompanyId", label: "Primary Company", defaultVisible: false },
        { key: "applicableCompanyIds", label: "Applicable Companies", defaultVisible: false },
        { key: "startYear", label: "Start Year", defaultVisible: true },
        { key: "endYear", label: "End Year", defaultVisible: true },
        { key: "metricCount", label: "Metric Count", defaultVisible: false },
        { key: "entityScope", label: "Entity Scope", defaultVisible: false },
        { key: "changeLogRef", label: "Change Log Ref", defaultVisible: false },
        { key: "version", label: "Version", defaultVisible: false },
        { key: "actions", label: "Actions", defaultVisible: true }
      ],
      onChange: () => renderFiltered()
    }) || null;
  } catch (err) {
    console.error("goals table controls init failed", err);
  }
  const toolbarEl = filters.apply?.parentElement || null;
  filterSummaryHost = window.enterpriseTablePageUtils?.ensureFilterSummaryHost?.(toolbarEl, "goals");
  pager = window.enterpriseTablePageUtils?.createPager?.({
    pageKey: "goalsTable",
    tableEl: document.getElementById("goals-table"),
    tableControls,
    defaultPageSize: 25,
    onChange: () => renderFiltered(false)
  });
  const parseYear = (v) => {
    const s = String(v || "").trim();
    return yearRegex.test(s) ? Number(s) : null;
  };
  const parseCompanyIds = (value) => String(value || "").split(",").map((x) => x.trim()).filter(Boolean);
  function companyLabelById(id) {
    const company = (workbook.companies || []).find((c) => String(c.companyId || "").toLowerCase() === String(id || "").toLowerCase());
    return company ? (workbook.companyLabel?.(company) || company.companyName || company.companyId) : String(id || "");
  }
  const toStartDateIso = (year) => (year ? `${year}-01-01` : null);
  const toEndDateIso = (year) => (year ? `${year}-12-31` : null);
  const fromDateToYear = (value) => {
    if (!value) return "";
    const year = String(value).slice(0, 4);
    return yearRegex.test(year) ? year : "";
  };

  function markDirty() {
    isDirty = true;
    applyValidation();
  }

  function syncGoalCompanyScopeUi() {
    const mode = String(getEl("goal-scope-mode")?.value || "Enterprise");
    const primary = getEl("goal-primary-company");
    const applicable = getEl("goal-applicable-companies");
    if (!primary || !applicable) return;
    primary.disabled = mode === "Enterprise";
    applicable.disabled = mode !== "MultiCompany";
    if (mode === "Enterprise") {
      primary.value = "";
      applicable.value = "";
    } else if (mode === "SingleCompany") {
      applicable.value = "";
    }
  }

  function getEl(id) {
    return document.getElementById(id);
  }

  function metricRow(metric) {
    const metricTypeOpts = (workbook.goalMetricType || ["%"]).map((v) => `<option value="${v}">${v}</option>`).join("");
    const uomOpts = (workbook.unitOfMeasure || ["Percentage"]).map((v) => `<option value="${v}">${v}</option>`).join("");
    const aggOpts = (workbook.goalAggregation || ["Managed", "Sum"]).map((v) => `<option value="${v}">${v}</option>`).join("");
    const row = document.createElement("div");
    row.className = "es-compact-table-row metric-row";
    row.innerHTML =
      '<div><input class="form-control form-control-sm metric-name" aria-label="Goal Metric" /></div>' +
      `<div><select class="form-select form-select-sm metric-type" aria-label="Goal Metric Type"><option value="">Select</option>${metricTypeOpts}</select></div>` +
      '<div><input type="number" class="form-control form-control-sm metric-baseline" aria-label="Baseline Value" /></div>' +
      '<div><input type="number" class="form-control form-control-sm metric-target" aria-label="Target Value" /></div>' +
      `<div><select class="form-select form-select-sm metric-unit" aria-label="Unit of Measure"><option value="">Select</option>${uomOpts}</select></div>` +
      `<div><select class="form-select form-select-sm metric-aggregation" aria-label="Aggregation Method"><option value="">Select</option>${aggOpts}</select></div>` +
      '<div><button type="button" class="btn btn-sm btn-outline-danger metric-remove">Remove</button></div>';
    row.querySelector(".metric-remove").addEventListener("click", () => {
      row.remove();
      markDirty();
    });
    row.querySelectorAll("input, select").forEach((input) => input.addEventListener("input", markDirty));
    row.querySelectorAll("input, select").forEach((input) => input.addEventListener("change", markDirty));
    if (metric) {
      row.querySelector(".metric-name").value = metric.metricName || "";
      row.querySelector(".metric-type").value = metric.metricType || "";
      row.querySelector(".metric-baseline").value = metric.baselineValue ?? "";
      row.querySelector(".metric-target").value = metric.targetValue ?? "";
      row.querySelector(".metric-unit").value = metric.unitOfMeasure || "";
      row.querySelector(".metric-aggregation").value = metric.aggregationMethod || "";
    }
    return row;
  }

  async function refreshGoalIdPreview() {
    const el = getEl("goal-id");
    if (!el || isEditMode) return;
    el.readOnly = true;
    el.placeholder = "Loading preview…";
    try {
      const p = await window.strategyEnterpriseMetaApi?.runtimeIdPreview?.();
      el.value = p?.goalId || "";
      el.placeholder = "";
    } catch {
      el.value = "";
      el.placeholder = "Assigned when you save";
    }
  }

  function openEditor(item) {
    isEditMode = Boolean(item?.id);
    modalTitle.textContent = isEditMode ? "Edit Goal" : "Create Goal";
    saveBtn.textContent = isEditMode ? "Save Changes" : "Create Goal";

    if (getEl("goal-id")) {
      if (isEditMode) {
        getEl("goal-id").value = item?.id || "";
        getEl("goal-id").readOnly = true;
        getEl("goal-id").placeholder = "";
      } else {
        getEl("goal-id").value = "";
        void refreshGoalIdPreview();
      }
    }
    if (getEl("goal-name")) getEl("goal-name").value = item?.name || "";
    if (getEl("goal-category")) getEl("goal-category").value = item?.category || "";
    if (getEl("goal-owner")) getEl("goal-owner").value = item?.owner || "";
    if (getEl("goal-status")) getEl("goal-status").value = item?.status || "Active";
    if (getEl("goal-priority")) getEl("goal-priority").value = item?.priority || "Medium";
    if (getEl("goal-statement")) getEl("goal-statement").value = item?.statement || "";
    if (getEl("goal-planning-start-year")) getEl("goal-planning-start-year").value = fromDateToYear(item?.planningHorizonStart);
    if (getEl("goal-planning-end-year")) getEl("goal-planning-end-year").value = fromDateToYear(item?.planningHorizonEnd);
    if (getEl("goal-entity-scope")) getEl("goal-entity-scope").value = item?.entityScope || "";
    if (getEl("goal-change-log-ref")) getEl("goal-change-log-ref").value = item?.changeLogRef || "";
    if (getEl("goal-scope-mode")) getEl("goal-scope-mode").value = item?.scopeMode || "Enterprise";
    if (getEl("goal-primary-company")) getEl("goal-primary-company").value = item?.primaryCompanyId || "";
    if (getEl("goal-applicable-companies")) getEl("goal-applicable-companies").value = (item?.applicableCompanyIds || []).join(", ");
    if (getEl("goal-decision-reference")) getEl("goal-decision-reference").value = item?.decisionReference || "";
    if (getEl("goal-evidence-reference")) getEl("goal-evidence-reference").value = item?.evidenceReference || "";
    if (getEl("goal-version")) getEl("goal-version").value = item?.version || 0;
    currentVersion = item?.version || 0;

    if (metricHost) {
      metricHost.innerHTML = "";
      (item?.metrics || []).forEach((m) => metricHost.appendChild(metricRow(m)));
      if (!metricHost.children.length) metricHost.appendChild(metricRow());
    }
    errorEl.classList.add("d-none");
    errorEl.textContent = "";
    isDirty = false;
    hasSubmitAttempt = false;
    syncGoalCompanyScopeUi();
    applyValidation();
    modal?.show();
  }

  function getMetrics() {
    if (!metricHost) return [];
    return Array.from(metricHost.querySelectorAll(".metric-row"))
      .map((row, idx) => ({
        id: `gm-${idx + 1}`,
        metricName: row.querySelector(".metric-name").value.trim(),
        metricType: row.querySelector(".metric-type").value.trim(),
        baselineValue: Number(row.querySelector(".metric-baseline").value || 0),
        targetValue: Number(row.querySelector(".metric-target").value || 0),
        unitOfMeasure: row.querySelector(".metric-unit").value.trim(),
        aggregationMethod: row.querySelector(".metric-aggregation").value.trim(),
        metricBindingStatus: "Bound"
      }))
      .filter((m) => m.metricName || m.metricType || m.unitOfMeasure || m.aggregationMethod || m.baselineValue || m.targetValue);
  }

  function collectPayload() {
    const startYear = parseYear(getEl("goal-planning-start-year")?.value);
    const endYear = parseYear(getEl("goal-planning-end-year")?.value);
    const metrics = getMetrics();
    return {
      id: isEditMode ? String(getEl("goal-id")?.value || "").trim() : "",
      name: String(getEl("goal-name")?.value || "").trim(),
      category: String(getEl("goal-category")?.value || "").trim(),
      owner: String(getEl("goal-owner")?.value || "").trim(),
      statement: String(getEl("goal-statement")?.value || "").trim(),
      status: String(getEl("goal-status")?.value || "Active"),
      priority: String(getEl("goal-priority")?.value || "Medium"),
      planningHorizonStart: toStartDateIso(startYear),
      planningHorizonEnd: toEndDateIso(endYear),
      entityScope: String(getEl("goal-entity-scope")?.value || "").trim(),
      scopeMode: String(getEl("goal-scope-mode")?.value || "Enterprise").trim(),
      primaryCompanyId: String(getEl("goal-primary-company")?.value || "").trim() || null,
      applicableCompanyIds: parseCompanyIds(getEl("goal-applicable-companies")?.value),
      changeLogRef: String(getEl("goal-change-log-ref")?.value || "").trim(),
      decisionReference: String(getEl("goal-decision-reference")?.value || "").trim() || null,
      evidenceReference: String(getEl("goal-evidence-reference")?.value || "").trim() || null,
      metrics,
      version: currentVersion || 1,
      _startYearRaw: String(getEl("goal-planning-start-year")?.value || "").trim(),
      _endYearRaw: String(getEl("goal-planning-end-year")?.value || "").trim()
    };
  }

  function validate(payload) {
    const errors = [];
    if (isEditMode && !payload.id) errors.push("Goal ID is required.");
    if (!payload.name) errors.push("Goal is required.");
    if (!yearRegex.test(payload._startYearRaw || "")) errors.push("Start Year must be a valid 4-digit year.");
    if (!yearRegex.test(payload._endYearRaw || "")) errors.push("End Year must be a valid 4-digit year.");
    const start = parseYear(payload._startYearRaw);
    const end = parseYear(payload._endYearRaw);
    if (start && end && end < start) errors.push("End Year must be greater than or equal to Start Year.");
    if (payload.scopeMode === "SingleCompany" && !payload.primaryCompanyId) errors.push("Primary Company is required for SingleCompany scope.");
    if (payload.scopeMode === "MultiCompany" && !(payload.applicableCompanyIds || []).length) errors.push("At least one Applicable Company is required for MultiCompany scope.");
    if (payload.status === "Active") {
      if (!payload.category) errors.push("Goal Category is required before Active.");
      if (!payload.owner) errors.push("Goal Owner is required before Active.");
      if ((payload.metrics || []).length < 1) errors.push("At least one metric row is required before Active.");
    }
    return errors;
  }

  function showErrors(errors) {
    if (!errors.length) {
      errorEl.classList.add("d-none");
      errorEl.textContent = "";
      return;
    }
    errorEl.classList.remove("d-none");
    errorEl.innerHTML = `<strong>Please fix the following:</strong><ul class="mb-0">${errors.map((e) => `<li>${e}</li>`).join("")}</ul>`;
  }

  function fieldErrorMap(payload) {
    const out = new Map();
    if (isEditMode && !payload.id) out.set("goal-id", "Goal ID is required.");
    if (!payload.name) out.set("goal-name", "Goal is required.");
    if (!payload.category) out.set("goal-category", "Category is required.");
    if (!payload.owner) out.set("goal-owner", "Owner is required.");
    if (!String(payload.statement || "").trim()) out.set("goal-statement", "Goal Statement is required.");
    if (!yearRegex.test(payload._startYearRaw || "")) out.set("goal-planning-start-year", "Start Year must be a valid 4-digit year.");
    if (!yearRegex.test(payload._endYearRaw || "")) out.set("goal-planning-end-year", "End Year must be a valid 4-digit year.");
    const start = parseYear(payload._startYearRaw);
    const end = parseYear(payload._endYearRaw);
    if (start && end && end < start) out.set("goal-planning-end-year", "End Year must be >= Start Year.");
    if (payload.scopeMode === "SingleCompany" && !payload.primaryCompanyId) out.set("goal-primary-company", "Primary Company is required.");
    if (payload.scopeMode === "MultiCompany" && !(payload.applicableCompanyIds || []).length) out.set("goal-applicable-companies", "Applicable Companies are required.");
    return out;
  }

  function applyFieldErrors(payload) {
    const map = fieldErrorMap(payload);
    fieldIds.forEach((id) => window.enterpriseModalFormUtils?.clearFieldError?.(getEl(id)));
    map.forEach((message, id) => window.enterpriseModalFormUtils?.setFieldError?.(getEl(id), message));
  }

  function applyValidation() {
    const payload = collectPayload();
    if (!hasSubmitAttempt) {
      fieldIds.forEach((id) => window.enterpriseModalFormUtils?.clearFieldError?.(getEl(id)));
      if (!isDirty) showErrors([]);
      saveBtn.disabled = false;
      return;
    }
    applyFieldErrors(payload);
    const errors = validate(payload);
    showErrors(errors.length ? errors : ["Please complete the required fields highlighted below."]);
    saveBtn.disabled = false;
  }

  function getCell(item, key) {
    const startYear = fromDateToYear(item.planningHorizonStart);
    const endYear = fromDateToYear(item.planningHorizonEnd);
    if (key === "id") return item.id || "";
    if (key === "name") return item.name || "";
    if (key === "category") return item.category || "-";
    if (key === "owner") return item.owner || "-";
    if (key === "status") return `<span class="badge bg-label-info">${item.status || "-"}</span>`;
    if (key === "priority") return item.priority || "-";
    if (key === "scopeMode") return item.scopeMode || "Enterprise";
    if (key === "primaryCompanyId") return companyLabelById(item.primaryCompanyId) || "-";
    if (key === "applicableCompanyIds") return (item.applicableCompanyIds || []).map(companyLabelById).join(", ") || "-";
    if (key === "startYear") return startYear || "-";
    if (key === "endYear") return endYear || "-";
    if (key === "metricCount") return String((item.metrics || []).length);
    if (key === "entityScope") return item.entityScope || "-";
    if (key === "changeLogRef") return item.changeLogRef || "-";
    if (key === "version") return String(item.version ?? 0);
    if (key === "actions") return window.enterpriseRowActionsMenu?.render?.(item.id, [
      { action: "view", label: "View", href: `/management-governance/enterprise-strategy-business-performance/goals/${encodeURIComponent(item.id)}` },
      { action: "edit", label: "Edit" },
      { action: "duplicate", label: "Duplicate" },
      { action: "archive", label: "Archive / Delete" },
      { divider: true },
      { action: "governance", label: "Open governance" },
      { action: "exportRow", label: "Export row" }
    ]) || "";
    return "";
  }

  function getSortValue(item, key) {
    if (key === "startYear") return Number(fromDateToYear(item.planningHorizonStart) || 0);
    if (key === "endYear") return Number(fromDateToYear(item.planningHorizonEnd) || 0);
    if (key === "metricCount") return (item.metrics || []).length;
    if (key === "applicableCompanyIds") return (item.applicableCompanyIds || []).join(", ");
    return item[key] ?? "";
  }

  function getExportValue(item, key) {
    if (key === "startYear") return fromDateToYear(item.planningHorizonStart) || "";
    if (key === "endYear") return fromDateToYear(item.planningHorizonEnd) || "";
    if (key === "metricCount") return (item.metrics || []).length;
    if (key === "status") return item.status || "";
    return item[key] ?? "";
  }

  function render(items) {
    tableBody.innerHTML = "";
    const cols = tableControls?.getVisibleColumns?.() || fallbackColumns;
    const hdr = headerRow || document.querySelector("#goals-table thead tr");
    if (hdr) {
      hdr.innerHTML = cols.map((c) => {
      if (c.key === "actions") return `<th data-col-key="${c.key}" class="text-end es-row-actions-col">${c.label}</th>`;
      return `<th data-col-key="${c.key}"><span class="es-col-drag-handle me-1" title="Drag to reorder">⋮⋮</span><button type="button" class="btn btn-link btn-sm p-0 text-decoration-none goal-sort" data-key="${c.key}">${c.label}${tableControls?.sortIndicator?.(c.key) || ""}</button></th>`;
    }).join("");
    }

    items.forEach((item) => {
      const tr = document.createElement("tr");
      tr.innerHTML = cols.map((c) => `<td class="${c.key === "actions" ? "text-end es-row-actions-col" : ""}">${getCell(item, c.key)}</td>`).join("");
      tr.querySelectorAll(".es-row-action-item").forEach((el) => {
        el.addEventListener("click", async (event) => {
          const action = String(el.dataset.action || "");
          if (!action || action === "view") return;
          event.preventDefault();
          if (action === "edit") return openEditor(item);
          if (action === "duplicate") {
            const clone = structuredClone(item);
            clone.id = "";
            clone.name = `${item.name || ""} (Copy)`.trim();
            return openEditor(clone);
          }
          if (action === "archive") {
            try {
              await window.strategyGoalsApi.archive(item.id, item.version || 0);
              await load();
            } catch (err) {
              errorEl.textContent = window.enterpriseStrategyUi.getErrorMessage(err, "Archive failed");
            }
            return;
          }
          if (action === "governance") {
            document.getElementById("goal-gov-id").value = item.id || "";
            document.getElementById("goal-gov-decision").value = item.decisionReference || "";
            document.getElementById("goal-gov-evidence").value = item.evidenceReference || "";
            document.getElementById("goal-gov-version").value = String(item.version ?? 0);
            governanceModal?.show();
            return;
          }
          if (action === "exportRow") {
            window.enterpriseWorkbookIo?.exportCsv?.("goal_row.csv", toGoalSheetRows([item]));
          }
        });
      });
      tableBody.appendChild(tr);
    });
    if (!items.length) {
      const tr = document.createElement("tr");
      tr.innerHTML = `<td colspan="${cols.length}" class="text-center text-muted py-3">No goals found for the current filters.</td>`;
      tableBody.appendChild(tr);
    }
    (hdr || document).querySelectorAll(".goal-sort").forEach((btn) => btn.addEventListener("click", () => tableControls?.cycleSort?.(btn.dataset.key)));
    window.enterpriseTablePageUtils?.bindHeaderColumnDrag?.(hdr, {
      onReorder: (fromKey, toKey) => tableControls?.moveColumnTo?.(fromKey, toKey)
    });
  }

  async function load() {
    const data = await window.strategyGoalsApi.list();
    const items = data?.items || [];
    const statusOptions = uniq(items.map((x) => x.status)).length
      ? uniq(items.map((x) => x.status))
      : ["Draft", "Active", "On Hold", "Archived"];
    const categoryOptions = workbook.goalObjectiveTypes || uniq(items.map((x) => x.category));
    const ownerOptions = workbook.owners || uniq(items.map((x) => x.owner));
    const priorityOptions = workbook.priorities || uniq(items.map((x) => x.priority));
    cachedItems = items;
    workbook.fillDatalist?.(ownerList, ownerOptions);
    workbook.fillSelect?.(filters.category, categoryOptions, { placeholder: "Category" });
    workbook.fillSelect?.(filters.owner, ownerOptions, { placeholder: "Owner" });
    workbook.fillSelect?.(filters.status, statusOptions, { placeholder: "Status" });
    workbook.fillSelect?.(filters.priority, priorityOptions, { placeholder: "Priority" });
    workbook.fillSelect?.(filters.scopeMode, ["Enterprise", "SingleCompany", "MultiCompany"], { placeholder: "Scope Mode" });
    workbook.fillDatalist?.(document.getElementById("goal-company-list"), (workbook.companies || []).map((c) => c.companyId));
    workbook.fillDatalist?.(document.getElementById("goal-filter-company-list"), (workbook.companies || []).map((c) => c.companyId));
    const categoryEl = document.getElementById("goal-category");
    const priorityEl = document.getElementById("goal-priority");
    const scopeEl = document.getElementById("goal-entity-scope");
    workbook.fillSelect?.(categoryEl, categoryOptions, { placeholder: "Select category" });
    workbook.fillDatalist?.(document.getElementById("goal-owner-list"), ownerOptions);
    workbook.fillSelect?.(document.getElementById("goal-status"), statusOptions, { placeholder: "Select status", defaultValue: "Active" });
    workbook.fillSelect?.(priorityEl, priorityOptions, { placeholder: "Select priority", defaultValue: "Medium" });
    workbook.fillSelect?.(document.getElementById("goal-scope-mode"), ["Enterprise", "SingleCompany", "MultiCompany"], { placeholder: "Select scope mode", defaultValue: "Enterprise" });
    if (scopeEl && scopeEl.tagName === "INPUT") scopeEl.setAttribute("list", "goal-entity-scope-list");
    const scopeList = document.getElementById("goal-entity-scope-list") || (() => {
      const dl = document.createElement("datalist");
      dl.id = "goal-entity-scope-list";
      scopeEl?.insertAdjacentElement("afterend", dl);
      return dl;
    })();
    workbook.fillDatalist?.(scopeList, workbook.entityScopes || []);
    if (filters.scope) {
      filters.scope.setAttribute("list", "goal-filter-scope-list");
      const filterScopeList = document.getElementById("goal-filter-scope-list") || (() => {
        const dl = document.createElement("datalist");
        dl.id = "goal-filter-scope-list";
        filters.scope.insertAdjacentElement("afterend", dl);
        return dl;
      })();
      workbook.fillDatalist?.(filterScopeList, workbook.entityScopes || []);
    }
    const saved = tableControls?.getFilters?.() || {};
    Object.entries(saved).forEach(([k, v]) => { if (filters[k]) filters[k].value = v; });
    renderFiltered();
    const active = items.filter((x) => x.status === "Active").length;
    document.getElementById("goal-summary-cards").innerHTML =
      `<div class="col"><div class="border rounded p-2"><div class="small text-muted">Active Goals</div><div class="h5 mb-0">${active}</div></div></div>` +
      `<div class="col"><div class="border rounded p-2"><div class="small text-muted">Total Goals</div><div class="h5 mb-0">${items.length}</div></div></div>`;
  }

  function renderFiltered(resetPage = true) {
    const q = String(filters.search.value || "").trim().toLowerCase();
    filteredItems = cachedItems.filter((x) => {
      const blob = [x.id, x.name, x.category, x.owner, x.status, x.priority, x.scopeMode, x.primaryCompanyId, (x.applicableCompanyIds || []).join(","), x.entityScope].join(" ").toLowerCase();
      if (q && !blob.includes(q)) return false;
      if (filters.category.value && x.category !== filters.category.value) return false;
      if (filters.owner.value && x.owner !== filters.owner.value) return false;
      if (filters.status.value && x.status !== filters.status.value) return false;
      if (filters.priority.value && x.priority !== filters.priority.value) return false;
      if (filters.scopeMode.value && x.scopeMode !== filters.scopeMode.value) return false;
      if (filters.company.value) {
        const companyNeedle = String(filters.company.value).toLowerCase();
        const companies = [x.primaryCompanyId].concat(x.applicableCompanyIds || []).filter(Boolean).map((v) => String(v).toLowerCase());
        if (!companies.some((v) => v.includes(companyNeedle))) return false;
      }
      if (filters.startYear.value && fromDateToYear(x.planningHorizonStart) !== filters.startYear.value) return false;
      if (filters.endYear.value && fromDateToYear(x.planningHorizonEnd) !== filters.endYear.value) return false;
      if (filters.scope.value && !String(x.entityScope || "").toLowerCase().includes(String(filters.scope.value).toLowerCase())) return false;
      return true;
    });
    tableControls?.setFilters?.({
      search: filters.search.value,
      category: filters.category.value,
      owner: filters.owner.value,
      status: filters.status.value,
      priority: filters.priority.value,
      scopeMode: filters.scopeMode.value,
      company: filters.company.value,
      startYear: filters.startYear.value,
      endYear: filters.endYear.value,
      scope: filters.scope.value
    });
    window.enterpriseTablePageUtils?.renderFilterSummary?.(filterSummaryHost, tableControls?.getFilters?.() || {});
    const sorted = tableControls?.sortRows?.(filteredItems, getSortValue) || filteredItems;
    if (resetPage) pager?.resetToFirstPage?.();
    const paged = pager?.paginate?.(sorted) || sorted;
    render(paged);
  }

  function toGoalSheetRows(items) {
    return (items || []).map((item) => {
      const startYear = fromDateToYear(item.planningHorizonStart);
      const endYear = fromDateToYear(item.planningHorizonEnd);
      const metric = (item.metrics || [])[0] || {};
      return {
        "Goal ID": item.id || "",
        "Goal": item.name || "",
        "Goal Metric": metric.metricName || "",
        "Goal Metric Type": metric.metricType || "",
        "Goal Owner": item.owner || "",
        "Goal Status": item.status || "",
        "Goal Category": item.category || "",
        "Scope Mode": item.scopeMode || "Enterprise",
        "Primary Company": item.primaryCompanyId || "",
        "Applicable Companies": (item.applicableCompanyIds || []).join(", "),
        "Priority": item.priority || "",
        "Start Year": startYear || "",
        "End Year": endYear || "",
        "Baseline Value": metric.baselineValue ?? "",
        "Target Value": metric.targetValue ?? "",
        "Unit of Measure": metric.unitOfMeasure || "",
        "Aggregation Method": metric.aggregationMethod || "",
        "Entity Scope": item.entityScope || "",
        "Decision Ref": item.decisionReference || "",
        "Evidence Ref": item.evidenceReference || "",
        "Version": item.version ?? 0
      };
    });
  }

  async function buildWorkbookSheets() {
    const [goals, objectives, initiatives, projects, connections] = await Promise.all([
      window.strategyGoalsApi.list(),
      window.strategyObjectivesApi.list(),
      window.initiativeStrategyApi.list(),
      window.projectStrategyApi.list(),
      window.strategyConnectionsApi.list()
    ]);
    const goalRows = toGoalSheetRows(goals?.items || []);
    const objectiveRows = (objectives?.items || []).map((x) => ({
      "Objective ID": x.id || "",
      "Objective": x.name || "",
      "Parent Goal ID": x.parentGoalId || "",
      "Owner": x.owner || "",
      "Status": x.status || "",
      "Type": x.type || "",
      "Priority": x.priority || "",
      "Contribution Type": x.contributionType || "",
      "Contribution Weight": x.contributionWeight ?? "",
      "Start Year": fromDateToYear(x.timeHorizonStart),
      "End Year": fromDateToYear(x.timeHorizonEnd),
      "Decision Ref": x.decisionReference || "",
      "Evidence Ref": x.evidenceReference || "",
      "Version": x.version ?? 0
    }));
    const initiativeRows = (initiatives?.items || []).map((x) => ({
      "Initiative ID": x.initiativeId || "",
      "Parent Objective ID": x.parentObjectiveId || "",
      "Parent Goal ID": x.parentGoalId || "",
      "Initiative": x.initiativeName || "",
      "Owner": x.owner || "",
      "Status": x.status || "",
      "Type": x.type || "",
      "Start Date": x.startDate || "",
      "End Date": x.endDate || "",
      "Planning Wave / Phase": x.waveOrPhase || "",
      "Primary KPI / Success Measure": x.primaryKpi || "",
      "Version": x.version ?? 0
    }));
    const projectRows = (projects?.items || []).map((x) => ({
      "Project ID": x.projectId || "",
      "Parent Initiative ID": x.parentInitiativeId || "",
      "Parent Objective ID": x.parentObjectiveId || "",
      "Parent Goal ID": x.parentGoalId || "",
      "Project": x.projectName || "",
      "Project Owner / PM": x.ownerPm || "",
      "Project Status": x.status || "",
      "Stage / Phase": x.phase || "",
      "Start Date": x.startDate || "",
      "End Date": x.endDate || "",
      "Project Success Metric": x.successMetric || "",
      "Risk Rating": x.riskRating || "",
      "Version": x.version ?? 0
    }));
    const connectionRows = (connections?.items || []).map((x) => {
      const meta = JSON.parse(x.metricBindingsJson || "{}");
      const out = {
        "Goal ID": meta.goalId || "",
        "Goal": meta.goal || "",
        "Goal Metric": meta.goalMetric || "",
        "Objective": meta.objective || "",
        "Objective Metric": meta.objectiveMetric || "",
        "Initiative ID": meta.initiativeId || "",
        "Initiative": meta.initiative || "",
        "Initiative Metric": meta.initiativeMetric || "",
        "Project ID": meta.projectId || "",
        "Project": meta.project || "",
        "Project Metric": meta.projectMetric || "",
        "Metric Owner": meta.metricOwner || "",
        "Aggregation Method": meta.aggregationMethod || "",
        "Baseline Year": meta.baselineYear || "",
        "Baseline Value": meta.baselineValue ?? "",
        "Target Year": meta.targetYear || "",
        "Target Value": meta.targetValue ?? "",
        "Entry Notes": ""
      };
      for (let y = 2027; y <= 2046; y++) out[String(y)] = meta[String(y)] ?? "";
      return out;
    });
    return {
      Goals_List: goalRows,
      Objectives_List: objectiveRows,
      Initiatives_List: initiativeRows,
      Projects_List: projectRows,
      Connection_Map: connectionRows
    };
  }

  async function importGoalRows(rows) {
    const existing = await window.strategyGoalsApi.list();
    const byId = new Map((existing?.items || []).map((x) => [x.id, x]));
    let created = 0;
    let updated = 0;
    let invalid = 0;
    for (const r of rows) {
      const id = String(r["Goal ID"] || "").trim();
      const name = String(r["Goal"] || "").trim();
      if (!name) {
        invalid++;
        continue;
      }
      const payload = {
        id,
        name,
        category: String(r["Goal Category"] || ""),
        owner: String(r["Goal Owner"] || ""),
        statement: String(r["Goal Statement"] || name),
        status: String(r["Goal Status"] || "Active"),
        scopeMode: String(r["Scope Mode"] || "Enterprise"),
        primaryCompanyId: String(r["Primary Company"] || "").trim() || null,
        applicableCompanyIds: parseCompanyIds(r["Applicable Companies"] || ""),
        priority: String(r["Priority"] || "Medium"),
        planningHorizonStart: yearRegex.test(String(r["Start Year"] || "")) ? `${r["Start Year"]}-01-01` : null,
        planningHorizonEnd: yearRegex.test(String(r["End Year"] || "")) ? `${r["End Year"]}-12-31` : null,
        entityScope: String(r["Entity Scope"] || ""),
        changeLogRef: "",
        decisionReference: String(r["Decision Ref"] || "") || null,
        evidenceReference: String(r["Evidence Ref"] || "") || null,
        metrics: [{
          id: "gm-1",
          metricName: String(r["Goal Metric"] || ""),
          metricType: String(r["Goal Metric Type"] || ""),
          baselineValue: Number(r["Baseline Value"] || 0),
          targetValue: Number(r["Target Value"] || 0),
          unitOfMeasure: String(r["Unit of Measure"] || ""),
          aggregationMethod: String(r["Aggregation Method"] || ""),
          metricBindingStatus: "Bound"
        }],
        version: Number(r["Version"] || 0)
      };
      const current = id ? byId.get(id) : null;
      try {
        if (current) {
          if (!id) {
            invalid++;
            continue;
          }
          await window.strategyGoalsApi.update(id, payload, current.version || 0);
          updated++;
        } else {
          await window.strategyGoalsApi.create(payload);
          created++;
        }
      } catch {
        invalid++;
      }
    }
    return { created, updated, invalid };
  }

  function exportGoalsCsvFallback(rows) {
    const headers = Object.keys(rows[0] || { "Goal ID": "", Goal: "" });
    const lines = [headers.join(",")].concat(rows.map((r) => headers.map((h) => `"${String(r[h] ?? "").replace(/"/g, '""')}"`).join(",")));
    const blob = new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "goals_list.csv";
    a.click();
    URL.revokeObjectURL(url);
  }

  async function parseCsvFallback(file) {
    const text = await file.text();
    const lines = text.split(/\r?\n/).filter(Boolean);
    if (!lines.length) return [];
    const headers = lines[0].split(",").map((h) => h.trim().replace(/^"|"$/g, ""));
    return lines.slice(1).map((line) => {
      const vals = line.split(",");
      const row = {};
      headers.forEach((h, i) => { row[h] = String(vals[i] || "").trim().replace(/^"|"$/g, ""); });
      return row;
    });
  }

  createBtn?.addEventListener("click", () => openEditor(null));
  addMetricBtn?.addEventListener("click", () => {
    if (!metricHost) return;
    metricHost.appendChild(metricRow());
    markDirty();
  });

  fieldIds.forEach((id) => {
    const el = document.getElementById(id);
    el?.addEventListener("input", markDirty);
    el?.addEventListener("change", markDirty);
    el?.addEventListener("blur", () => {
      const map = fieldErrorMap(collectPayload());
      window.enterpriseModalFormUtils?.setFieldError?.(el, map.get(id) || "");
    });
  });
  getEl("goal-scope-mode")?.addEventListener("change", () => {
    syncGoalCompanyScopeUi();
    markDirty();
  });

  modalEl?.addEventListener("hide.bs.modal", (event) => {
    if (!isDirty || allowModalClose) return;
    event.preventDefault();
    window.enterpriseStrategyUi?.confirm?.({
      title: "Discard changes?",
      message: "You have unsaved changes. Discard them?",
      confirmLabel: "Discard",
      confirmKind: "danger"
    }).then((confirmed) => {
      if (!confirmed) return;
      isDirty = false;
      hasSubmitAttempt = false;
      allowModalClose = true;
      modal?.hide();
      allowModalClose = false;
    });
  });

  saveBtn?.addEventListener("click", async () => {
    const payload = collectPayload();
    const errors = validate(payload);
    hasSubmitAttempt = true;
    applyFieldErrors(payload);
    if (errors.length) {
      showErrors(errors);
      window.enterpriseModalFormUtils?.focusFirstInvalid?.(modalEl);
      return;
    }
    delete payload._startYearRaw;
    delete payload._endYearRaw;
    try {
      window.enterpriseModalFormUtils?.setSubmitting?.(saveBtn, true, isEditMode ? "Save Changes" : "Create Goal", "Saving...");
      if (isEditMode) {
        await window.strategyGoalsApi.update(payload.id, payload, currentVersion || 0);
      } else {
        await window.strategyGoalsApi.create(payload);
      }
      isDirty = false;
      hasSubmitAttempt = false;
      modal?.hide();
      await load();
    } catch (err) {
      showErrors(window.enterpriseModalFormUtils?.backendErrors?.(err, "Save failed") || [window.enterpriseStrategyUi.getErrorMessage(err, "Save failed")]);
      window.enterpriseModalFormUtils?.applyBackendFieldErrors?.(err, {
        id: getEl("goal-id"),
        name: getEl("goal-name"),
        category: getEl("goal-category"),
        owner: getEl("goal-owner"),
        statement: getEl("goal-statement"),
        planninghorizonstart: getEl("goal-planning-start-year"),
        planninghorizonend: getEl("goal-planning-end-year")
      });
      window.enterpriseModalFormUtils?.focusFirstInvalid?.(modalEl);
    } finally {
      window.enterpriseModalFormUtils?.setSubmitting?.(saveBtn, false, isEditMode ? "Save Changes" : "Create Goal");
      applyValidation();
    }
  });
  window.enterpriseModalFormUtils?.blockEnterSubmit?.(modalEl);

  exportCsvBtn?.addEventListener("click", async () => {
    const sorted = tableControls?.sortRows?.(filteredItems.length ? filteredItems : cachedItems, getSortValue) || (filteredItems.length ? filteredItems : cachedItems);
    const cols = window.enterpriseTablePageUtils?.visibleExportColumns?.(tableControls, fallbackColumns) || fallbackColumns.filter((c) => c.key !== "actions");
    if (window.enterpriseTablePageUtils?.exportVisibleCsv) {
      window.enterpriseTablePageUtils.exportVisibleCsv("goals_list.csv", sorted, cols, getExportValue);
    } else {
      const rows = toGoalSheetRows(sorted);
      exportGoalsCsvFallback(rows);
      notify("CSV exported with fallback mode.", "warning");
    }
  });

  exportXlsxBtn?.addEventListener("click", async () => {
    const sorted = tableControls?.sortRows?.(filteredItems.length ? filteredItems : cachedItems, getSortValue) || (filteredItems.length ? filteredItems : cachedItems);
    const cols = window.enterpriseTablePageUtils?.visibleExportColumns?.(tableControls, fallbackColumns) || fallbackColumns.filter((c) => c.key !== "actions");
    const rows = sorted.map((item) => {
      const out = {};
      cols.forEach((c) => { out[c.label] = getExportValue(item, c.key); });
      return out;
    });
    if (!window.enterpriseWorkbookIo?.exportWorkbook) return notify("Excel export engine not loaded. Please hard refresh and retry.", "error");
    window.enterpriseWorkbookIo.exportWorkbook("goals_list.xlsx", { Goals_List: rows });
  });

  exportWorkbookBtn?.addEventListener("click", async () => {
    try {
      const sheets = await buildWorkbookSheets();
      if (!window.enterpriseWorkbookIo?.exportWorkbook) return notify("Workbook export engine not loaded. Please hard refresh and retry.", "error");
      window.enterpriseWorkbookIo.exportWorkbook("enterprise_strategy_workbook.xlsx", sheets);
    } catch (err) {
      notify(window.enterpriseStrategyUi.getErrorMessage(err, "Workbook export failed"), "error");
    }
  });

  importFileInput?.addEventListener("change", async () => {
    const file = importFileInput.files?.[0];
    if (!file) return;
    try {
      let rows = [];
      if (window.enterpriseWorkbookIo?.parseFile) {
        const parsed = await window.enterpriseWorkbookIo.parseFile(file);
        rows = parsed?.rows || [];
      } else if (file.name.toLowerCase().endsWith(".csv")) {
        rows = await parseCsvFallback(file);
        notify("CSV imported with fallback mode.", "warning");
      } else {
        notify("Import engine not loaded for Excel files. Please hard refresh and retry.", "error");
        return;
      }
      const result = await importGoalRows(rows);
      notify(`Goals import complete. Created ${result.created}, updated ${result.updated}, invalid ${result.invalid}.`);
      await load();
    } catch (err) {
      notify(window.enterpriseStrategyUi.getErrorMessage(err, "Import failed"), "error");
    } finally {
      importFileInput.value = "";
    }
  });

  importWorkbookInput?.addEventListener("change", async () => {
    const file = importWorkbookInput.files?.[0];
    if (!file) return;
    try {
      if (!window.enterpriseWorkbookIo?.parseFile) return notify("Workbook import engine not loaded. Please hard refresh and retry.", "error");
      const parsed = await window.enterpriseWorkbookIo.parseFile(file);
      const rows = parsed?.sheets?.Goals_List || [];
      const result = await importGoalRows(rows);
      notify(`Workbook goals import complete. Created ${result.created}, updated ${result.updated}, invalid ${result.invalid}.`);
      await load();
    } catch (err) {
      notify(window.enterpriseStrategyUi.getErrorMessage(err, "Workbook import failed"), "error");
    } finally {
      importWorkbookInput.value = "";
    }
  });
  importPageActionBtn?.addEventListener("click", () => importFileInput?.click());
  importWorkbookActionBtn?.addEventListener("click", () => importWorkbookInput?.click());
  window.enterpriseTablePageUtils?.ensureResetButton?.("goals", filters.apply, () => {
    Object.keys(filters).forEach((key) => {
      const el = filters[key];
      if (!el || key === "apply") return;
      el.value = "";
    });
    renderFiltered(true);
  });
  filters.apply?.addEventListener("click", () => renderFiltered(true));

  load().catch(() => { });
})(window, document);
