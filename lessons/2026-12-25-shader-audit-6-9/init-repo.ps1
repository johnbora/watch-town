#Requires -Version 7
# One time: turns this folder into the lesson's git repository, with every
# step tag and the solutions branch, from repo.bundle.
$ErrorActionPreference = 'Stop'
Set-Location $PSScriptRoot
if (Test-Path .git) { Write-Host 'Already a git repository: nothing to do.'; exit 0 }
git init -q -b main
git fetch -q --update-head-ok repo.bundle 'refs/heads/*:refs/heads/*' 'refs/tags/*:refs/tags/*'
# The files here are main's: line the index up with them, then restore any
# file the copy left out.
git reset -q
git checkout -- .
Add-Content .git/info/exclude "repo.bundle`ninit-repo.ps1"
git status --short --branch
git tag --list 'step-*'
