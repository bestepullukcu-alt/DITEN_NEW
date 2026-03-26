(function (window, document) {
  "use strict";

  const pickEl = document.getElementById("objective-alignment-pick");
  const pickList = document.getElementById("objective-alignment-list");
  const loadBtn = document.getElementById("objective-alignment-load");
  const stateEl = document.getElementById("objective-alignment-state");

  const hosts = {
    goal: document.getElementById("objective-alignment-goal"),
    objective: document.getElementById("objective-alignment-objective"),
    coverage: document.getElementById("objective-alignment-coverage"),
    initiatives: document.getElementById("objective-alignment-initiatives"),
    projects: document.getElementById("objective-alignment-projects"),
    register: document.getElementById("objective-alignment-register")
  };

  const state = {
    objectives: [],
    goals: [],
    initiatives: [],
    projects: [],
    connections: [],
    selectedObjectiveId: ""
  };
  const workbook = window.enterpriseWorkbookOptions || {};

  function escapeHtml(value) {
    return String(value || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function getObjectiveIdFromInput(value) {
    const raw = String(value || "").trim();
    if (!raw) return "";
    const direct = state.objectives.find((o) => o.id === raw);
    if (direct) return direct.id;
    const dash = raw.match(/^([^—-]+)\s*[—-]\s*/);
    const extracted = dash ? dash[1].trim() : raw;
    const byExtract = state.objectives.find((o) => o.id === extracted);
    if (byExtract) return byExtract.id;
    const byName = state.objectives.find((o) => String(o.name || "").toLowerCase() === raw.toLowerCase());
    return byName?.id || "";
  }

  function objectiveRegisterRows(objective) {
    if (!objective) return [];
    return state.connections.filter((r) => {
      const meta = JSON.parse(r.metricBindingsJson || "{}");
      const objectiveText = String(meta.objective || "").toLowerCase();
      return objectiveText.includes(String(objective.name || "").toLowerCase()) || meta.objectiveId === objective.id;
    });
  }

  function render() {
    const objective = state.objectives.find((o) => o.id === state.selectedObjectiveId);
    if (!objective) {
      hosts.goal.innerHTML = '<div class="small text-muted">Select an objective to view alignment.</div>';
      hosts.objective.innerHTML = "";
      hosts.coverage.innerHTML = "";
      hosts.initiatives.innerHTML = "";
      hosts.projects.innerHTML = "";
      hosts.register.innerHTML = "";
      return;
    }
    const goal = state.goals.find((g) => g.id === objective.parentGoalId);
    const initiatives = state.initiatives.filter((i) => i.parentObjectiveId === objective.id);
    const projects = state.projects.filter((p) => p.parentObjectiveId === objective.id);
    const registerRows = objectiveRegisterRows(objective);

    const missingInitiatives = initiatives.length === 0;
    const missingProjects = projects.length === 0;
    const missingTargetLinkage = !(objective.metrics || []).length;
    const companyScopeInconsistency = objective.inheritCompanyScope === false &&
      !objective.primaryCompanyId &&
      !(objective.applicableCompanyIds || []).length;

    hosts.goal.innerHTML = goal ? `
      <div><strong>${escapeHtml(goal.name || goal.id)}</strong></div>
      <div class="small text-muted">${escapeHtml(goal.id)} | Status: ${escapeHtml(goal.status || "-")} | Owner: ${escapeHtml(workbook.userDisplayName?.(goal.ownerId || goal.owner) || goal.owner || "-")}</div>
      <div class="mt-2"><a class="btn btn-sm btn-outline-secondary" href="/management-governance/enterprise-strategy-business-performance/goals/${encodeURIComponent(goal.id)}">Open Goal Detail</a></div>
    ` : '<div class="small text-muted">Parent goal not found.</div>';

    hosts.objective.innerHTML = `
      <div><strong>${escapeHtml(objective.name || objective.id)}</strong></div>
      <div class="small text-muted">${escapeHtml(objective.id)} | Status: ${escapeHtml(objective.status || "-")} | Type: ${escapeHtml(objective.type || "-")} | Priority: ${escapeHtml(objective.priority || "-")}</div>
      <div class="small text-muted mt-1">Contribution: ${escapeHtml(objective.contributionType || "-")} (${escapeHtml(objective.contributionWeight)})</div>
      <div class="mt-2"><a class="btn btn-sm btn-outline-secondary" href="/management-governance/enterprise-strategy-business-performance/objectives/${encodeURIComponent(objective.id)}">Open Objective Detail</a></div>
    `;

    const badges = [];
    if (missingInitiatives) badges.push('<span class="badge bg-label-danger me-1">No initiatives linked</span>');
    if (missingProjects) badges.push('<span class="badge bg-label-danger me-1">No projects linked</span>');
    if (missingTargetLinkage) badges.push('<span class="badge bg-label-warning me-1">Missing target/metric linkage</span>');
    if (companyScopeInconsistency) badges.push('<span class="badge bg-label-warning me-1">Company scope inconsistency</span>');
    if (!badges.length) badges.push('<span class="badge bg-label-success">Coverage looks healthy</span>');
    hosts.coverage.innerHTML = badges.join("");

    hosts.initiatives.innerHTML = initiatives.length ? initiatives.map((i) => `
      <div class="border rounded p-2 mb-2">
        <strong>${escapeHtml(i.initiativeName || i.initiativeId)}</strong>
        <div class="small text-muted">${escapeHtml(i.initiativeId)} | Status: ${escapeHtml(i.status || "-")} | Type: ${escapeHtml(i.type || "-")}</div>
        <a class="btn btn-sm btn-outline-secondary mt-1" href="/management-governance/enterprise-strategy-business-performance/initiatives/${encodeURIComponent(i.initiativeId)}">Open Initiative</a>
      </div>
    `).join("") : '<div class="small text-muted">No initiatives linked.</div>';

    hosts.projects.innerHTML = projects.length ? projects.map((p) => `
      <div class="border rounded p-2 mb-2">
        <strong>${escapeHtml(p.projectName || p.projectId)}</strong>
        <div class="small text-muted">${escapeHtml(p.projectId)} | Status: ${escapeHtml(p.status || "-")} | Phase: ${escapeHtml(p.phase || "-")}</div>
        <a class="btn btn-sm btn-outline-secondary mt-1" href="/management-governance/enterprise-strategy-business-performance/projects/${encodeURIComponent(p.projectId)}">Open Project</a>
      </div>
    `).join("") : '<div class="small text-muted">No projects linked.</div>';

    hosts.register.innerHTML = registerRows.length ? `
      <div class="small text-muted mb-2">Found ${registerRows.length} related register rows.</div>
      ${registerRows.slice(0, 20).map((row) => {
        const meta = JSON.parse(row.metricBindingsJson || "{}");
        return `<div class="border rounded p-2 mb-2">
          <div><strong>${escapeHtml(meta.goal || "-")} -> ${escapeHtml(meta.objective || "-")}</strong></div>
          <div class="small text-muted">Initiative: ${escapeHtml(meta.initiative || "-")} | Project: ${escapeHtml(meta.project || "-")} | Target: ${escapeHtml(meta.targetYear || "-")} / ${escapeHtml(meta.targetValue || "-")}</div>
          <a class="btn btn-sm btn-outline-secondary mt-1" href="/management-governance/enterprise-strategy-business-performance/connections">Open Register</a>
        </div>`;
      }).join("")}
    ` : '<div class="small text-muted">No related register rows found.</div>';
  }

  async function loadData() {
    stateEl.textContent = "Loading objective alignment...";
    try {
      const [objectives, goals, initiatives, projects, connections] = await Promise.all([
        window.strategyObjectivesApi.list(),
        window.strategyGoalsApi.list(),
        window.initiativeStrategyApi.list(),
        window.projectStrategyApi.list(),
        window.strategyConnectionsApi.list()
      ]);
      state.objectives = objectives?.items || [];
      state.goals = goals?.items || [];
      state.initiatives = initiatives?.items || [];
      state.projects = projects?.items || [];
      state.connections = connections?.items || [];
      pickList.innerHTML = state.objectives.map((o) => `<option value="${escapeHtml(o.id)} — ${escapeHtml(o.name)}"></option><option value="${escapeHtml(o.id)}"></option>`).join("");
      const qs = new URLSearchParams(window.location.search);
      const queryObjectiveId = qs.get("objectiveId");
      state.selectedObjectiveId = queryObjectiveId || state.objectives[0]?.id || "";
      if (state.selectedObjectiveId) {
        const o = state.objectives.find((x) => x.id === state.selectedObjectiveId);
        if (o) pickEl.value = `${o.id} — ${o.name}`;
      }
      stateEl.textContent = "Objective alignment loaded.";
      render();
    } catch (err) {
      stateEl.textContent = window.enterpriseStrategyUi?.getErrorMessage?.(err, "Failed to load objective alignment.") || "Failed to load objective alignment.";
    }
  }

  loadBtn?.addEventListener("click", () => {
    state.selectedObjectiveId = getObjectiveIdFromInput(pickEl.value);
    render();
  });
  pickEl?.addEventListener("keydown", (e) => {
    if (e.key !== "Enter") return;
    state.selectedObjectiveId = getObjectiveIdFromInput(pickEl.value);
    render();
  });

  loadData();
})(window, document);
