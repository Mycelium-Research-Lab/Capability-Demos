param(
    [string]$RepoName = "ncem-capability-demos",
    [string]$Org = "",
    [ValidateSet("private", "internal", "public")]
    [string]$Visibility = "private"
)

$ErrorActionPreference = "Stop"
$RepoRoot = Split-Path -Parent $PSScriptRoot
Set-Location $RepoRoot

git config --global http.sslBackend openssl
$env:SSL_CERT_FILE = "C:\Program Files\Git\mingw64\etc\ssl\certs\ca-bundle.crt"

gh auth status 2>$null
if ($LASTEXITCODE -ne 0) {
    gh auth login -h github.com -p https -w
    if ($LASTEXITCODE -ne 0) { throw "GitHub authentication failed." }
}

$target = if ([string]::IsNullOrWhiteSpace($Org)) { $RepoName } else { "$Org/$RepoName" }
$existingRemote = git remote get-url origin 2>$null
if ($existingRemote) {
    git push -u origin main
} else {
    gh repo create $target "--$Visibility" --source="$RepoRoot" --push
}
