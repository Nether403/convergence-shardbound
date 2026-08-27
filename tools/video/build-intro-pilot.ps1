$ErrorActionPreference = "Stop"

$root = Resolve-Path (Join-Path $PSScriptRoot "../..")
$videoRoot = Join-Path $root "public/assets/video"
$hybridSource = Join-Path $videoRoot "shardbound-intro-iona-heygen-source.mp4"
$portrait = Join-Path $root "public/assets/images/image.portrait.iona-7.webp"
$scene = Join-Path $root "public/assets/images/image.scene.falling-dragon.webp"
$voices = 1..4 | ForEach-Object {
  Join-Path $root "public/assets/audio/voices/audio.prologue.falling-dragon.$($_.ToString('000')).ogg"
}
$ambience = Join-Path $root "public/assets/audio/ambience/ambience-march.ogg"
$convergence = Join-Path $root "public/assets/audio/sfx/convergence.ogg"
$impact = Join-Path $root "public/assets/audio/sfx/impact.ogg"
$flicker = Join-Path $root "public/assets/audio/sfx/strain-flicker.ogg"

$required = @($scene, $hybridSource, $portrait, $ambience, $convergence, $impact, $flicker) + $voices
$missing = $required | Where-Object { -not (Test-Path -LiteralPath $_) }
if ($missing) { throw "Missing intro source assets: $($missing -join ', ')" }

New-Item -ItemType Directory -Path $videoRoot -Force | Out-Null

function Invoke-IntroBuild {
  param(
    [Parameter(Mandatory)] [string] $Insert,
    [Parameter(Mandatory)] [string] $Filter,
    [Parameter(Mandatory)] [string] $Output,
    [switch] $LoopInsert
  )

  $arguments = @("-hide_banner", "-loglevel", "error", "-y", "-loop", "1", "-framerate", "25", "-i", $scene)
  if ($LoopInsert) { $arguments += @("-loop", "1", "-framerate", "25") }
  $arguments += @(
    "-i", $Insert,
    "-i", $voices[0], "-i", $voices[1], "-i", $voices[2], "-i", $voices[3],
    "-stream_loop", "-1", "-i", $ambience,
    "-i", $convergence, "-i", $impact, "-i", $flicker,
    "-filter_complex_script", $Filter,
    "-map", "[video]", "-map", "[audio]",
    "-t", "25", "-r", "25",
    "-c:v", "libx264", "-preset", "medium", "-crf", "20", "-pix_fmt", "yuv420p",
    "-g", "25", "-keyint_min", "25", "-sc_threshold", "0", "-movflags", "+faststart",
    "-c:a", "aac", "-b:a", "192k", "-ac", "2",
    $Output
  )
  & ffmpeg @arguments
  if ($LASTEXITCODE -ne 0) { throw "FFmpeg intro build failed for $Output" }
}

$hybrid = Join-Path $videoRoot "shardbound-intro-pilot-hybrid.mp4"
$local = Join-Path $videoRoot "shardbound-intro-pilot-local.mp4"
Invoke-IntroBuild -Insert $hybridSource -Filter (Join-Path $PSScriptRoot "intro-hybrid.filter") -Output $hybrid
Invoke-IntroBuild -Insert $portrait -Filter (Join-Path $PSScriptRoot "intro-local.filter") -Output $local -LoopInsert

$voiceStem = Join-Path $videoRoot "shardbound-intro-pilot-voices.m4a"
& ffmpeg -hide_banner -loglevel error -y `
  -i $voices[0] -i $voices[1] -i $voices[2] -i $voices[3] `
  -filter_complex "[0:a]adelay=1200|1200[v1];[1:a]adelay=10850|10850[v2];[2:a]adelay=13800|13800[v3];[3:a]adelay=16950|16950[v4];[v1][v2][v3][v4]amix=inputs=4:duration=longest:normalize=0,alimiter=limit=0.92,atrim=duration=25,apad=whole_dur=25[a]" `
  -map "[a]" -t 25 -c:a aac -b:a 192k -ac 2 -ar 48000 $voiceStem
if ($LASTEXITCODE -ne 0) { throw "Voice stem build failed" }

$effectsStem = Join-Path $videoRoot "shardbound-intro-pilot-effects.m4a"
& ffmpeg -hide_banner -loglevel error -y `
  -i $convergence -i $impact -i $flicker `
  -filter_complex "[0:a]adelay=300|300,volume=0.28[surge];[1:a]adelay=16650|16650,volume=0.72[impact];[2:a]adelay=13550|13550,volume=0.32[flicker];[surge][impact][flicker]amix=inputs=3:duration=longest:normalize=0,alimiter=limit=0.92,atrim=duration=25,apad=whole_dur=25[a]" `
  -map "[a]" -t 25 -c:a aac -b:a 192k -ac 2 -ar 48000 $effectsStem
if ($LASTEXITCODE -ne 0) { throw "Effects stem build failed" }

$ambienceStem = Join-Path $videoRoot "shardbound-intro-pilot-ambience.m4a"
& ffmpeg -hide_banner -loglevel error -y `
  -stream_loop -1 -i $ambience `
  -filter_complex "[0:a]atrim=duration=25,afade=t=in:st=0:d=1,afade=t=out:st=22.8:d=2.2,apad=whole_dur=25[a]" `
  -map "[a]" -t 25 -c:a aac -b:a 192k -ac 2 -ar 48000 $ambienceStem
if ($LASTEXITCODE -ne 0) { throw "Ambience stem build failed" }

& ffmpeg -hide_banner -loglevel error -y -ss 6 -i $hybrid -frames:v 1 -c:v libwebp -quality 86 (Join-Path $videoRoot "shardbound-intro-pilot-poster.webp")
if ($LASTEXITCODE -ne 0) { throw "Poster extraction failed" }

foreach ($output in @($hybrid, $local, $voiceStem, $effectsStem, $ambienceStem)) {
  & ffprobe -v error -show_entries format=duration,size:stream=codec_name,width,height,sample_rate,channels -of json $output
  if ($LASTEXITCODE -ne 0) { throw "FFprobe failed for $output" }
}
