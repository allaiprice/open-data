#!/usr/bin/env node
/**
 * Daily CC-BY-4.0 Open Data Snapshot Sync for github.com/allaiprice/open-data
 * Fetches curated public summary benchmarks from https://api.allaiprice.com (zero secrets,
 * zero raw private offer dumps) and generates clean JSON + Markdown tables.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const DATA_DIR = path.join(ROOT, "data");
const TABLES_DIR = path.join(ROOT, "tables");
const API_BASE = (process.env.ALLAIPRICE_API_BASE || "https://api.allaiprice.com").replace(/\/+$/, "");

fs.mkdirSync(DATA_DIR, { recursive: true });
fs.mkdirSync(TABLES_DIR, { recursive: true });

async function fetchJSON(endpoint) {
  const url = `${API_BASE}${endpoint}`;
  let lastErr;
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      const res = await fetch(url, {
        headers: { Accept: "application/json", "User-Agent": "allaiprice-open-data-sync/1.0" },
        signal: AbortSignal.timeout(25000),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
      return await res.json();
    } catch (err) {
      lastErr = err;
      if (attempt < 3) {
        await new Promise((r) => setTimeout(r, 800 * attempt));
      }
    }
  }
  throw lastErr;
}

function escMD(s) {
  return String(s ?? "").replace(/\|/g, "\\|").replace(/\r?\n/g, " ").trim();
}

function writeJSON(filename, obj) {
  fs.writeFileSync(path.join(DATA_DIR, filename), JSON.stringify(obj, null, 2) + "\n", "utf8");
}

function writeTable(filename, content) {
  fs.writeFileSync(path.join(TABLES_DIR, filename), content.trimEnd() + "\n", "utf8");
}

async function main() {
  const syncedAt = new Date().toISOString();
  const codingRes = await fetchJSON("/api/v1/coding-plans?limit=200");
  const welfareRes = await fetchJSON("/api/v1/welfare?limit=400");
  const cardsSumRes = await fetchJSON("/api/v1/cards/summary");
  const ecoRes = await fetchJSON("/api/v1/ecosystem");
  const chatgptOfficial = await fetchJSON("/api/v1/official-prices?product=ChatGPT&limit=500");
  const claudeOfficial = await fetchJSON("/api/v1/official-prices?product=Claude&limit=500");
  const geminiOfficial = await fetchJSON("/api/v1/official-prices?product=Gemini&limit=500");
  const modelsRes = await fetchJSON("/api/v1/models?official_only=1&limit=250");

  const plans = codingRes.plans || [];
  const allQuotas = welfareRes.free_quotas || [];
  const startups = allQuotas.filter((q) => String(q.cycle).toLowerCase() === "startup");
  const personalQuotas = allQuotas.filter((q) => String(q.cycle).toLowerCase() !== "startup");
  const baselines = cardsSumRes.categories || [];
  const ecoSites = ecoRes.sites || [];
  const models = (modelsRes.models || []).map((m) => ({
    id: m.model_id || m.id,
    provider: m.provider,
    name: m.name || m.display_name,
    input_usd_per_1m: m.input_usd_per_1m,
    output_usd_per_1m: m.output_usd_per_1m,
    cache_read_usd_per_1m: m.cache_read_usd_per_1m,
    context_window: m.context_window,
    release_date: m.release_date,
  }));

  // 1. Coding Plans
  writeJSON("coding-plans.json", { license: "CC-BY-4.0", source: "https://allaiprice.com/en/coding", synced_at: syncedAt, count: plans.length, plans });
  const codingRows = plans
    .slice()
    .sort((a, b) => a.monthly_usd - b.monthly_usd)
    .map((p) => {
      const trap = /缓存不折算|按次计费|按积分扣费|按消息扣费/i.test(p.peak_rule || "") ? "⚠️ Full-rate cache" : "OK";
      return `| ${escMD(p.vendor)} | [${escMD(p.plan_name)}](https://allaiprice.com/en/coding/${encodeURIComponent(p.plan_key)}) | $${Number(p.monthly_usd).toFixed(2)} | ${p.included_tokens_m}M | $${Number(p.effective_usd_per_100m).toFixed(2)} | ${trap} |`;
    })
    .join("\n");
  writeTable(
    "coding-plans.md",
    `# AI Coding Plans Benchmark (${plans.length} Plans)\n\n> Auto-synced from [AllAIPrice Coding Plans](https://allaiprice.com/en/coding) · Updated \`${syncedAt.slice(0, 10)}\` · License: CC-BY-4.0\n\n| Vendor | Plan | Monthly USD | Pool (M tok) | $/100M | Cache Note |\n| --- | --- | ---: | ---: | ---: | --- |\n${codingRows}`
  );

  // 2. Equity-Free Startup Cloud & AI Credits
  writeJSON("startup-credits.json", { license: "CC-BY-4.0", source: "https://allaiprice.com/en/welfare", synced_at: syncedAt, count: startups.length, grants: startups });
  const startupRows = startups
    .slice()
    .sort((a, b) => (b.value_cny || 0) - (a.value_cny || 0))
    .map((q) => `| ${escMD(q.vendor)} | ${escMD(q.region)} | ¥${Math.round(q.value_cny || 0).toLocaleString("en-US")} | ${escMD(q.gives)} | [Link](${q.url}) |`)
    .join("\n");
  writeTable(
    "startup-credits.md",
    `# Equity-Free AI & Cloud Startup Credits (${startups.length} Grants)\n\n> Auto-synced from [AllAIPrice Welfare Hub](https://allaiprice.com/en/welfare) · Updated \`${syncedAt.slice(0, 10)}\` · License: CC-BY-4.0\n\n| Program | Region | Max Est. CNY | Details | Official |\n| --- | --- | ---: | --- | --- |\n${startupRows}`
  );

  // 3. Personal Free Developer Quotas
  writeJSON("free-quotas.json", { license: "CC-BY-4.0", source: "https://allaiprice.com/en/welfare", synced_at: syncedAt, count: personalQuotas.length, quotas: personalQuotas });

  // 4. Official Regional Pricing (clean non-parallel FX)
  const cleanOfficial = (res, planMatcher) =>
    (res.prices || [])
      .filter((p) => p.price_cny > 0 && p.fx_warning !== "parallel_fx_spread" && planMatcher.test(String(p.plan || "")))
      .sort((a, b) => a.price_cny - b.price_cny);
  const officialBundle = {
    license: "CC-BY-4.0",
    source: "https://allaiprice.com/en/official",
    synced_at: syncedAt,
    fx_usd_cny: chatgptOfficial.fx_usd_cny,
    chatgpt_plus: cleanOfficial(chatgptOfficial, /^chatgpt plus$/i).slice(0, 40),
    claude_pro: cleanOfficial(claudeOfficial, /^claude pro$/i).slice(0, 40),
    gemini_pro: cleanOfficial(geminiOfficial, /google ai pro|gemini.*pro/i).slice(0, 40),
  };
  writeJSON("official-regional.json", officialBundle);
  const cgRows = officialBundle.chatgpt_plus
    .slice(0, 15)
    .map((p) => `| ${escMD(p.region_code)} | ${escMD(p.channel)} | ${p.local_price} ${escMD(p.currency)} | $${Number(p.price_usd).toFixed(2)} | ¥${Number(p.price_cny).toFixed(2)} | ${p.us_index}% |`)
    .join("\n");
  writeTable(
    "official-chatgpt-plus.md",
    `# ChatGPT Plus Cheapest Official Regions (Top 15)\n\n> Auto-synced from [AllAIPrice Official Matrix](https://allaiprice.com/en/official/chatgpt) · 1 USD = ¥${Number(officialBundle.fx_usd_cny || 6.69).toFixed(4)} · Updated \`${syncedAt.slice(0, 10)}\`\n\n| Region | Channel | Local Price | USD | CNY | vs US |\n| --- | --- | ---: | ---: | ---: | ---: |\n${cgRows}`
  );

  // 5. Aggregated Category Baselines (summary metrics only, zero raw shop scrape dumps)
  writeJSON("category-baselines.json", { license: "CC-BY-4.0", source: "https://allaiprice.com/en/cards", synced_at: syncedAt, count: baselines.length, categories: baselines });
  const catRows = baselines
    .filter((b) => b.valid_offers > 0)
    .sort((a, b) => b.valid_offers - a.valid_offers)
    .map((b) => {
      const wMin = b.warranty_direct_min_fen > 0 ? `¥${(b.warranty_direct_min_fen / 100).toFixed(2)}` : "—";
      const minP = b.min_fen > 0 ? `¥${(b.min_fen / 100).toFixed(2)}` : "—";
      const medP = b.median_fen > 0 ? `¥${(b.median_fen / 100).toFixed(2)}` : "—";
      return `| [${escMD(b.category)}](https://allaiprice.com/en/cards/${encodeURIComponent(b.category)}) | ${b.valid_offers} | ${minP} | ${wMin} | ${medP} |`;
    })
    .join("\n");
  writeTable(
    "category-baselines.md",
    `# AI Subscription Spot Market Baselines (De-Noised IQR Summary)\n\n> Aggregated category baselines only. Live per-shop offers & fraud filters at [allaiprice.com](https://allaiprice.com/en/cards) · Updated \`${syncedAt.slice(0, 10)}\`\n\n| Category | Valid Offers | Clean Min | 15d+ Warranty Direct Min | Median |\n| --- | ---: | ---: | ---: | ---: |\n${catRows}`
  );

  // 6. Ecosystem Directory & Official Models Summary
  writeJSON("ecosystem-directory.json", { license: "CC-BY-4.0", source: "https://allaiprice.com/en/ecosystem", synced_at: syncedAt, count: ecoSites.length, sites: ecoSites });
  writeJSON("models-summary.json", { license: "CC-BY-4.0", source: "https://allaiprice.com/en/models", synced_at: syncedAt, count: models.length, models });

  // Update README stats block
  const readmePath = path.join(ROOT, "README.md");
  if (fs.existsSync(readmePath)) {
    const readme = fs.readFileSync(readmePath, "utf8");
    const block = [
      "<!-- STATS:START -->",
      `| Dataset | Records | JSON | Markdown Table | Live Interactive UI |`,
      `| --- | ---: | --- | --- | --- |`,
      `| **AI Coding Plans** | ${plans.length} | [coding-plans.json](data/coding-plans.json) | [coding-plans.md](tables/coding-plans.md) | [allaiprice.com/en/coding](https://allaiprice.com/en/coding) |`,
      `| **Equity-Free Startup Credits** | ${startups.length} | [startup-credits.json](data/startup-credits.json) | [startup-credits.md](tables/startup-credits.md) | [allaiprice.com/en/welfare](https://allaiprice.com/en/welfare) |`,
      `| **Developer Free Quotas** | ${personalQuotas.length} | [free-quotas.json](data/free-quotas.json) | — | [allaiprice.com/en/welfare](https://allaiprice.com/en/welfare) |`,
      `| **Official Cross-Region Prices** | ${officialBundle.chatgpt_plus.length + officialBundle.claude_pro.length + officialBundle.gemini_pro.length} | [official-regional.json](data/official-regional.json) | [official-chatgpt-plus.md](tables/official-chatgpt-plus.md) | [allaiprice.com/en/official](https://allaiprice.com/en/official) |`,
      `| **Spot Category Baselines** | ${baselines.length} | [category-baselines.json](data/category-baselines.json) | [category-baselines.md](tables/category-baselines.md) | [allaiprice.com/en/cards](https://allaiprice.com/en/cards) |`,
      `| **Official LLM API Pricing** | ${models.length} | [models-summary.json](data/models-summary.json) | — | [allaiprice.com/en/models](https://allaiprice.com/en/models) |`,
      `| **AI Pricing Ecosystem Radar** | ${ecoSites.length} | [ecosystem-directory.json](data/ecosystem-directory.json) | — | [allaiprice.com/en/ecosystem](https://allaiprice.com/en/ecosystem) |`,
      "",
      `_Last synced: \`${syncedAt}\`_`,
      "<!-- STATS:END -->",
    ].join("\n");
    const updated = readme.replace(/<!-- STATS:START -->[\s\S]*?<!-- STATS:END -->/, block);
    fs.writeFileSync(readmePath, updated, "utf8");
  }

  console.log(`Synced open-data snapshots: plans=${plans.length} startups=${startups.length} quotas=${personalQuotas.length} baselines=${baselines.length} eco=${ecoSites.length} models=${models.length}`);
}

main().catch((err) => {
  console.error("Sync failed:", err);
  process.exit(1);
});
