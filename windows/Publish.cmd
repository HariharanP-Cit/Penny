@echo off
setlocal
cd /d "%~dp0.."
set "REPO=HariharanP-Cit/Penny"
where gh >nul || goto fail
where git >nul || goto fail
gh auth status || goto fail
if not exist Penny-Setup-x64.exe goto fail
powershell -NoProfile -Command "if ((Get-FileHash 'Penny-Setup-x64.exe').Hash -ne (Get-Content SHA256SUMS.txt).Split(' ')[0]) {exit 1}" || goto fail
if not exist Penny.bundle goto fail
echo This publishes the prepared source and installer publicly to %REPO%.
choice /m "Publish now"
if errorlevel 2 exit /b
gh repo view %REPO% >nul 2>&1 || gh repo create %REPO% --public || goto fail
set "COPY=%TEMP%\PennyRelease-%RANDOM%-%RANDOM%"
git clone --branch main Penny.bundle "%COPY%" || goto fail
git -C "%COPY%" -c credential.helper= -c "credential.helper=!gh auth git-credential" push https://github.com/%REPO%.git main || goto fail
gh release create v1.0.0 Penny-Setup-x64.exe SHA256SUMS.txt --repo %REPO% --target main --title "Penny for Windows x64" --notes "Unsigned installer. Microsoft Edge required. See README for setup and testing limits." || goto fail
pause
exit /b 0
:fail
echo Check Git, GitHub CLI login, repository permissions, installer checksum and bundle location.
pause
exit /b 1
