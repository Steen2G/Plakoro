. "$PSScriptRoot\Common.ps1"
$cli = Join-Path $folder 'cloudflared.exe'
if (!(Test-Path $cli)) {
    curl.exe -fsSL https://github.com/cloudflare/cloudflared/releases/download/2026.12.1/cloudflared-windows-amd64.exe -o $cli
    if ($LASTEXITCODE) { throw 'Descarga fallida' }
}
if (!(Invoke-BetaNode $true)) { throw 'Revisar Node, dependencias, runtime.env, MySQL, permisos y hash de cloudflared' }
& $cli --version
'Beta verificada'
