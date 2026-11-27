param([Parameter(Mandatory=$true)][string]$InputDirectory,[Parameter(Mandatory=$true)][string]$OutputZip)
$ErrorActionPreference = 'Stop'
Compress-Archive -LiteralPath $InputDirectory -DestinationPath $OutputZip -Force
