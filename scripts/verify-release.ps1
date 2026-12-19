$ErrorActionPreference = 'Stop'
$logPath = Join-Path (Get-Location) 'release-verification.log'
$transcriptStarted = $false

function Invoke-Checked {
  param([string]$Command, [string[]]$Arguments)
  Write-Host "`n> $Command $($Arguments -join ' ')" -ForegroundColor Cyan
  & $Command @Arguments
  if ($LASTEXITCODE -ne 0) {
    throw "Command failed with exit code ${LASTEXITCODE}: $Command $($Arguments -join ' ')"
  }
}

try {
  Start-Transcript -Path $logPath -Append | Out-Null
  $transcriptStarted = $true
  Write-Host 'TAINA Knowledge Map — release verification' -ForegroundColor Yellow
  $nodeText = (& node --version).Trim().TrimStart('v')
  $nodeVersion = [version]$nodeText
  Write-Host "Node: v$nodeText"
  Write-Host "npm:  $(& npm --version)"
  if ($nodeVersion -lt [version]'22.6.0') {
    throw "Node.js 22.6.0 or newer is required; detected v$nodeText. Install a current LTS release and rerun this script."
  }

  if (-not (Test-Path 'package-lock.json')) {
    throw 'package-lock.json is required. Restore the committed lockfile; do not regenerate versions on a release check.'
  }

  # Release verification must be reproducible: install strictly from the
  # committed lockfile. Do not run `npm install ...@latest` here — that mutates
  # package.json/package-lock.json and defeats the pinned versions.
  Invoke-Checked 'npm' @('ci', '--no-audit', '--no-fund')
  Invoke-Checked 'npx' @('playwright', 'install', 'chromium')
  Invoke-Checked 'npm' @('audit', '--audit-level=high')
  Invoke-Checked 'npm' @('run', 'build')
  Invoke-Checked 'npm' @('run', 'test:unit')
  Invoke-Checked 'npm' @('test')

  Write-Host "`nPASS: lockfile clean install, audit (high), production build, unit tests, and Chromium E2E completed." -ForegroundColor Green
  Write-Host 'Keep package.json and package-lock.json together. Use npm ci for future reproducible installs.'
  exit 0
}
finally {
  if ($transcriptStarted) {
    Stop-Transcript | Out-Null
  }
}
