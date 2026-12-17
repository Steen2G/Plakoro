. "$PSScriptRoot\Common.ps1"
$r = Get-BetaProcess
$valid = $r.url -match '^https://[a-z0-9-]+\.trycloudflare\.com$'
$database = Invoke-BetaNode $true
[pscustomobject]@{
 Backend=$r.pid
 Puerto=3001
 MySQL=$database
 PartidasActivas=$activeGames
 SaludLocal=($r.pid -and (Test-BetaHealth 'http://127.0.0.1:3001'))
 Cloudflared=$r.tunnel
 SaludHTTPS=($valid -and (Test-BetaHealth $r.url))
 URL=$(if ($valid) { "$($r.url)/juego/" })
}
