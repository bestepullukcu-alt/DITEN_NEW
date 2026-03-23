(function (window, document) {
  "use strict";
  const objectiveId = window.objectiveDetailId;
  if (!objectiveId) return;

  async function load() {
    const [detail, initiatives, projects, alignment] = await Promise.all([
      window.strategyObjectivesApi.get(objectiveId),
      window.strategyObjectivesApi.initiatives(objectiveId),
      window.strategyObjectivesApi.projects(objectiveId),
      window.strategyObjectivesApi.alignmentSummary(objectiveId),
    ]);
    const objective = detail.objective || {};
    const parentGoal = detail.parentGoal;
    document.getElementById("objective-detail-overview").innerHTML =
      `<div><strong>${objective.name || "-"}</strong></div><div class="small text-muted">${objective.statement || ""}</div>` +
      `<div class="mt-2">Parent goal: ${parentGoal ? `<a href="/management-governance/enterprise-strategy-business-performance/goals/${encodeURIComponent(parentGoal.id)}">${parentGoal.name}</a>` : "-"}</div>`;
    document.getElementById("objective-detail-metrics").innerHTML = (objective.metrics || []).map((m) => `<div>${m.metricName}: ${m.baselineValue} -> ${m.targetValue}</div>`).join("") || "No metrics";
    document.getElementById("objective-detail-initiatives").innerHTML = (initiatives || []).map((i) => `<div>${i.initiativeId} (${i.linkStatus})</div>`).join("") || "No initiative links";
    document.getElementById("objective-detail-projects").innerHTML = (projects || []).map((p) => `<div>${p.projectId} (${p.linkStatus})</div>`).join("") || "No project links";
    document.getElementById("objective-detail-dependencies").innerHTML = objective.dependencyNotes || "No dependency notes.";
    document.getElementById("objective-detail-evidence").innerHTML = `<div>Decision: ${objective.decisionReference || "-"}</div><div>Evidence: ${objective.evidenceReference || "-"}</div>`;
    document.getElementById("objective-detail-audit").innerHTML =
      `${alignment.auditSummary || "No audit summary."}` +
      (alignment.hasCoverageGap ? `<div class="alert alert-warning mt-2 mb-0">Missing execution coverage detected.</div>` : "");
  }

  load().catch(() => {
    document.getElementById("objective-detail-overview").innerHTML = '<div class="alert alert-warning">Failed to load objective detail.</div>';
  });
})(window, document);
