# Current Windows user only. Inspect first, then opt in explicitly.
[CmdletBinding(SupportsShouldProcess=$true)]
param(
    [ValidateSet('Status','Enable','Disable')][string]$Action='Status',
    [ValidatePattern('^(Default|Profile [0-9]+)$')][string]$Profile='Default'
)
$ErrorActionPreference='Stop'
$root=Split-Path -Parent $PSScriptRoot
$id=(Get-Content -LiteralPath (Join-Path $root 'Codex\id.txt') -Raw).Trim()
if ($id -cnotmatch '^[a-p]{32}$') { throw 'Invalid Blink extension ID.' }
$edge=@(
    if (${env:ProgramFiles(x86)}) { Join-Path ${env:ProgramFiles(x86)} 'Microsoft\Edge\Application\msedge.exe' }
    (Join-Path $env:ProgramFiles 'Microsoft\Edge\Application\msedge.exe')
    (Join-Path $env:LOCALAPPDATA 'Microsoft\Edge\Application\msedge.exe')
) | Where-Object { Test-Path -LiteralPath $_ -PathType Leaf } | Select-Object -First 1
$icon=Join-Path $root 'Edge\art\blink.ico'
$uri="chrome-extension://$id/login.html"
$arg='--profile-directory="'+$Profile+'" --app='+$uri
$startup=[Environment]::GetFolderPath('Startup')
if (!$startup) { throw 'Windows Startup folder unavailable.' }
$link=Join-Path $startup 'Blink · 一瞬.lnk'
$shell=New-Object -ComObject WScript.Shell
$exists=Test-Path -LiteralPath $link -PathType Leaf
$shortcut=$shell.CreateShortcut($link)
$matches=$exists -and $shortcut.TargetPath -eq $edge -and (
    $shortcut.Arguments -ceq $arg -or
    ($Profile -eq 'Default' -and $shortcut.Arguments -ceq ('--profile-directory=Default --app='+$uri))
)
$userData=Join-Path $env:LOCALAPPDATA 'Microsoft\Edge\User Data'
$seen=Test-Path -LiteralPath (Join-Path $userData "$Profile\Local Extension Settings\$id") -PathType Container
if ($Action -eq 'Status') {
    [pscustomobject]@{Profile=$Profile;LocalSettingsSeen=$seen;Shortcut=$link;Exists=$exists;TargetMatches=$matches}
    return
}
if ($exists -and !$matches) { throw 'Existing shortcut points elsewhere. Check the Edge profile and target before making changes.' }
if ($Action -eq 'Disable') {
    if ($matches -and $PSCmdlet.ShouldProcess($link,'Remove Blink startup shortcut')) {
        Remove-Item -LiteralPath $link
    }
    return
}
if (!$edge -or !(Test-Path -LiteralPath $icon) -or !(Test-Path -LiteralPath (Join-Path $root 'Edge\login.html'))) {
    throw 'Check Microsoft Edge and the extracted Blink folder.'
}
if (!$seen) { throw 'First load Blink in the chosen Edge profile, then open it with Alt+K.' }
if ($matches) { 'Blink startup shortcut already configured.'; return }
if ($PSCmdlet.ShouldProcess($link,'Create Blink startup shortcut')) {
    $shortcut.TargetPath=$edge
    $shortcut.Arguments=$arg
    $shortcut.Description='登录 Windows 后打开一瞬。点小猫或按 F8 展开。'
    $shortcut.WorkingDirectory=Split-Path -Parent $edge
    $shortcut.IconLocation=$icon+',0'
    $shortcut.WindowStyle=7
    $shortcut.Save()
    $check=$shell.CreateShortcut($link)
    if ($check.TargetPath -ne $edge -or $check.Arguments -cne $arg) { throw 'Please verify the shortcut in shell:startup.' }
    "Created $link"
}
