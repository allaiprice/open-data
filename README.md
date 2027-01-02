# AllAIPrice Open Data (CC-BY-4.0)

[![Data License: CC BY 4.0](https://img.shields.io/badge/Data%20License-CC%20BY%204.0-lightgrey.svg)](LICENSE-DATA)
[![Code License: MIT](https://img.shields.io/badge/Scripts-MIT-blue.svg)](LICENSE-CODE)
[![Daily Sync](https://img.shields.io/badge/Sync-Daily%20UTC%2001:30-10b981.svg)](.github/workflows/daily-sync.yml)

Daily machine-readable **JSON & Markdown** snapshots of global AI pricing benchmarks published by [AllAIPrice](https://allaiprice.com) under **CC-BY-4.0** — built for researchers, LLM RAG pipelines, price-comparison dashboards, and AI Agents.

> **AllAIPrice 每日开源 AI 价格基准数据集（CC-BY-4.0）**：覆盖海内外 70+ AI 编程包月套餐、30+ 零股权初创云/AI 算力扶持额度、官方跨区订阅价（App Store / Google Play / Web 严格分口径）、官方 LLM API 单价、脱敏品类基准价与 125+ 生态目录。

---

## Included Datasets

<!-- STATS:START -->
| Dataset | Records | JSON | Markdown Table | Live Interactive UI |
| --- | ---: | --- | --- | --- |
| **AI Coding Plans** | 68 | [coding-plans.json](data/coding-plans.json) | [coding-plans.md](tables/coding-plans.md) | [allaiprice.com/en/coding](https://allaiprice.com/en/coding) |
| **Equity-Free Startup Credits** | 28 | [startup-credits.json](data/startup-credits.json) | [startup-credits.md](tables/startup-credits.md) | [allaiprice.com/en/welfare](https://allaiprice.com/en/welfare) |
| **Developer Free Quotas** | 120 | [free-quotas.json](data/free-quotas.json) | — | [allaiprice.com/en/welfare](https://allaiprice.com/en/welfare) |
| **Official Cross-Region Prices** | 120 | [official-regional.json](data/official-regional.json) | [official-chatgpt-plus.md](tables/official-chatgpt-plus.md) | [allaiprice.com/en/official](https://allaiprice.com/en/official) |
| **Spot Category Baselines** | 57 | [category-baselines.json](data/category-baselines.json) | [category-baselines.md](tables/category-baselines.md) | [allaiprice.com/en/cards](https://allaiprice.com/en/cards) |
| **Official LLM API Pricing** | 250 | [models-summary.json](data/models-summary.json) | — | [allaiprice.com/en/models](https://allaiprice.com/en/models) |
| **AI Pricing Ecosystem Radar** | 125 | [ecosystem-directory.json](data/ecosystem-directory.json) | — | [allaiprice.com/en/ecosystem](https://allaiprice.com/en/ecosystem) |

_Last synced: `2027-01-02T08:16:20.584Z`_
<!-- STATS:END -->

---

## Live API & MCP (Real-Time)

This repository publishes **daily snapshots** for easy Git/CSV/RAG consumption. For real-time 10–15 minute live data (including per-shop landed floors, 15d+ warranty filters, IQR boxplots, and live API relay status):

- **Web**: [https://allaiprice.com](https://allaiprice.com)
- **Keyless 20-Tool MCP**: `https://allaiprice.com/api/mcp` ([`allaiprice/skill`](https://github.com/allaiprice/skill))
- **Zero-Dependency CLI**: `npx allaiprice` ([`allaiprice/cli`](https://github.com/allaiprice/cli))

## Attribution & License

- Datasets (`data/`, `tables/`): **[CC-BY-4.0](LICENSE-DATA)** — free to share and build upon with attribution to **AllAIPrice (`https://allaiprice.com`)**.
- Sync scripts (`scripts/`): **[MIT](LICENSE-CODE)**.
