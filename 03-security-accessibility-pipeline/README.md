# Demo 3: Recovery Sequence and Technical Gaps

> Capability demo.

This demonstration shows Deliverable 2 of NCDIT RFP Lite 41-900311 for the technical lane: dependency order, illustrative RTO/RPO tiers, restoration steps, and known weaknesses. The OWASP ZAP helper and the Demo 5 Section 508 checks remain in this folder.

Sample systems are fictional. This demo is not affiliated with or endorsed by NCDIT or NCEM, and it doesn't use NCDIT or NCEM systems or data.

## Run

```bash
npm run recover
npm start
npm test
npm run audit:static
```

`npm start` serves http://127.0.0.1:4173. The report is `reports/recovery-plan.json`.

To run the OWASP ZAP container baseline scan against running local Demo 5 servers:

```powershell
.\zap\run-zap.ps1
```

These are independent capability demonstrations. They are not affiliated with or endorsed by NCDIT or NCEM, and they don't use NCDIT or NCEM systems or data.
