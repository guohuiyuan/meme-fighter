param([string] $Zip='dist/douyin.zip',[string] $Name='douyin',[switch] $Cold,[string] $Actions="tests/actions.json")
$ErrorActionPreference = 'Stop'
$cli = if ($env:DY_CLI) { $env:DY_CLI } else { "$env:LOCALAPPDATA/Programs/douyin-interact-bridge-cli/douyin-interact-bridge-cli.exe" }
New-Item -ItemType Directory -Force reports | Out-Null
$options = if ($Cold) { '--scene','detail' } else { '--scene','feed','--actions',$Actions }
& $cli preview $Zip --no-open --port 0 --json --selftest-browser auto --evidence "reports/$Name" @options > "reports/$Name.json" 2> "reports/$Name.log"
$code=$LASTEXITCODE
$r=Get-Content "reports/$Name.json" -Raw | ConvertFrom-Json
$r.selftest | Select-Object startup,stability,round_trip,actions
$r.error
if ($code -ne 0 -or !$r.ok -or (!$Cold -and ($r.selftest.actions -ne 'passed' -or $r.selftest.round_trip -ne 'passed'))) { exit 1 }
