$ErrorActionPreference = 'Stop'
$projectRoot = [IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..'))
$outputDir = Join-Path $projectRoot 'dist'
New-Item -ItemType Directory -Force -Path $outputDir | Out-Null
$allowed = @('src','public','extension','native','tests','scripts','docs','evaluation','package.json','package-lock.json','.env.example','.gitignore','README.md','README.zh-TW.md','LICENSE','SPEC.md','開啟驗收版.cmd','開啟直播錄影驗收.cmd','啟動免費本機版.cmd','安裝免費模型.cmd')
$paths = $allowed | ForEach-Object { Join-Path $projectRoot $_ }
foreach ($file in $paths) { if (-not (Test-Path -LiteralPath $file)) { throw "Missing required package file: $file" } }
$version = (Get-Content -LiteralPath (Join-Path $projectRoot 'package.json') -Raw | ConvertFrom-Json).version
$archiveName = "catchup-local-v$version-source.zip"
$zip = Join-Path $outputDir $archiveName
Compress-Archive -LiteralPath $paths -DestinationPath $zip -Force
$hash = (Get-FileHash -LiteralPath $zip -Algorithm SHA256).Hash
Set-Content -LiteralPath (Join-Path $outputDir "SHA256-v$version.txt") -Value "$hash  $archiveName" -Encoding ascii
Write-Output $zip
Write-Output $hash
