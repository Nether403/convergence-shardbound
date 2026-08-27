$ErrorActionPreference = "Stop"

$root = Resolve-Path (Join-Path $PSScriptRoot "../..")
$outputRoot = Join-Path $root "public/assets/video/interludes"
$tempRoot = Join-Path $root "artifacts/video-build"
New-Item -ItemType Directory -Path $outputRoot, $tempRoot -Force | Out-Null

$definitions = @(
  [pscustomobject]@{
    Slug = "nettle-debtless-seed"
    Title = "A Gift With No Teeth"
    Character = "NETTLE / DEBTLESS BEGINNING"
    Scene = "public/assets/images/image.portrait.nettle.webp"
    PortraitPlate = $true
    Portrait = "public/assets/images/image.portrait.nettle.webp"
    HeyGen = "public/assets/video/interludes/nettle-heygen-source.mp4"
    Duration = 26
    InsertStart = 6.0
    InsertDuration = 4.908
    InsertWidth = 400
    InsertHeight = 600
    InsertX = 55
    InsertY = 48
    Voices = @("001", "003", "004", "006")
    Delays = @(1200, 6000, 11400, 18300)
    Ambience = "public/assets/audio/ambience/ambience-briar.ogg"
    Effect = "public/assets/audio/sfx/law-debt.ogg"
    EffectDelay = 5700
    Captions = @(
      @("00:00:01.200", "00:00:05.607", "NARRATOR: Nettle has planted three black seeds in a crack where the Nexus has no soil."),
      @("00:00:06.000", "00:00:11.007", "NETTLE: The third has no memory. I thought it deserved a beginning without a debt."),
      @("00:00:11.400", "00:00:17.907", "NARRATOR: A pale shoot opens between her fingers. For once, nothing reaches out to collect a price."),
      @("00:00:18.300", "00:00:24.207", "NETTLE: Sit with me a moment, Anchor. You do not have to turn every kindness into a promise.")
    )
  },
  [pscustomobject]@{
    Slug = "iona-unarchived-minute"
    Title = "The Unarchived Minute"
    Character = "IONA-7 / MEMORY GAP"
    Scene = "public/assets/images/image.portrait.iona-7.webp"
    PortraitPlate = $true
    Portrait = "public/assets/images/image.portrait.iona-7.webp"
    HeyGen = "public/assets/video/interludes/iona-7-heygen-source.mp4"
    Duration = 24
    InsertStart = 7.8
    InsertDuration = 4.819
    InsertWidth = 400
    InsertHeight = 600
    InsertX = 430
    InsertY = 48
    Voices = @("001", "003", "004", "006")
    Delays = @(1200, 7800, 13100, 18300)
    Ambience = "public/assets/audio/ambience/ambience-helix.ogg"
    Effect = "public/assets/audio/sfx/law-observation.ogg"
    EffectDelay = 7500
    Captions = @(
      @("00:00:01.200", "00:00:07.407", "NARRATOR: Iona-7 has dismantled her memory relay and arranged its crystal leaves across the floor."),
      @("00:00:07.800", "00:00:12.707", "IONA-7: I used to call that corruption. Here, the gap answers when the Unmade speak."),
      @("00:00:13.100", "00:00:17.907", "NARRATOR: Static passes through the crystals like a breath trying not to become a voice."),
      @("00:00:18.300", "00:00:22.007", "IONA-7: Do not decide for me. Stay while I decide for myself.")
    )
  },
  [pscustomobject]@{
    Slug = "caldrin-open-oath"
    Title = "The Oath Left Open"
    Character = "CALDRIN VEY / UNFINISHED OATH"
    Scene = "public/assets/images/image.portrait.caldrin.webp"
    PortraitPlate = $true
    Portrait = "public/assets/images/image.portrait.caldrin.webp"
    HeyGen = "public/assets/video/interludes/caldrin-heygen-source.mp4"
    Duration = 27
    InsertStart = 8.7
    InsertDuration = 4.817
    InsertWidth = 300
    InsertHeight = 533
    InsertX = 914
    InsertY = 78
    Voices = @("001", "003", "004", "006")
    Delays = @(1200, 8700, 14000, 20900)
    Ambience = "public/assets/audio/ambience/ambience-march.ogg"
    Effect = "public/assets/audio/sfx/law-oath.ogg"
    EffectDelay = 8400
    Captions = @(
      @("00:00:01.200", "00:00:08.307", "NARRATOR: Caldrin kneels before an empty scabbard. A March oath glows along its leather in unfinished gold."),
      @("00:00:08.700", "00:00:13.607", "CALDRIN: Now I know some souls were born displaced. My oath has no place to put them."),
      @("00:00:14.000", "00:00:20.507", "NARRATOR: He draws one finger through the final line. The gold waits for a word he refuses to fake."),
      @("00:00:20.900", "00:00:24.807", "CALDRIN: Help me leave this oath open, Anchor, until the living have answered.")
    )
  }
)

function Write-Captions($definition) {
  $lines = @("WEBVTT", "")
  foreach ($caption in $definition.Captions) {
    $lines += "$($caption[0]) --> $($caption[1])"
    $lines += $caption[2]
    $lines += ""
  }
  [IO.File]::WriteAllLines((Join-Path $outputRoot "$($definition.Slug).en.vtt"), $lines)
}

function Build-Filter($definition, [bool] $local) {
  $duration = $definition.Duration
  $insertEnd = $definition.InsertStart + $definition.InsertDuration
  $insertWidth = $definition.InsertWidth
  $insertHeight = $definition.InsertHeight
  $frameWidth = $insertWidth + 24
  $frameHeight = $insertHeight + 24
  $labelY = $definition.InsertY + $frameHeight - 39
  $insert = if ($local) {
    "[1:v]scale=1024:1536,zoompan=z='min(1.035,1+0.00045*on)':x='(iw-iw/zoom)*0.5':y='(ih-ih/zoom)*0.42':d=1:s=$($insertWidth)x$($insertHeight):fps=25,trim=duration=$($definition.InsertDuration),setpts=PTS-STARTPTS"
  } else {
    "[1:v]trim=duration=$($definition.InsertDuration),setpts=PTS-STARTPTS,scale=$($insertWidth):$($insertHeight):force_original_aspect_ratio=increase,crop=$($insertWidth):$($insertHeight),setsar=1"
  }
  $voiceFilters = 0..3 | ForEach-Object { "[$($_ + 2):a]adelay=$($definition.Delays[$_])|$($definition.Delays[$_]),volume=1[v$($_ + 1)]" }
  $lastTitle = $duration - 1.6
  $base = if ($definition.PortraitPlate) {
    "[0:v]split[bgraw][fgraw];[bgraw]scale=1280:720:force_original_aspect_ratio=increase,crop=1280:720,boxblur=18:1[bg];[fgraw]scale=-1:720[fg];[bg][fg]overlay=x=(W-w)/2:y=0[plate];[plate]zoompan=z='min(1.045,1+0.00007*on)':x='(iw-iw/zoom)*0.5':y='(ih-ih/zoom)*0.42':d=1:s=1280x720:fps=25,trim=duration=$duration,setpts=PTS-STARTPTS"
  } else {
    "[0:v]scale=1280:720:force_original_aspect_ratio=increase,crop=1280:720,zoompan=z='min(1.07,1+0.00011*on)':x='(iw-iw/zoom)*0.52':y='(ih-ih/zoom)*0.42':d=1:s=1280x720:fps=25,trim=duration=$duration,setpts=PTS-STARTPTS"
  }
  return @"
$base,colorchannelmixer=rr=0.88:gg=0.86:bb=0.80,eq=contrast=1.035:saturation=0.86,fade=t=in:st=0:d=0.45,fade=t=out:st=$lastTitle`:d=0.45[base];
$insert,pad=$($frameWidth):$($frameHeight):12:12:color=0xe9e2cf,drawbox=x=0:y=0:w=iw:h=ih:color=0x171713:t=3,format=yuva420p,fade=t=in:st=0:d=0.2:alpha=1,fade=t=out:st=$($definition.InsertDuration - 0.25):d=0.2:alpha=1,setpts=PTS+$($definition.InsertStart)/TB[insert];
[base][insert]overlay=x=$($definition.InsertX):y=$($definition.InsertY):eof_action=pass:enable='between(t,$($definition.InsertStart),$insertEnd)'[composite];
[composite]drawbox=x=0:y=0:w=iw:h=ih:color=0x11100d@0.82:t=fill:enable='between(t,0,1)',drawbox=x=55:y=48:w=4:h=62:color=0xdc6349:t=fill:enable='between(t,0,1)',drawtext=fontfile='C\:/Windows/Fonts/consola.ttf':text='COMPANION RECORD / NEXUS INTERLUDE':x=76:y=50:fontsize=15:fontcolor=0x72b9b2:enable='between(t,0,1)',drawtext=fontfile='C\:/Windows/Fonts/georgia.ttf':text='$($definition.Title.ToUpper())':x=74:y=74:fontsize=38:fontcolor=0xf3eddc:enable='between(t,0,1)',drawbox=x=$($definition.InsertX):y=$labelY`:w=${frameWidth}:h=39:color=0x171713@0.9:t=fill:enable='between(t,$($definition.InsertStart),$insertEnd)',drawtext=fontfile='C\:/Windows/Fonts/consola.ttf':text='$($definition.Character)':x=$($definition.InsertX + 16):y=$($labelY + 13):fontsize=13:fontcolor=0x72b9b2:enable='between(t,$($definition.InsertStart),$insertEnd)',drawbox=x=0:y=0:w=iw:h=ih:color=0x11100d:t=fill:enable='between(t,$lastTitle,$duration)',drawtext=fontfile='C\:/Windows/Fonts/georgia.ttf':text='$($definition.Title.ToUpper())':x=(w-text_w)/2:y=310:fontsize=60:fontcolor=0xf3eddc:enable='between(t,$lastTitle,$duration)',drawtext=fontfile='C\:/Windows/Fonts/consola.ttf':text='RECORD RETAINED / CONSEQUENCE OPEN':x=(w-text_w)/2:y=385:fontsize=14:fontcolor=0x72b9b2:enable='between(t,$lastTitle,$duration)'[video];
$($voiceFilters -join ";");
[v1][v2][v3][v4]amix=inputs=4:duration=longest:normalize=0,alimiter=limit=0.92,atrim=duration=$duration,apad=whole_dur=$duration[voices];
[6:a]atrim=duration=$duration,volume=0.22,afade=t=in:st=0:d=0.8,afade=t=out:st=$($duration - 2):d=2[ambience];
[7:a]adelay=$($definition.EffectDelay)|$($definition.EffectDelay),volume=0.45,atrim=duration=$duration,apad=whole_dur=$duration[effects];
[voices][ambience][effects]amix=inputs=3:duration=longest:normalize=0,alimiter=limit=0.92,atrim=duration=$duration[audio]
"@
}

function Invoke-Master($definition, [bool] $local) {
  $filterPath = Join-Path $tempRoot "$($definition.Slug)-$(if ($local) {'local'} else {'hybrid'}).filter"
  [IO.File]::WriteAllText($filterPath, (Build-Filter $definition $local))
  $scene = Join-Path $root $definition.Scene
  $insert = Join-Path $root $(if ($local) { $definition.Portrait } else { $definition.HeyGen })
  $voiceFiles = $definition.Voices | ForEach-Object { Join-Path $root "public/assets/audio/voices/audio.hub.interlude-$($definition.Slug.Split('-')[0]).$_.ogg" }
  if ($definition.Slug.StartsWith("iona-")) { $voiceFiles = $definition.Voices | ForEach-Object { Join-Path $root "public/assets/audio/voices/audio.hub.interlude-iona-7.$_.ogg" } }
  if ($definition.Slug.StartsWith("caldrin-")) { $voiceFiles = $definition.Voices | ForEach-Object { Join-Path $root "public/assets/audio/voices/audio.hub.interlude-caldrin.$_.ogg" } }
  $arguments = @("-hide_banner", "-loglevel", "error", "-y", "-loop", "1", "-framerate", "25", "-i", $scene)
  if ($local) { $arguments += @("-loop", "1", "-framerate", "25") }
  $arguments += @("-i", $insert)
  foreach ($voice in $voiceFiles) { $arguments += @("-i", $voice) }
  $arguments += @(
    "-stream_loop", "-1", "-i", (Join-Path $root $definition.Ambience),
    "-i", (Join-Path $root $definition.Effect),
    "-filter_complex_script", $filterPath,
    "-map", "[video]", "-map", "[audio]", "-t", "$($definition.Duration)", "-r", "25",
    "-c:v", "libx264", "-preset", "medium", "-crf", "20", "-pix_fmt", "yuv420p",
    "-g", "25", "-keyint_min", "25", "-sc_threshold", "0", "-movflags", "+faststart",
    "-c:a", "aac", "-b:a", "192k", "-ac", "2",
    (Join-Path $outputRoot "$($definition.Slug)-$(if ($local) {'local'} else {'hybrid'}).mp4")
  )
  & ffmpeg @arguments
  if ($LASTEXITCODE -ne 0) { throw "Master build failed for $($definition.Slug)" }
}

function Invoke-Stems($definition) {
  $characterSlug = $definition.Slug.Split('-')[0]
  $voiceFiles = $definition.Voices | ForEach-Object { Join-Path $root "public/assets/audio/voices/audio.hub.interlude-$characterSlug.$_.ogg" }
  if ($characterSlug -eq "iona") { $voiceFiles = $definition.Voices | ForEach-Object { Join-Path $root "public/assets/audio/voices/audio.hub.interlude-iona-7.$_.ogg" } }
  $voiceArgs = @("-hide_banner", "-loglevel", "error", "-y")
  foreach ($voice in $voiceFiles) { $voiceArgs += @("-i", $voice) }
  $voiceParts = 0..3 | ForEach-Object { "[$($_):a]adelay=$($definition.Delays[$_])|$($definition.Delays[$_])[v$($_ + 1)]" }
  $voiceFilter = "$($voiceParts -join ';');[v1][v2][v3][v4]amix=inputs=4:duration=longest:normalize=0,alimiter=limit=0.92,atrim=duration=$($definition.Duration),apad=whole_dur=$($definition.Duration)[a]"
  $voiceArgs += @("-filter_complex", $voiceFilter, "-map", "[a]", "-t", "$($definition.Duration)", "-c:a", "aac", "-b:a", "192k", "-ac", "2", "-ar", "48000", (Join-Path $outputRoot "$($definition.Slug)-voices.m4a"))
  & ffmpeg @voiceArgs
  if ($LASTEXITCODE -ne 0) { throw "Voice stem failed for $($definition.Slug)" }

  & ffmpeg -hide_banner -loglevel error -y -i (Join-Path $root $definition.Effect) -filter_complex "[0:a]adelay=$($definition.EffectDelay)|$($definition.EffectDelay),volume=0.45,atrim=duration=$($definition.Duration),apad=whole_dur=$($definition.Duration)[a]" -map "[a]" -t $definition.Duration -c:a aac -b:a 192k -ac 2 -ar 48000 (Join-Path $outputRoot "$($definition.Slug)-effects.m4a")
  if ($LASTEXITCODE -ne 0) { throw "Effects stem failed for $($definition.Slug)" }
  & ffmpeg -hide_banner -loglevel error -y -stream_loop -1 -i (Join-Path $root $definition.Ambience) -filter_complex "[0:a]atrim=duration=$($definition.Duration),afade=t=in:st=0:d=0.8,afade=t=out:st=$($definition.Duration - 2):d=2,apad=whole_dur=$($definition.Duration)[a]" -map "[a]" -t $definition.Duration -c:a aac -b:a 192k -ac 2 -ar 48000 (Join-Path $outputRoot "$($definition.Slug)-ambience.m4a")
  if ($LASTEXITCODE -ne 0) { throw "Ambience stem failed for $($definition.Slug)" }
}

foreach ($definition in $definitions) {
  Write-Captions $definition
  Invoke-Master $definition $false
  Invoke-Master $definition $true
  Invoke-Stems $definition
  & ffmpeg -hide_banner -loglevel error -y -ss 3 -i (Join-Path $outputRoot "$($definition.Slug)-hybrid.mp4") -frames:v 1 -c:v libwebp -quality 86 (Join-Path $outputRoot "$($definition.Slug)-poster.webp")
  if ($LASTEXITCODE -ne 0) { throw "Poster failed for $($definition.Slug)" }
}

Write-Output "Built $($definitions.Count) companion interlude cutscene sets."
