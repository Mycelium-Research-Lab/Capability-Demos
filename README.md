# Capability Demos

> **Capability demo.**

Mycelium Research Lab, Hampton, GA, built these working demonstrations for two related North Carolina buys. They use sample or public data only.

**NCDIT RFP Lite 41-900311** is an assessment and planning engagement, not a software implementation. Demos 1, 3, and 4 show the three written deliverables: a prioritized inventory, a recovery sequence, and a gap roadmap.

**NCEM RFI 19-RFI-2477608782-RMT** is the Risk Management Tool Rewrite. Demo 5 is Hazard Risk Explorer (Full Stack Demo). Demo 2 migrates legacy plan rows. Demos 3 and 4 also keep the security, accessibility, and offline county-draft proofs for that rewrite.

- **[Demo 1: Statewide inventory](01-statewide-inventory/README.md):** Turns a messy agency-system extract into the top critical processes, supporting systems, vendors, locations, staff roles, and infrastructure. Local page on port 4172.
- **[Demo 2: Legacy data migration](02-legacy-data-migration/README.md):** Normalizes county plan and mitigation-action rows for the NCEM rewrite and quarantines bad records.
- **[Demo 3: Recovery sequence and security pipeline](03-security-accessibility-pipeline/README.md):** Orders system recovery, assigns illustrative RTO/RPO tiers, and flags technical gaps. The same folder still runs the Demo 5 accessibility checks and the OWASP ZAP helper. Local page on port 4173.
- **[Demo 4: Recovery roadmap and offline assistant](04-offline-plan-assistant/README.md):** Maps each gap to a closure action, a business-owner role, and a milestone, and answers only from local files. `npm run draft` still drafts a county hazard section. Local page on port 4174.
- **[Demo 5: Hazard Risk Explorer (Full Stack Demo)](05-hazard-mitigation-plan-tool/README.md):** The rewrite on .NET 10, EF Core 10, React 18, Bootstrap 5.3, SQL Server 2022, and Entra ID. It maps North Carolina county hazard risk with FEMA National Risk Index scores and OpenFEMA disaster history.

These are independent capability demonstrations. They are not affiliated with or endorsed by NCDIT or NCEM, and they don't use NCDIT or NCEM systems or data.

## Repository structure

| Demo / Folder | Buy | What it shows |
|---|---|---|
| [01-statewide-inventory/](01-statewide-inventory/README.md) | NCDIT 41-900311 Deliverable 1 | Prioritized critical processes and supporting systems, with quarantine and a validation report |
| [02-legacy-data-migration/](02-legacy-data-migration/README.md) | NCEM RFI 1.4 | Idempotent ETL from messy plan and action extracts, with quarantine and validation reports |
| [03-security-accessibility-pipeline/](03-security-accessibility-pipeline/README.md) | NCDIT Deliverable 2 and NCEM security/accessibility | Recovery order, restoration steps, illustrative RTO/RPO, technical gaps, plus axe and ZAP checks for Demo 5 |
| [04-offline-plan-assistant/](04-offline-plan-assistant/README.md) | NCDIT Deliverable 3 and NCEM offline drafting | Gap roadmap and local Q&A, plus air-gapped county plan drafting |
| [05-hazard-mitigation-plan-tool/](05-hazard-mitigation-plan-tool/README.md) | Hazard Risk Explorer (Full Stack Demo) | .NET 10, EF Core 10, React 18, Bootstrap 5.3, SQL Server 2022, Entra ID, plan workflow, Word export, and audit log |
| [docs/](docs/DEMO-PLAN.md) | Both | NCEM requirements map, NCDIT capability map, and the Monday hazard-tool walkthrough |

## Published site

The public site is https://joey-exe.github.io/capability-demos/. This private repository builds the same static pages on `main` as a CI artifact; GitHub Pages is not enabled here. The pages read the sample reports and the public county seed in the browser. Demos 1 through 4 show the sample reports. Demo 5 reads the public county seed and downloads Word and PDF reports in the browser. SQL Server, Entra ID, and edits still run from the local stack.

## Quick start

```bash
cd 01-statewide-inventory && npm test && npm start
cd 03-security-accessibility-pipeline && npm test && npm run audit:static && npm start
cd 04-offline-plan-assistant && npm test && npm start
```

Demo 5 container stack:

```bash
cp .env.example .env
docker compose up --build
```

See each demo README for the exact commands. Contract maps: [NCDIT](docs/ncdit-41-900311-map.md) and [NCEM](docs/rfi-requirements-map.md).

---

These are independent capability demonstrations. They are not affiliated with or endorsed by NCDIT or NCEM, and they don't use NCDIT or NCEM systems or data.

*Capability demo.*
