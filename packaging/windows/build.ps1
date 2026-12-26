#requires -Version 7.4
[CmdletBinding()]
param(
  [Parameter(Mandatory)][string]$OutputDirectory,
  [Parameter(Mandatory)][ValidatePattern('^[\p{L}\d][\p{L}\d ._-]*$')][string]$Version,
  [string]$NodeArchive
)
$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'
$nodeVersion = 'v24.24.0'
$nodeFolder = "node-$nodeVersion-win-x64"
# nodejs.org/dist/v24.24.0/SHASUMS256.txt 中的 Windows x64 ZIP 校验值
$expected = '97cde0e6f2bfc44422cdb37ea507ca06f257b8bd70852ee532d44684e46561fc'
$name = 'ZJU-HSATNWNU-2027'
$out = [IO.Directory]::CreateDirectory([IO.Path]::GetFullPath($OutputDirectory, $PWD.Path)).FullName
$zip = Join-Path $out "$name-Windows-x64.zip"
if (Test-Path -LiteralPath $zip) { throw "输出目录中已存在 $zip" }
$work = [IO.Directory]::CreateTempSubdirectory('zju-release-').FullName
$site = Join-Path $work "bundle/$name"
$runtime = [IO.Directory]::CreateDirectory("$site/runtime").FullName
$revision = git -C $PSScriptRoot rev-parse HEAD
if ($LASTEXITCODE -ne 0) { throw '请在 Git 仓库中运行' }
try {
  if (!$NodeArchive) {
    $NodeArchive = "$work/node.zip"
    Invoke-WebRequest "https://nodejs.org/dist/$nodeVersion/$nodeFolder.zip" -OutFile $NodeArchive -MaximumRetryCount 2 -TimeoutSec 180
  }
  if ((Get-FileHash -LiteralPath $NodeArchive -Algorithm SHA256).Hash -ne $expected) { throw 'Node.js ZIP 校验失败' }
  $dist = [IO.Compression.ZipFile]::OpenRead((Resolve-Path -LiteralPath $NodeArchive).Path)
  try {
    foreach ($file in 'node.exe','LICENSE') {
      [IO.Compression.ZipFileExtensions]::ExtractToFile($dist.GetEntry("$nodeFolder/$file"), "$runtime/$file")
    }
  } finally { $dist.Dispose() }

  # 仅从同一提交提取运行文件和启动器模板。构建脚本、配置与开发文档不进入程序包。
  $files = @(
    '*.mjs', 'data/*.json', 'public/*.html', 'public/robots.txt', 'public/*.css', 'public/*.js', 'public/*.mjs',
    'public/art/qizhen.png', 'public/art/*.svg', 'public/art/*.webp', 'public/photos/*.webp',
    'public/fonts/*.woff2', 'public/fonts/OFL-*.txt'
  ) | ForEach-Object { ":(top,glob)$_" }
  git -C "$PSScriptRoot/../.." archive --format=zip --prefix=app/ "--output=$work/app.zip" $revision -- @files
  if ($LASTEXITCODE -ne 0) { throw '源码导出失败' }
  [IO.Compression.ZipFile]::ExtractToDirectory("$work/app.zip", $site)
  $unsafe = Get-ChildItem "$site/app" -Recurse -File -Force | Where-Object {
    $_.Name -match '^(?:\.env(?:\..*)?|API key\.txt|.*\.(key|pem|p12|pfx))$'
  }
  if ($unsafe) { throw '发现不应公开的配置文件，停止打包' }

  git -C $PSScriptRoot archive --format=zip "--output=$work/templates.zip" $revision -- launch.mjs start.cmd.in guide.txt.in
  if ($LASTEXITCODE -ne 0) { throw '启动器导出失败' }
  $templates = "$work/templates"
  [IO.Compression.ZipFile]::ExtractToDirectory("$work/templates.zip", $templates)
  Copy-Item -LiteralPath "$templates/launch.mjs" -Destination "$site/launch.mjs"
  [IO.File]::WriteAllText("$site/app/.env.example", "ENABLE_AI=0`r`nENABLE_SEARCH=0`r`nDEEPSEEK_API_KEY=`r`n")
  [IO.File]::WriteAllText("$site/version.txt", $Version)
  $cmd = [IO.File]::ReadAllText("$templates/start.cmd.in").ReplaceLineEndings("`r`n")
  [IO.File]::WriteAllText("$site/启动招生问答.cmd", $cmd)
  $guide = [IO.File]::ReadAllText("$templates/guide.txt.in").ReplaceLineEndings("`r`n")
  $guide = $guide.Replace('@VERSION@',$Version).Replace('@REVISION@',$revision).Replace('@NODE@',$nodeVersion)
  [IO.File]::WriteAllText("$site/使用说明.txt", $guide, [Text.UTF8Encoding]::new($true))

  [IO.Compression.ZipFile]::CreateFromDirectory("$work/bundle", "$work/portable.zip", [IO.Compression.CompressionLevel]::Optimal, $false, [Text.Encoding]::UTF8)
  [IO.Compression.ZipFile]::ExtractToDirectory("$work/portable.zip", "$work/解压 目录")
  $check = "$work/解压 目录/$name"
  if (!(Test-Path -LiteralPath "$check/启动招生问答.cmd")) { throw '缺少启动文件' }
  & "$check/runtime/node.exe" "$check/launch.mjs" --check
  if ($LASTEXITCODE -ne 0) { throw '免安装包启动检查失败' }
  [IO.File]::Copy("$work/portable.zip", $zip)
  $hash = (Get-FileHash -LiteralPath $zip -Algorithm SHA256).Hash.ToLowerInvariant()
  [IO.File]::WriteAllText("$zip.sha256", "$hash  $name-Windows-x64.zip`n")
  Write-Host "$zip  SHA-256 $hash"
} finally {
  $temp = [IO.Path]::GetFullPath([IO.Path]::GetTempPath()).TrimEnd([IO.Path]::DirectorySeparatorChar)
  $resolved = (Resolve-Path -LiteralPath $work).Path
  if ((Split-Path $resolved -Parent) -eq $temp -and (Split-Path $resolved -Leaf) -match '^zju-release-[\w.-]+$') {
    Remove-Item -LiteralPath $resolved -Recurse -Force
  }
}
