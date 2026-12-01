# Lavender Synthwave: the fetch screen printed when a Tinkr terminal opens.
# startup.ps1 runs this with -Force; index.js decides when (the theme is on and the
# "Fetch screen" setting is too). Run it with -Force yourself to try changes.
# Without -Force it does nothing, so the profile line that version 1.0 needed can't
# print it a second time. That line can be deleted.
# Colors are the terminal's numbered colors, so they follow the theme's palette.
# Keep this file plain ASCII: Windows PowerShell 5.1 misreads other characters.
param([switch]$Force)

if (-not $Force) { return }

try {
    # index.js passes the palette's name along.
    $palette = $env:LAVENDER_SYNTHWAVE_PALETTE
    if (-not $palette) { $palette = 'Lavender Dusk' }

    # Each row of the art: a color number, then the picture. The stand-in characters are
    # swapped for block and line characters below.
    $art = @(
        @(93, '       __######__'),
        @(93, '    _##############_'),
        @(95, '  _##################_'),
        @(95, '  ####################'),
        @(35, '  ^^^^^^^^^^^^^^^^^^^^'),
        @(35, '  ____________________'),
        @(34, '   ^^^^^^^^^^^^^^^^^^'),
        @(34, '    ________________'),
        @(34, '      ^^^^^^^^^^^^'),
        @(95, '========================'),
        @(34, '    /    /  |  \    \'),
        @(34, '---/----/---+---\----\--'),
        @(34, '  /    /    |    \    \')
    )
    $glyphs = @{
        '_' = 0x2584; '^' = 0x2580; '#' = 0x2588; '=' = 0x2501
        '/' = 0x2571; '\' = 0x2572; '|' = 0x2503; '-' = 0x2500; '+' = 0x2542
    }

    # Facts about the machine, from sources that answer quickly. A row that fails is left out.
    $info = [ordered]@{}
    try {
        $windows = Get-ItemProperty 'HKLM:\SOFTWARE\Microsoft\Windows NT\CurrentVersion'
        $name = $windows.ProductName
        # The registry still says "Windows 10" on Windows 11.
        if ([int]$windows.CurrentBuildNumber -ge 22000) { $name = $name -replace 'Windows 10', 'Windows 11' }
        $info['OS'] = "$name $($windows.DisplayVersion)"
        $info['Kernel'] = "NT 10.0.$($windows.CurrentBuildNumber).$($windows.UBR)"
    } catch { }
    try {
        $up = [TimeSpan]::FromSeconds([Diagnostics.Stopwatch]::GetTimestamp() / [Diagnostics.Stopwatch]::Frequency)
        $info['Uptime'] = '{0}d {1}h {2}m' -f $up.Days, $up.Hours, $up.Minutes
    } catch { }
    $info['Shell'] = "PowerShell $($PSVersionTable.PSVersion.Major).$($PSVersionTable.PSVersion.Minor)"
    try {
        $cpu = (Get-ItemProperty 'HKLM:\HARDWARE\DESCRIPTION\System\CentralProcessor\0').ProcessorNameString
        $info['CPU'] = ($cpu -replace '\((R|TM)\)', '' -replace '\s+', ' ').Trim()
    } catch { }
    try {
        Add-Type -AssemblyName Microsoft.VisualBasic
        $memory = New-Object Microsoft.VisualBasic.Devices.ComputerInfo
        $used = $memory.TotalPhysicalMemory - $memory.AvailablePhysicalMemory
        $info['Memory'] = '{0:N1} / {1:N1} GB' -f ($used / 1GB), ($memory.TotalPhysicalMemory / 1GB)
    } catch { }
    try {
        $disk = New-Object IO.DriveInfo $env:SystemDrive
        $info['Disk'] = '{0:N0} / {1:N0} GB ({2})' -f (($disk.TotalSize - $disk.TotalFreeSpace) / 1GB), ($disk.TotalSize / 1GB), $env:SystemDrive
    } catch { }
    $info['Folder'] = (Get-Location).Path
    if (Get-Command git -ErrorAction SilentlyContinue) {
        $branch = git branch --show-current 2>$null
        if ($branch) { $info['Branch'] = "$branch" }
    }
    $info['Theme'] = "Lavender Synthwave ($palette)"

    $e = [char]27
    $width = $Host.UI.RawUI.WindowSize.Width
    if (-not $width) { $width = 100 }
    # A narrow terminal gets the facts without the picture.
    $showArt = $width -ge 60
    $artWidth = if ($showArt) { 28 } else { 0 }

    $title = "$($env:USERNAME)@$($env:COMPUTERNAME)".ToLower()
    $lines = @("$e[1;95m$title$e[0m", "$e[90m$('-' * $title.Length)$e[0m")
    foreach ($label in $info.Keys) {
        $value = "$($info[$label])"
        # Cut long values rather than wrap them into the picture.
        $room = [Math]::Max(8, $width - $artWidth - $label.Length - 3)
        if ($value.Length -gt $room) { $value = $value.Substring(0, $room - 3) + '...' }
        $lines += "$e[1;34m${label}:$e[0m $value"
    }
    $lines += ''
    foreach ($first in 40, 100) {
        $lines += (-join (0..7 | ForEach-Object { "$e[$($first + $_)m   " })) + "$e[0m"
    }

    Write-Host ''
    $count = if ($showArt) { [Math]::Max($art.Count, $lines.Count) } else { $lines.Count }
    for ($i = 0; $i -lt $count; $i++) {
        $left = ''
        if ($showArt) {
            if ($i -lt $art.Count) {
                $picture = $art[$i][1].PadRight(24)
                foreach ($glyph in $glyphs.Keys) { $picture = $picture.Replace($glyph, [string][char]$glyphs[$glyph]) }
                $left = " $e[$($art[$i][0])m$picture$e[0m   "
            } else { $left = ' ' * $artWidth }
        }
        $right = if ($i -lt $lines.Count) { $lines[$i] } else { '' }
        Write-Host "$left$right"
    }
    Write-Host ''
} catch {
    # Never get in the way of the shell starting.
    Write-Host "Lavender Synthwave fetch: $($_.Exception.Message)"
}
