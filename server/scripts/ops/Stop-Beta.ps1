. "$PSScriptRoot\Common.ps1"
$record = Get-BetaProcess
if (!$record) { Write-Output 'Beta detenida'; return }
$child = Get-Process -Id $record.pid
[IO.File]::WriteAllText((Join-Path $folder ('stop-' + $record.nonce)), '')
if (!$child.WaitForExit(30000) -or (Test-Path $state)) { throw 'Cierre no confirmado' }
Write-Output 'Beta detenida'
