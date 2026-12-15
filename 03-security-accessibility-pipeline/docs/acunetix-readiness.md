# Acunetix & OWASP ZAP Penetration-Test Readiness

> Capability demo.

This document maps Demo 5's security controls to common **Acunetix** and **OWASP ZAP** Critical/High finding categories:

1. **Authentication & Fail-Closed Production Behavior**
   - `Program.cs` rejects `Auth:EnableDevBypass=true` outside `Development`. When Entra ID is unconfigured in Production, `JwtBearer` uses an isolated local signing key (`ValidIssuer = "unconfigured"`) and rejects all bearer tokens (`401 Unauthorized`).
   - Verified by `ProductionDevBypassTests.Dev_Bypass_Is_Rejected_When_Environment_Is_Production` in `tests/Api.Tests`.

2. **SQL Injection Prevention**
   - All EF Core 10 queries use LINQ parameterization (`CountiesController`, `CountyPlansController`, `MitigationProjectsController`, `AuditLogsController`).
   - `DbInitializer` DDL statements contain zero user input.

3. **XSS & Spreadsheet Formula Injection**
   - React 18 escapes rendered DOM strings by default; no `dangerouslySetInnerHTML` is used.
   - `CsvExportService.Escape` prefixes `=`, `+`, `-`, and `@` cells with a leading apostrophe, verified by `Csv_Export_Neutralizes_Formula_Prefixes`.
   - `WordExportService` escapes all text runs via `SecurityElement.Escape`.

4. **Security Headers & Request Limits**
   - `deploy/iis/web.config` sets `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, and `Referrer-Policy: strict-origin-when-cross-origin`.
   - Write endpoints (`CreateProject`, `UpdateProject`, `UpdatePlan`) enforce `[LimitRequestBody(65_536)]` returning `413 Payload Too Large` on oversized bodies.

5. **Zero Vulnerable Dependencies**
   - `dotnet list HazardMitigationPlanTool.sln package --vulnerable --include-transitive`: `0` vulnerable packages (`Microsoft.Identity.Web` `4.19.0`, `Microsoft.Bcl.Cryptography` `10.0.16`, `System.Security.Cryptography.Xml` `10.0.16`).
   - `npm audit --omit=dev`: `0` vulnerabilities in production frontend dependencies.
