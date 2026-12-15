param(
    [string]$AppName = "NC Hazard Mitigation Plan Tool Demo",
    [string]$SpaRedirectUri = "http://localhost:5173"
)

$ErrorActionPreference = "Stop"
$RepoRoot = Split-Path -Parent $PSScriptRoot

if (-not (Get-Command az -ErrorAction SilentlyContinue)) {
    throw "Azure CLI (az) is not installed. Run: winget install Microsoft.AzureCLI"
}

az account show 2>$null | Out-Null
if ($LASTEXITCODE -ne 0) {
    az login
    if ($LASTEXITCODE -ne 0) { throw "Azure login failed." }
}

$tenantId = (az account show --query tenantId -o tsv).Trim()
$appId = (az ad app create `
    --display-name $AppName `
    --sign-in-audience AzureADMyOrg `
    --enable-id-token-issuance true `
    --query appId -o tsv).Trim()

$objectId = (az ad app show --id $appId --query id -o tsv).Trim()
$scopeId = [guid]::NewGuid().ToString()

$body = @{
    spa = @{ redirectUris = @($SpaRedirectUri) }
    identifierUris = @("api://$appId")
    api = @{
        requestedAccessTokenVersion = 2
        oauth2PermissionScopes = @(
            @{
                adminConsentDescription = "Access NC Hazard Mitigation Plan Tool Demo API"
                adminConsentDisplayName = "Access Hazard Risk API"
                id = $scopeId
                isEnabled = $true
                type = "User"
                userConsentDescription = "Allow the app to access Hazard Risk Explorer on your behalf"
                userConsentDisplayName = "Access Hazard Risk API"
                value = "Risk.Access"
            }
        )
    }
} | ConvertTo-Json -Depth 10

$tmpJson = Join-Path $env:TEMP "entra-app-patch.json"
$body | Set-Content -Path $tmpJson -Encoding UTF8
az rest --method PATCH --uri "https://graph.microsoft.com/v1.0/applications/$objectId" --headers "Content-Type=application/json" --body "@$tmpJson" | Out-Null
Remove-Item $tmpJson -Force -ErrorAction SilentlyContinue

$envLocalPath = "$RepoRoot\05-hazard-mitigation-plan-tool\src\Web\.env.local"
@"
VITE_API_BASE_URL=http://localhost:5080
VITE_AZURE_CLIENT_ID=$appId
VITE_AZURE_TENANT_ID=$tenantId
VITE_AZURE_API_SCOPE=api://$appId/Risk.Access
VITE_ENABLE_DEV_AUTH=true
"@ | Set-Content -Path $envLocalPath -Encoding UTF8

Push-Location "$RepoRoot\05-hazard-mitigation-plan-tool\src\Api"
dotnet user-secrets init 2>$null | Out-Null
dotnet user-secrets set "AzureAd:Instance" "https://login.microsoftonline.com/"
dotnet user-secrets set "AzureAd:TenantId" $tenantId
dotnet user-secrets set "AzureAd:ClientId" $appId
dotnet user-secrets set "AzureAd:Audience" "api://$appId"
Pop-Location

Write-Host "Microsoft Entra ID configured! TenantId=$tenantId ClientId=$appId" -ForegroundColor Green
