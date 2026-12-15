# Demo 1: Statewide Prioritized Inventory

> Capability demo.

Mycelium Research Lab built this working demonstration to show Deliverable 1 of NCDIT RFP Lite 41-900311: a messy system extract becomes a prioritized inventory of critical processes and supporting systems. The NCEM county-plan migrator stays in `02-legacy-data-migration`.

Sample entities are fictional. This demo is not affiliated with or endorsed by NCDIT or NCEM, and it doesn't use NCDIT or NCEM systems or data.

## Run

```bash
npm run inventory
npm start
npm test
```

`npm start` serves http://127.0.0.1:4172. Reports land in `reports/normalized-inventory.json` and `reports/inventory-validation-report.md`.

These are independent capability demonstrations. They are not affiliated with or endorsed by NCDIT or NCEM, and they don't use NCDIT or NCEM systems or data.
