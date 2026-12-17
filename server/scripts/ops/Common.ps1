$ErrorActionPreference = 'Stop'
$folder = Join-Path $env:LOCALAPPDATA 'Plakoro\beta'
$state = Join-Path $folder 'running.json'
$entry = Join-Path $PSScriptRoot 'host.js'

function Get-BetaProcess {
    if (!(Test-Path -LiteralPath $state)) { return }
    $record = Get-Content -Raw -LiteralPath $state | ConvertFrom-Json
    $process = Get-CimInstance Win32_Process -Filter ("ProcessId=" + [int]$record.pid)
    if (!$process -or $process.Name -ne 'node.exe' -or !$process.CommandLine.Contains($entry) -or $record.nonce -notmatch '^[a-f0-9-]{36}$') {
        throw 'Registro obsoleto o proceso distinto. Verificar manualmente sin finalizar procesos.'
    }
    return $record
}
function Test-BetaHealth($origin) {
    if (!$origin) { return $false }
    try {
        $reply = Invoke-RestMethod "$origin/api/health" -TimeoutSec 8 -MaximumRedirection 0
        return ($reply.estado -eq 'OK' -and $reply.baseDatos -eq 'Conectada')
    } catch { return $false }
}
function Invoke-BetaNode([bool]$check, [switch]$Offline) {
    $info = New-Object System.Diagnostics.ProcessStartInfo
    $info.FileName = (Get-Command node.exe).Source
    $info.Arguments = '"' + $entry + '"'
    if ($check) { $info.Arguments += ' check' }
    elseif ($Offline) { $info.Arguments += ' offline' }
    $info.RedirectStandardError = $true
    $info.RedirectStandardOutput = $true
    $info.UseShellExecute = $false
    $info.CreateNoWindow = $true
    $info.WindowStyle = 'Hidden'
    $info.WorkingDirectory = $folder
    $info.EnvironmentVariables.Clear()
    foreach ($k in 'SystemRoot','LOCALAPPDATA','TEMP','TMP','USERPROFILE') {
        $info.EnvironmentVariables[$k] = [Environment]::GetEnvironmentVariable($k)
    }
    $child = [Diagnostics.Process]::Start($info)
    if (!$check) {
        $child.BeginErrorReadLine()
        $child.BeginOutputReadLine()
        return $child
    }
    if (!$child.WaitForExit(15000) -or $child.ExitCode -ne 0) { return $false }
    $script:activeGames = [int]$child.StandardOutput.ReadToEnd().Trim()
    return $true
}

