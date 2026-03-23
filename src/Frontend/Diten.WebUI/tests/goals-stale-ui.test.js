const { loadScript } = require("./load-script");

function setupDom() {
  document.body.innerHTML = `
    <table id="goals-table"><tbody></tbody></table>
    <button id="goal-create"></button>
    <button id="goal-save"></button>
    <button id="goal-add-metric"></button>
    <div id="goal-metrics-editor"></div>
    <div id="goal-form-error"></div>
    <div id="goalEditorModal"></div>
    <input id="goal-id" />
    <input id="goal-name" />
    <input id="goal-category" />
    <input id="goal-owner" />
    <input id="goal-statement" />
    <div id="goal-summary-cards"></div>
  `;
}

describe("goals stale conflict UI", () => {
  beforeEach(() => {
    setupDom();
    global.bootstrap = { Modal: function () { return { show() {}, hide() {} }; } };
    window.enterpriseStrategyUi = {
      getErrorMessage: (err, fallback) =>
        err?.payload?.error?.code === "STALE_VERSION" ? "Record has changed. Reload and retry." : fallback,
    };
    window.strategyGoalsApi = {
      list: vi.fn().mockResolvedValue({ items: [] }),
      create: vi.fn().mockRejectedValue({ payload: { error: { code: "STALE_VERSION" } } }),
      update: vi.fn().mockRejectedValue({ payload: { error: { code: "STALE_VERSION" } } }),
      archive: vi.fn().mockResolvedValue({}),
    };
  });

  it("renders stale version error message on save", async () => {
    loadScript("wwwroot/assets/js/pages/enterprise-strategy/goals.js");
    await new Promise((resolve) => setTimeout(resolve, 0));
    document.getElementById("goal-id").value = "goal-1";
    document.getElementById("goal-name").value = "Goal A";
    document.getElementById("goal-statement").value = "Statement";
    document.getElementById("goal-id").dispatchEvent(new Event("input"));
    document.getElementById("goal-name").dispatchEvent(new Event("input"));
    document.getElementById("goal-statement").dispatchEvent(new Event("input"));
    document.getElementById("goal-save").click();
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(document.getElementById("goal-form-error").textContent).toContain("Record has changed. Reload and retry.");
  });
});
