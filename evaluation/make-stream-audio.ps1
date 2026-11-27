$ErrorActionPreference='Stop'
$projectRoot=[IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..'))
$fixtureRoot=Join-Path $projectRoot 'review/global-ai-2026/stream-fixtures'
$fixtureCases=(Get-Content -LiteralPath (Join-Path $fixtureRoot 'manifest.json') -Raw | ConvertFrom-Json).cases
Add-Type -AssemblyName System.Speech
$speechSynth=New-Object System.Speech.Synthesis.SpeechSynthesizer
foreach($case in $fixtureCases){
  if($case.audio -and $case.id -ne 'intent-zh'){
    $speechSynth.SetOutputToWaveFile((Join-Path $fixtureRoot $case.audio));$speechSynth.Speak([string]$case.text);$speechSynth.SetOutputToNull()
  }
}
$speechSynth.Dispose()
# Use an already installed local zh-TW voice; no registry writes or new downloads.
$voiceToken=New-Object -ComObject SAPI.SpObjectToken
$voiceToken.SetId('HKEY_LOCAL_MACHINE\SOFTWARE\Microsoft\Speech_OneCore\Voices\Tokens\MSTTS_V110_zhTW_HanhanM')
$mandarinVoice=New-Object -ComObject SAPI.SpVoice
$mandarinVoice.Voice=$voiceToken
$speechFile=New-Object -ComObject SAPI.SpFileStream
$speechFile.Open((Join-Path $fixtureRoot 'intent-zh.wav'),3,$false)
$mandarinVoice.AudioOutputStream=$speechFile
$mandarinVoice.Speak([string]($fixtureCases | Where-Object id -eq 'intent-zh').text) | Out-Null
$speechFile.Close()
Write-Output 'Generated local synthetic English and zh-TW test speech. No human voice recording.'
