const fs = require("node:fs"),
  path = require("node:path"),
  { chromium } = require("@playwright/test"),
  assert = require("node:assert");
(async () => {
  const browser = await chromium.launch({ channel: "chrome", headless: true });
  try {
    const page = await browser.newPage();
    await page.addScriptTag({
      path: require.resolve("mermaid/dist/mermaid.min.js"),
    });
    let links = 0,
      diagrams = 0;
    const files = [
      "README.md",
      ...fs
        .readdirSync("docs")
        .filter((x) => x.endsWith(".md"))
        .map((x) => "docs/" + x),
    ];
    for (const f of files) {
      const data = fs.readFileSync(f, "utf8");
      for (const [, link] of data.matchAll(/\]\(([^)]+\.md)\)/g)) {
        assert(fs.existsSync(path.resolve(path.dirname(f), link)), link);
        links++;
      }
      for (const [, body] of data.matchAll(/```mermaid\n([\s\S]+?)```/g)) {
        console.log(
          f,
          await page.evaluate(
            async ([body, i]) => {
              mermaid.initialize({ startOnLoad: false });
              let { svg } = await mermaid.render("graph" + i, body);
              if (!svg.includes("<svg")) throw Error();
              return svg.length;
            },
            [body, ++diagrams],
          ),
        );
      }
    }
    const tables = fs.readFileSync("docs/database.md", "utf8");
    const names =
      "users businesses branches business_members roles permissions role_permissions user_roles data_sources data_source_mappings sync_jobs sync_logs products categories customers suppliers sales sale_items payments refunds expenses inventory inventory_movements purchase_orders forecasts model_versions model_metrics ai_conversations ai_messages ai_usage ai_insights recommendations anomaly_alerts reports report_schedules notifications automation_rules dashboard_widgets audit_logs refresh_tokens settings".split(
        " ",
      );
    for (const name of names) assert(tables.includes("| " + name + " |"), name);
    console.log({
      files: files.length,
      diagrams,
      links,
      entities: names.length,
    });
  } finally {
    await browser.close();
  }
})();
