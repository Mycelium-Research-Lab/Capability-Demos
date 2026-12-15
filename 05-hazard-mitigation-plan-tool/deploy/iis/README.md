# Windows Server 2022 & IIS On-Premises Deployment Guide

> Capability demo.

## Prerequisites
1. Windows Server 2022 with IIS (`Web-Server`) and URL Rewrite module installed.
2. **.NET 10.0 ASP.NET Core Hosting Bundle** (registers `AspNetCoreModuleV2` in IIS).
3. **SQL Server 2022** instance accessible from the IIS host (initialize schema with `../../db/init.sql`).

## Publish & Configure
```powershell
# 1. Build React 18 + Bootstrap 5.3 UI
cd ..\..\src\Web
npm ci
npm run build
# Copy dist\* into C:\inetpub\hazard-mitigation-plan-tool\wwwroot\

# 2. Publish .NET 10 API
cd ..\Api
dotnet publish -c Release -o C:\inetpub\hazard-mitigation-plan-tool

# 3. Copy IIS web.config
Copy-Item ..\..\deploy\iis\web.config C:\inetpub\hazard-mitigation-plan-tool\web.config -Force
```

## IIS Application Pool & Environment Settings
- **Application Pool:** `.NET CLR version = No Managed Code`, `Pipeline mode = Integrated`.
- Set environment variables on the IIS site/pool (or `appsettings.Production.json` outside Git):
  - `ASPNETCORE_ENVIRONMENT=Production`
  - `Database__Provider=SqlServer`
  - `ConnectionStrings__DefaultConnection=Server=<SQL2022_HOST>;Database=HazardRiskExplorer;Integrated Security=True;TrustServerCertificate=True;Encrypt=True;`
  - `AzureAd__TenantId=<ENTRA_TENANT_ID>`
  - `AzureAd__ClientId=<API_CLIENT_ID>`
  - `AzureAd__Audience=api://<API_CLIENT_ID>`
  - `Auth__EnableDevBypass=false`
