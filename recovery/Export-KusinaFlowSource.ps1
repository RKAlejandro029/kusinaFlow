[CmdletBinding()]
param(
    [ValidateSet('current', 'before')][string]$Version = 'current',
    [string]$ManifestPath = (Join-Path $PSScriptRoot 'manifest.json')
)

$ErrorActionPreference = 'Stop'
$deploymentIds = @{
    current = 'dpl_H4nUg82k3SdSHgvogVnpp5V4yYT1'
    before  = 'dpl_7E5K3Ln5YsFhDACqWzzcxPhg5Mw1'
}
$teamId = 'team_eAXBQMOSvsIf9aULL9sDHrFd'
$manifest = Get-Content -LiteralPath $ManifestPath -Raw | ConvertFrom-Json
$entries = @($manifest | Where-Object { $_.version -eq $Version })
if ($entries.Count -ne 1 -or $entries[0].deploymentId -ne $deploymentIds[$Version]) {
    throw 'The manifest does not contain the expected KusinaFlow deployment.'
}
$snapshot = $entries[0]
$expectedCount = if ($Version -eq 'current') { 40 } else { 37 }
if (@($snapshot.files).Count -ne $expectedCount) { throw 'The source manifest is incomplete.' }

$parent = [System.IO.Path]::GetFullPath((Get-Location).ProviderPath)
$destination = Join-Path $parent ('KusinaFlow-' + $Version + '-' + [guid]::NewGuid().ToString('N').Substring(0, 8))
$archive = $destination + '.zip'
$prefix = $destination + [System.IO.Path]::DirectorySeparatorChar
$seen = @{}
foreach ($entry in $snapshot.files) {
    if ($entry.sha1 -notmatch '^[0-9a-f]{40}$' -or
        $entry.path -notmatch '^(?:(?:app|public|scripts|server)/[^\\:]+|package\.json|vercel\.json|tsconfig\.json|eslint\.config\.mjs|postcss\.config\.mjs)$' -or
        $entry.path -match '(^|/)\.{1,2}(/|$)|(^|/)\.env|//|[\x00-\x1F]' -or $seen.ContainsKey($entry.path)) {
        throw 'The source manifest contains an unexpected file.'
    }
    $target = [System.IO.Path]::GetFullPath((Join-Path $destination $entry.path))
    if (-not $target.StartsWith($prefix, [System.StringComparison]::OrdinalIgnoreCase)) {
        throw 'A source filename falls outside the recovery folder.'
    }
    $seen[$entry.path] = $target
}

$secureToken = Read-Host 'Enter your Vercel access token locally' -AsSecureString
if ($secureToken.Length -eq 0) { throw 'A Vercel access token is required.' }
$headers = $null
try {
    $credential = New-Object System.Net.NetworkCredential -ArgumentList 'vercel', $secureToken
    $headers = @{ Authorization = 'Bearer ' + $credential.Password }
    New-Item -ItemType Directory -Path $destination | Out-Null

    foreach ($entry in $snapshot.files) {
        $target = $seen[$entry.path]
        $directory = Split-Path -Parent $target
        New-Item -ItemType Directory -Force -Path $directory | Out-Null

        $existing = Join-Path (Join-Path $PSScriptRoot $Version) $entry.path
        if ((Test-Path -LiteralPath $existing -PathType Leaf) -and
            (Get-FileHash -LiteralPath $existing -Algorithm SHA1).Hash -eq $entry.sha1) {
            [System.IO.File]::Copy($existing, $target, $false)
        } else {
            $uri = 'https://api.vercel.com/v8/deployments/{0}/files/{1}?teamId={2}' -f $snapshot.deploymentId, $entry.sha1, $teamId
            $response = Invoke-RestMethod -Uri $uri -Method Get -Headers $headers
            if (-not ($response.data -is [string])) { throw "Vercel did not return source bytes for $($entry.path)." }
            [System.IO.File]::WriteAllBytes($target, [Convert]::FromBase64String($response.data))
        }
        if ((Get-FileHash -LiteralPath $target -Algorithm SHA1).Hash -ne $entry.sha1) {
            throw "Source checksum mismatch for $($entry.path)."
        }
        Write-Host "Verified $($entry.path)"
    }
    Compress-Archive -Path (Join-Path $destination '*') -DestinationPath $archive
    Write-Host "Verified source archive: $archive"
}
finally {
    if ($headers) { $headers.Clear() }
    $credential = $null
    $secureToken.Dispose()
}
