param([switch]$LocalOnly)
. "$PSScriptRoot\Common.ps1"
if (Get-BetaProcess) { throw 'Beta ya iniciada' }
if ([Net.NetworkInformation.IPGlobalProperties]::GetIPGlobalProperties().GetActiveTcpListeners().Port -contains 3001) { throw 'Puerto ocupado' }
& "$PSScriptRoot\Setup-Beta.ps1"
$child = Invoke-BetaNode $false -Offline:$LocalOnly
$deadline = (Get-Date).AddSeconds(100)
while ((Get-Date) -lt $deadline) {
    Start-Sleep -Seconds 2
    if ($child.HasExited) { throw 'Fallo de arranque o salida de cloudflared' }
    $record = Get-BetaProcess
    if ($record.pid -ne $child.Id) { continue }
    if ($LocalOnly) { return 'http://127.0.0.1:3001/juego/' }
    if ($record.url -match '^https://[a-z0-9-]+\.trycloudflare\.com$' -and (Test-BetaHealth $record.url)) { return "$($record.url)/juego/" }
}
Add-Content -LiteralPath (Join-Path $folder 'operations.log') -Value ((Get-Date).ToUniversalTime().ToString('o') + ' SALUD_NO_CONFIRMADA') -Encoding ascii -ErrorAction SilentlyContinue
if ((Get-BetaProcess).pid -eq $child.Id) { & "$PSScriptRoot\Stop-Beta.ps1" }
throw 'Salud no confirmada. Revisar DNS y salida HTTPS/7844'
