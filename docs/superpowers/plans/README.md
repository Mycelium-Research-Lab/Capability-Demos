# Plans for Antigravity

## Current assignment

Apply `2026-12-11-demo-review-all.md`, then stop. Demo 1 needs no code change. Demos 3 and 4 already use the shared report theme. Do not commit.

## Later order

Build the NCDIT RFP Lite 41-900311 capability demos in this order after Demo 1's `npm test` passes:

1. Read `docs/superpowers/specs/2026-12-11-ncdit-41-900311-demo-spec.md`.
2. Demo 1 is `01-statewide-inventory`. Leave `02-legacy-data-migration` as the NCEM plan migration.
3. Implement `2026-12-11-demo-3-recovery-sequence.md` and stop if `npm test` or `npm run audit:static` in `03-security-accessibility-pipeline` fails.
4. Implement `2026-12-11-demo-4-recovery-roadmap.md` and stop if `npm test` in `04-offline-plan-assistant` fails.

Do not edit `05-hazard-mitigation-plan-tool/`. Do not push. Do not describe these demos as past performance or as an NCDIT system.

Open the three local pages only after the tests pass:

- http://127.0.0.1:4172 inventory
- http://127.0.0.1:4175 legacy migration, after `2026-12-11-demo-2-review.md`
- http://127.0.0.1:4173 recovery sequence
- http://127.0.0.1:4174 roadmap
