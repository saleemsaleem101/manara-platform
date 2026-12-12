<#
.SYNOPSIS
    PostgreSQL Backup & Restore utility for Manara Platform (NFR-09).
.EXAMPLE
    .\scripts\backup_postgres.ps1 -Action backup
    .\scripts\backup_postgres.ps1 -Action restore -BackupFile .\backups\manarah_20261213_010000.dump
#>
[CmdletBinding()]
param(
    [ValidateSet("backup", "restore")]
    [string]$Action = "backup",
    [string]$BackupFile = "",
    [string]$OutputDir = "",
    [int]$KeepCount = 7,
    [switch]$DryRun
)

$ErrorActionPreference = "Stop"
$BackendDir = Split-Path -Parent $PSScriptRoot
$EnvFile = Join-Path $BackendDir ".env"

if (Test-Path $EnvFile) {
    Get-Content $EnvFile | ForEach-Object {
        $line = $_.Trim()
        if ($line -and -not $line.StartsWith("#") -and $line.Contains("=")) {
            $parts = $line -split "=", 2
            $k = $parts[0].Trim()
            $v = $parts[1].Trim().Trim('"').Trim("'")
            if (-not [Environment]::GetEnvironmentVariable($k)) {
                [Environment]::SetEnvironmentVariable($k, $v, "Process")
            }
        }
    }
}

if (-not $OutputDir) {
    $OutputDir = Join-Path $BackendDir "backups"
}

$DbUrl = [Environment]::GetEnvironmentVariable("DATABASE_URL")
$DbHost = if ([Environment]::GetEnvironmentVariable("DB_HOST")) { [Environment]::GetEnvironmentVariable("DB_HOST") } else { "localhost" }
$DbPort = if ([Environment]::GetEnvironmentVariable("DB_PORT")) { [Environment]::GetEnvironmentVariable("DB_PORT") } else { "5432" }
$DbName = if ([Environment]::GetEnvironmentVariable("DB_NAME")) { [Environment]::GetEnvironmentVariable("DB_NAME") } else { "manarah_db1" }
$DbUser = if ([Environment]::GetEnvironmentVariable("DB_USER")) { [Environment]::GetEnvironmentVariable("DB_USER") } else { "postgres" }
$DbPass = [Environment]::GetEnvironmentVariable("DB_PASSWORD")

if ($Action -eq "backup") {
    if (-not (Test-Path $OutputDir)) {
        New-Item -ItemType Directory -Path $OutputDir -Force | Out-Null
    }
    $Timestamp = Get-Date -Format "yyyyMMdd_HHmmss"
    $TargetFile = if ($BackupFile) { $BackupFile } else { Join-Path $OutputDir "manarah_$Timestamp.dump" }

    if ($DryRun) {
        $connDesc = if ($DbUrl) { "DATABASE_URL" } else { "$DbUser@${DbHost}:${DbPort}/$DbName" }
        Write-Output "[DRY-RUN] Would run pg_dump from $connDesc -> $TargetFile"
        exit 0
    }

    if (-not (Get-Command pg_dump -ErrorAction SilentlyContinue)) {
        throw "pg_dump tool was not found in PATH. Install PostgreSQL client tools."
    }

    try {
        if ($DbPass) { $env:PGPASSWORD = $DbPass }
        if ($DbUrl) {
            & pg_dump --format=custom --no-owner --no-privileges --dbname="$DbUrl" --file="$TargetFile"
        } else {
            & pg_dump --format=custom --no-owner --no-privileges -h $DbHost -p $DbPort -U $DbUser -d $DbName -f $TargetFile
        }
        if ($LASTEXITCODE -ne 0) {
            throw "pg_dump exited with code $LASTEXITCODE"
        }
    } finally {
        Remove-Item Env:PGPASSWORD -ErrorAction SilentlyContinue
    }

    # Retention policy: keep latest $KeepCount backups
    Get-ChildItem -Path $OutputDir -Filter "manarah_*.dump" |
        Sort-Object LastWriteTime -Descending |
        Select-Object -Skip $KeepCount |
        Remove-Item -Force -ErrorAction SilentlyContinue

    Write-Output "Backup created successfully: $TargetFile"
    exit 0
}

if ($Action -eq "restore") {
    if (-not $BackupFile) {
        throw "BackupFile is required for restore action."
    }
    if (-not $DryRun -and -not (Test-Path $BackupFile)) {
        throw "Backup file not found: $BackupFile"
    }
    if ($DryRun) {
        $connDesc = if ($DbUrl) { "DATABASE_URL" } else { "$DbUser@${DbHost}:${DbPort}/$DbName" }
        Write-Output "[DRY-RUN] Would run pg_restore $BackupFile -> $connDesc"
        exit 0
    }
    if (-not (Get-Command pg_restore -ErrorAction SilentlyContinue)) {
        throw "pg_restore tool was not found in PATH. Install PostgreSQL client tools."
    }

    try {
        if ($DbPass) { $env:PGPASSWORD = $DbPass }
        if ($DbUrl) {
            & pg_restore --clean --if-exists --no-owner --no-privileges --dbname="$DbUrl" "$BackupFile"
        } else {
            & pg_restore --clean --if-exists --no-owner --no-privileges -h $DbHost -p $DbPort -U $DbUser -d $DbName "$BackupFile"
        }
        if ($LASTEXITCODE -ne 0) {
            throw "pg_restore exited with code $LASTEXITCODE"
        }
    } finally {
        Remove-Item Env:PGPASSWORD -ErrorAction SilentlyContinue
    }

    Write-Output "Database restored successfully from: $BackupFile"
    exit 0
}
