# Demo 2: Legacy Data Migration

> Capability demo.
> These are independent capability demonstrations. They are not affiliated with or endorsed by NCDIT or NCEM, and they don't use NCDIT or NCEM systems or data.

Sample of eight legacy rows. Normalizes hazard mitigation plans and mitigation actions into the fields Demo 5 already has on `CountyPlans` and `MitigationProjects`.

This sample maps county FIPS, plan title, plan status, adoption and expiration dates, action title, hazard type, funding program, action status, estimated cost, and benefit-cost ratio. It quarantines an invalid North Carolina FIPS, a negative cost, an invalid date, and a duplicate legacy id.

Demo 5 requires more columns than this extract contains. This demo leaves them unset: plan coordinator, executive summary, updated-by email, project code, description, federal share, percent complete, lead agency, and created-by email.

## Run

```bash
npm test
npm run migrate
npm start
```

The page is http://127.0.0.1:4175. Reports land in `reports/normalized-import.json` and `reports/validation-report.md`.
