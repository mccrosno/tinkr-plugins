# Lavender Synthwave: Tinkr runs this in each new PowerShell terminal, before the first
# prompt, while index.js has it registered.
& (Join-Path $PSScriptRoot 'fetch.ps1') -Force
