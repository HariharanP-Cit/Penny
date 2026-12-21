Unicode True
RequestExecutionLevel user
Name "Penny"
OutFile "..\Penny-Setup-x64.exe"
InstallDir "$LOCALAPPDATA\Programs\Penny"
Icon penny.ico
UninstallIcon penny.ico
SetCompressor zlib
!include "MUI2.nsh"
!include "x64.nsh"
!define MUI_ABORTWARNING
!define MUI_WELCOMEPAGE_TEXT "Install Penny for this Windows account. Microsoft Edge is required. Close Penny before updating.$\r$\n$\r$\nSetup adds a daily market update task at 07:30 local time. Your accounts and data stay in your Windows profile."
!insertmacro MUI_PAGE_WELCOME
!insertmacro MUI_PAGE_INSTFILES
!define MUI_FINISHPAGE_RUN "$INSTDIR\Penny.exe"
!insertmacro MUI_PAGE_FINISH
!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES
!insertmacro MUI_LANGUAGE "English"
Function .onInit
  System::Call 'kernel32::GetCurrentProcess() p.r0'
  System::Call 'kernel32::IsWow64Process(p r0, *i .r1)'
  StrCmp $1 1 +3
  MessageBox MB_ICONSTOP "Penny requires 64-bit Windows."
  Abort
FunctionEnd
Section
 SetOutPath "$INSTDIR"
 File /r "build\*"
 WriteUninstaller "$INSTDIR\Uninstall.exe"
 CreateShortcut "$DESKTOP\Penny.lnk" "$INSTDIR\Penny.exe"
 CreateShortcut "$SMPROGRAMS\Penny.lnk" "$INSTDIR\Penny.exe"
 WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\Penny" "DisplayName" "Penny"
 WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\Penny" "DisplayIcon" "$INSTDIR\Penny.exe"
 WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\Penny" "UninstallString" '"$INSTDIR\Uninstall.exe"'
 nsExec::Exec `"$SYSDIR\WindowsPowerShell\v1.0\powershell.exe" -NoProfile -NonInteractive -Command "Register-ScheduledTask -TaskName ('PennyDaily-' + [Security.Principal.WindowsIdentity]::GetCurrent().User.Value) -Action (New-ScheduledTaskAction -Execute (Join-Path (Get-Location) 'Daily.exe') -WorkingDirectory (Get-Location).Path) -Trigger (New-ScheduledTaskTrigger -Daily -At 07:30) -Settings (New-ScheduledTaskSettingsSet -StartWhenAvailable -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -ExecutionTimeLimit (New-TimeSpan -Minutes 20)) -Force -ErrorAction Stop"`
 Pop $0
 StrCmp $0 0 +2
 MessageBox MB_ICONEXCLAMATION "Windows could not register daily updates. Use Task Scheduler to run Daily.exe each day. Updates on launch remain enabled."
SectionEnd
Section "Uninstall"
 nsExec::Exec `"$SYSDIR\WindowsPowerShell\v1.0\powershell.exe" -NoProfile -NonInteractive -Command "Unregister-ScheduledTask -TaskName ('PennyDaily-' + [Security.Principal.WindowsIdentity]::GetCurrent().User.Value) -Confirm:$$false -ErrorAction Stop"`
 Pop $0
 StrCmp $0 0 +2
 MessageBox MB_ICONEXCLAMATION "Check Task Scheduler for a remaining PennyDaily task."
 Delete "$DESKTOP\Penny.lnk"
 Delete "$SMPROGRAMS\Penny.lnk"
 DeleteRegKey HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\Penny"
 Delete "$INSTDIR\Penny.exe"
 Delete "$INSTDIR\Daily.exe"
 Delete "$INSTDIR\node.exe"
 Delete "$INSTDIR\NODE-LICENSE.txt"
 Delete "$INSTDIR\local.mjs"
 Delete "$INSTDIR\Uninstall.exe"
 RMDir /r "$INSTDIR\.local-build"
 RMDir /r "$INSTDIR\windows"
 RMDir /r "$INSTDIR\drizzle"
 RMDir "$INSTDIR"
SectionEnd
