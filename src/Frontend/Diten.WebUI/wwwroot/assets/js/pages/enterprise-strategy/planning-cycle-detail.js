(function (window, document) {
  "use strict";

  const cycleId = String(window.planningCycleDetailId || "").trim();
  const api = window.strategyPlanningApi;
  const ui = window.enterpriseStrategyUi || {};
  const workbook = window.enterpriseWorkbookOptions || {};
  const tableBody = document.querySelector("#planning-cycle-periods-table tbody");
  const editModal = new bootstrap.Modal(document.getElementById("planningCycleDetailEditorModal"));
  const addPeriodModal = new bootstrap.Modal(document.getElementById("planningCycleAddPeriodModal"));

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
  function notify(message, kind) { ui.notify?.(message, kind || "success"); }
  function showError(err, fallback) { notify(ui.getErrorMessage?.(err, fallback) || fallback, "danger"); }
  function byId(id) { return document.getElementById(id); }
  function isStatus(row, value) { return text(row?.status).toLowerCase() === value.toLowerCase(); }
  function ownerLabel(ownerId) {
    const id = text(ownerId).toLowerCase();
    if (!id) return "-";
    const hit = ownerRefs.find((x) => text(x.ownerId || x.value).toLowerCase() === id);
    return text(hit?.displayName || hit?.label || ownerId);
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

  function renderCycle() {
    const badge = document.getElementById("planning-cycle-status-badge");
    const box = document.getElementById("planning-cycle-detail-metadata");
    if (!cycle) {
      badge.textContent = "-";
      box.textContent = "Planning cycle not found.";
      return;
    }
    badge.textContent = cycle.status || "-";
    badge.className = `badge ${String(cycle.status || "").toLowerCase() === "active" ? "bg-success" : String(cycle.status || "").toLowerCase() === "archived" ? "bg-secondary" : "bg-warning text-dark"}`;
    box.innerHTML = `
      <div><strong>Code:</strong> ${cycle.code || "-"}</div>
      <div><strong>Name:</strong> ${cycle.name || "-"}</div>
      <div><strong>Planning Cycle Type:</strong> ${cycle.planningCycleType || "-"}</div>
      <div><strong>Owner:</strong> ${ownerLabel(cycle.ownerId)}</div>
      <div><strong>Description:</strong> ${cycle.description || "-"}</div>
      <div><strong>Effective Window:</strong> ${fmtDate(cycle.effectiveFrom)} - ${fmtDate(cycle.effectiveTo)}</div>
      <div><strong>Updated On:</strong> ${fmtDate(cycle.updatedOn || cycle.updatedAt)}</div>
    `;
  }

  function renderPeriods() {
    if (!tableBody) return;
    if (!periods.length) {
      tableBody.innerHTML = '<tr><td colspan="10" class="text-muted">No linked strategy periods.</td></tr>';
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
        <td>${p.status || "-"}</td>
        <td class="text-end"><a class="btn btn-outline-secondary btn-sm" href="/management-governance/enterprise-strategy-business-performance/planning/strategy-periods/${encodeURIComponent(p.id)}">Open</a></td>
      </tr>
    `).join("");
  }

  function fillEditForm() {
    document.getElementById("planning-cycle-detail-name").value = cycle?.name || "";
    document.getElementById("planning-cycle-detail-code").value = cycle?.code || "";
    document.getElementById("planning-cycle-detail-type").value = cycle?.planningCycleType || "";
    document.getElementById("planning-cycle-detail-owner").value = cycle?.ownerId || "";
    document.getElementById("planning-cycle-detail-description").value = cycle?.description || "";
    document.getElementById("planning-cycle-detail-effective-from").value = (cycle?.effectiveFrom || "").slice(0, 10);
    document.getElementById("planning-cycle-detail-effective-to").value = (cycle?.effectiveTo || "").slice(0, 10);
  }

  async function load() {
    await workbook.ensureUsersLoaded?.();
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
  }

  async function saveCycle() {
    try {
      await api.updateCycle(cycleId, cyclePayload());
      editModal.hide();
      notify("Planning cycle updated.");
      await load();
    } catch (err) {
      showError(err, "Could not update planning cycle.");
    }
  }

  async function createPeriod() {
    try {
      clearPeriodFormError();
      const request = periodPayload();
      const localErrors = [];
      if (!request.name) localErrors.push("Name is required.");
      if (!request.code) localErrors.push("Code is required.");
      if (!request.ownerEmployeeId) localErrors.push("Owner (Employee) is required.");
      if (!request.companyId) localErrors.push("Company is required.");
      if (!request.reviewCadence) localErrors.push("Review Cadence is required.");
      if (!request.startDate || !request.endDate) localErrors.push("Start Date and End Date are required.");
      if (request.startDate && request.endDate && request.endDate < request.startDate) {
        localErrors.push("End Date must be on or after Start Date.");
      }
      if (localErrors.length) {
        showPeriodFormError(localErrors);
        return;
      }
      await api.createStrategyPeriod(request);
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
      showError(err, lines[0] || "Could not create strategy period.");
    }
  }

  document.getElementById("planning-cycle-detail-edit")?.addEventListener("click", () => { fillEditForm(); editModal.show(); });
  document.getElementById("planning-cycle-detail-save")?.addEventListener("click", saveCycle);
  document.getElementById("planning-cycle-add-period")?.addEventListener("click", () => addPeriodModal.show());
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

  load().catch((err) => showError(err, "Could not load planning cycle detail."));
})(window, document);
