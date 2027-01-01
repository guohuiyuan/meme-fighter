param([Parameter(Mandatory=$true)][string] $Font)
$ErrorActionPreference = 'Stop'
New-Item -ItemType Directory -Force .cache | Out-Null
$source = (Get-ChildItem -Path src,platform/douyin/scenes -Filter '*.js' -Recurse | Get-Content -Raw -Encoding utf8) -join ''
$source += '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz%?!./· ×-'
$source += Get-Content -Raw -Encoding utf8 platform/bilibili/pk.js
Set-Content .cache/chars.txt $source -NoNewline -Encoding utf8
pyftsubset $Font --text-file=.cache/chars.txt --output-file=assets/font.ttf --no-hinting --layout-features='*'
if ($LASTEXITCODE) {throw 'Font subsetting failed'}
