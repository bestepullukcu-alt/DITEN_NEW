(function (window, document) {
  "use strict";
  const goalId = window.goalDetailId;
  if (!goalId) return;

  async function load() {
    const [detail, objectives, summary] = await Promise.all([
      window.strategyGoalsApi.get(goalId),
      window.strategyGoalsApi.objectives(goalId),
      window.strategyGoalsApi.summary(goalId),
    ]);
    const goal = detail.goal || {};
    document.getElementById("goal-detail-overview").innerHTML = `<div><strong>${goal.name || "-"}</strong></div><div class="small text-muted">${goal.statement || ""}</div><div class="mt-2">Status: <span class="badge bg-label-info">${goal.status || "-"}</span></div>`;
    document.getElementById("goal-detail-metrics").innerHTML = (goal.metrics || []).map((m) => `<div>${m.metricName}: ${m.baselineValue} -> ${m.targetValue}</div>`).join("") || "No metrics";
    document.getElementById("goal-detail-objectives").innerHTML = (objectives || []).map((x) => `<div><a href="/management-governance/enterprise-strategy-business-performance/objectives/${encodeURIComponent(x.id)}">${x.name}</a></div>`).join("") || "No linked objectives";
    document.getElementById("goal-detail-execution").innerHTML = `<div>Linked initiatives: ${summary.linkedInitiativesCount || 0}</div><div>Linked projects: ${summary.linkedProjectsCount || 0}</div>`;
    document.getElementById("goal-detail-evidence").innerHTML = `<div>Decision: ${goal.decisionReference || "-"}</div><div>Evidence: ${goal.evidenceReference || "-"}</div>`;
    document.getElementById("goal-detail-audit").innerHTML = summary.auditSummary || "No audit summary.";
  }

  load().catch(() => {
    document.getElementById("goal-detail-overview").innerHTML = '<div class="alert alert-warning">Failed to load goal detail.</div>';
  });
})(window, document);
