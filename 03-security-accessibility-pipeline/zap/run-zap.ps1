param(
    [string]$TargetUrl = "http://host.docker.internal:5173"
)

$ErrorActionPreference = "Stop"
$DemoRoot = Split-Path -Parent $PSScriptRoot
New-Item -ItemType Directory -Force -Path "$DemoRoot\reports" | Out-Null

docker run --rm `
    -v "${DemoRoot}:/zap/wrk/:rw" `
    ghcr.io/zaproxy/zaproxy:stable `
    zap-baseline.py -t $TargetUrl -c zap/zap-baseline.conf -r reports/zap-baseline-report.html
