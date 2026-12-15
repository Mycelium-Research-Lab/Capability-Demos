param(
    [string]$Password = "HazardRisk2022!StrongPwd"
)

$ErrorActionPreference = "Stop"
$RepoRoot = Split-Path -Parent $PSScriptRoot
Set-Location $RepoRoot

if (-not (Get-Command docker -ErrorAction SilentlyContinue)) {
    throw "Docker is not installed. Run: winget install Docker.DockerDesktop"
}

$env:MSSQL_SA_PASSWORD = $Password
docker compose up -d sqlserver

$ready = $false
for ($i = 0; $i -lt 30; $i++) {
    $status = docker inspect --format="{{.State.Health.Status}}" hre-sqlserver-2022 2>$null
    if ($status -eq "healthy") { $ready = $true; break }
    Start-Sleep -Seconds 2
}

if (-not $ready) {
    throw "SQL Server 2022 container did not become healthy in time."
}

Get-Content "$RepoRoot\05-hazard-mitigation-plan-tool\db\init.sql" -Raw | docker exec -i hre-sqlserver-2022 /opt/mssql-tools18/bin/sqlcmd -S localhost -U sa -P $Password -C

Push-Location "$RepoRoot\05-hazard-mitigation-plan-tool\src\Api"
dotnet user-secrets init 2>$null | Out-Null
dotnet user-secrets set "Database:Provider" "SqlServer"
dotnet user-secrets set "ConnectionStrings:DefaultConnection" "Server=localhost,1433;Database=HazardRiskExplorer;User Id=sa;Password=$Password;TrustServerCertificate=True;Encrypt=True;"
Pop-Location

Write-Host "SQL Server 2022 configured for 05-hazard-mitigation-plan-tool." -ForegroundColor Green
