Unicode True
RequestExecutionLevel user
SilentInstall silent
Icon penny.ico
!ifdef DAILY
OutFile "build\Daily.exe"
!else
OutFile "build\Penny.exe"
!endif
Section
 SetOutPath "$EXEDIR"
!ifdef DAILY
 nsExec::Exec '"$EXEDIR\node.exe" --use-env-proxy local.mjs --daily'
!else
 nsExec::Exec '"$EXEDIR\node.exe" --use-env-proxy local.mjs --desktop'
!endif
 Pop $0
 StrCmp $0 0 done
!ifndef DAILY
 MessageBox MB_ICONSTOP "Penny could not open. Close other Penny windows, check Microsoft Edge and make sure port 3000 is free."
!endif
 SetErrorLevel 1
 done:
SectionEnd
