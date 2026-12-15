# Demo 5: Hazard Risk Explorer (Full Stack Demo)

> **Capability demo.**

A full-stack civic hazard intelligence, disaster history, county mitigation planning, and mitigation project governance platform covering all **100 North Carolina counties** (`FIPS 37001-37199`).

Built on **.NET 10** (EF Core 10), **React 18**, **Bootstrap 5.3.x**, and **SQL Server 2022**, with **Microsoft Entra ID sign-in**, role-based access control (**Viewer / Analyst / Admin**), an **append-only audit log**, **CSV, PDF, and Word (.docx) exports**, and accessible design aligned with **Section 508**, the **North Carolina Digital Accessibility and Usability Standard**, and **WCAG 2.1 AA**.

---

## Core Capabilities

- **Interactive 100-County North Carolina Map & Accessible Table**
  - Geographically accurate choropleth map of all 100 NC counties colored by **FEMA National Risk Index (NRI)** composite scores, Social Vulnerability (SoVI), Community Resilience, or any of 10 individual hazards (`Hurricane`, `Riverine Flooding`, `Coastal Flooding`, `Severe Thunderstorm`, `Tornado`, `Wildfire`, `Winter Weather`, `Heat Wave`, `Drought`, `Landslide`).
  - Colorblind-safe sequential risk palette with zoom/reset controls, keyboard Tab/Enter navigation (`role="button"`, full `aria-label` summaries), and a 100% parity **Sortable Data Table** view.
- **County Hazard Mitigation Plans (`County Plan` Tab & Word `.docx` Export)**
  - Tracks each of the 100 counties' 5-year mitigation plans (`Draft`, `Under Review`, `Approved`), adoption and expiration dates, plan coordinator, and executive summary.
  - Automatically populates hazard profile sections from the county's FEMA risk profile and links mitigation actions directly from the Mitigation Project Tracker.
  - One-click **Export plan to Word** (`GET /api/exports/counties/{fips}/plan.docx`) generating a structured WordprocessingML `.docx` document.
- **County Risk Profile, Side-by-Side Comparison & Statewide Analytics**
  - Click or press `Enter` on any county to inspect composite risk, Expected Annual Loss (EAL), all 10 hazard breakdowns, county mitigation projects, and **986 real OpenFEMA disaster declaration records** across North Carolina.
  - **Compare Counties:** Side-by-side comparison of up to 3 NC counties across executive metrics and a 10-hazard score/EAL matrix.
  - **Analytics:** Regional breakdowns (`Coastal Plain`, `Piedmont`, `Mountains`), clickable Top 10 highest-risk counties, OpenFEMA incident type totals, mitigation funding by program, and a `2018-2026` disaster declaration timeline.
- **Microsoft Sign-In & Role-Based Access Control (RBAC)**
  - **Microsoft Entra ID (MSAL + `Microsoft.Identity.Web` 4.19.0)** JWT authentication in production.
  - **Development Persona Switcher** (`Auth:EnableDevBypass=true` in Development only; strictly rejected in Production) for instant role verification:
    - `Viewer`: Read-only access to the 100-county map, county plans, county comparison, analytics, mitigation tracker, and CSV/PDF/Word exports.
    - `Analyst`: Viewer permissions + update county mitigation plans, create/edit mitigation projects, and inspect/export the append-only audit log.
    - `Admin`: Full permissions + delete mitigation projects and manage user role assignments.
- **Append-Only Audit Log**
  - Application-enforced append-only audit trail recording sign-ins, county plan updates, mitigation project changes, role assignments, and CSV/PDF/Word exports.
- **CSV, PDF & Word Exports**
  - UTF-8 BOM CSV exports with spreadsheet formula-prefix neutralization (`=`, `+`, `-`, `@`).
  - Executive **QuestPDF** reports (Statewide 100-County Report PDF with a 20-second single-flight cache invalidated on project mutations, plus Individual County Risk Profile PDF) and County Mitigation Plan **Word (.docx)** exports.

---

## Security & Accessibility Posture

- **Security:** Dependency scans (`dotnet list backend/HazardRiskExplorer.sln package --vulnerable --include-transitive` and `npm audit --omit=dev`) report **0** known vulnerabilities. With fail-closed production JWT auth (`Program.cs`), parameterized EF Core queries, `64 KB` write body caps, security headers in `web.config`, and CSV formula-injection neutralization, the build is designed to satisfy **OWASP ZAP**, dependency scanning, and **Acunetix** penetration-testing standards with zero Critical or High findings.
- **Accessibility:** Built for **Section 508**, the **North Carolina Digital Accessibility and Usability Standard**, and **WCAG 2.1 AA** (verified with `0` `@axe-core/playwright` violations across Sign-In, Map, County Drawer, Table, Mitigation Tracker, Audit Log, and Role Admin views; see [BENCHMARK-FINDINGS.md](BENCHMARK-FINDINGS.md)).

---

## Repository Layout

```text
05-hazard-mitigation-plan-tool/
├── HazardMitigationPlanTool.sln
├── src/
│   ├── Api/               # .NET 10 ASP.NET Core Web API + EF Core 10 + QuestPDF + Word (.docx)
│   └── Web/               # React 18 + TypeScript + Bootstrap 5.3.x + Vite + MSAL
├── db/init.sql            # SQL Server 2022 T-SQL DDL
├── data/seed/             # 100 NC counties GeoJSON + OpenFEMA + NRI seed builder
├── tests/
│   ├── Api.Tests/         # xUnit integration tests
│   └── Web.Tests/         # Vitest UI tests
├── deploy/
│   ├── iis/               # Windows Server 2022 + IIS deployment guide + web.config
│   └── docker/            # Api.Dockerfile + Web.Dockerfile + nginx.conf
└── BENCHMARK-FINDINGS.md  # Baseline and post-fix load, security, and a11y benchmarks
```

---

## Quick Start (Local Development & Docker)

### Option 1: Full Stack with Docker (SQL Server 2022 + .NET 10 + React 18)

```bash
cp .env.example .env
docker compose up --build
```

- Web UI: `http://localhost:5173`
- API Health: `http://localhost:5080/api/health`
- SQL Server 2022: `localhost:1433` (schema also available in `db/init.sql`)

### Option 2: Local Development (Zero-Config SQLite Dev Fallback or Local SQL Server)

1. **Start Backend (.NET 10 API)**
   ```bash
   dotnet test HazardMitigationPlanTool.sln
   dotnet run --project src/Api/HazardRiskExplorer.Api.csproj --urls http://localhost:5080
   ```
   *(Uses `appsettings.Development.json` with `Database:Provider=Sqlite` and `Auth:EnableDevBypass=true` by default; switch `Database:Provider` to `SqlServer` and set `ConnectionStrings:DefaultConnection` via `dotnet user-secrets` to target SQL Server 2022.)*

2. **Start Frontend (React 18 + Bootstrap 5.3.x + Vite)**
   ```bash
   cd src/Web
   npm install
   npm test
   npm run dev
   ```

---

## On-Premises Deployment (Windows Server 2022 & IIS)

The State hosts on premises; to deploy without Docker or SQLite:

1. **Prerequisites on Windows Server 2022:**
   - Install the **.NET 10.0 ASP.NET Core Hosting Bundle** (registers `AspNetCoreModuleV2` in IIS).
   - Ensure **SQL Server 2022** is reachable and run `db/init.sql` to provision the `HazardRiskExplorer` database (or grant schema permissions for EF Core).
2. **Publish Backend & Frontend:**
   ```powershell
   cd frontend
   npm ci
   npm run build
   # Copy frontend/dist/* to your IIS site or backend/wwwroot/

   cd ..\backend\src\HazardRiskExplorer.Api
   dotnet publish -c Release -o C:\inetpub\hazard-risk-explorer
   ```
   The included `web.config` configures `AspNetCoreModuleV2` with `hostingModel="inprocess"`, `ASPNETCORE_ENVIRONMENT=Production`, and baseline security headers (`X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`).
3. **Configure IIS App Pool & Environment:**
   - Create an IIS Application Pool with **.NET CLR version = No Managed Code** and **Integrated** pipeline mode.
   - Configure production settings via Machine/IIS AppPool environment variables or `appsettings.Production.json` (outside source control):
     - `Database__Provider=SqlServer`
     - `ConnectionStrings__DefaultConnection=Server=<SQL2022_HOST>;Database=HazardRiskExplorer;...` (Integrated Security or SQL login)
     - `AzureAd__TenantId=<TENANT_ID>`, `AzureAd__ClientId=<API_CLIENT_ID>`, `AzureAd__Audience=api://<API_CLIENT_ID>`
     - Keep `Auth__EnableDevBypass=false` (never enable dev bypass in Production; `Program.cs` enforces `!IsDevelopment()`).

---

*Capability demo.*
