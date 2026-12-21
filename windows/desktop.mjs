import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {spawn,execFileSync} from 'node:child_process'

export function openWindow(origin,dir){
 const edge=['ProgramFiles(x86)','ProgramFiles','LOCALAPPDATA'].map(k=>join(process.env[k]||'','Microsoft/Edge/Application/msedge.exe')).find(existsSync)
 if(!edge)throw Error('Microsoft Edge is required.')
 const child=spawn(edge,['--app='+origin,'--user-data-dir='+join(dir,'EdgeProfile'),'--no-first-run','--disable-background-mode'],{stdio:'ignore'})
 child.once('exit',()=>process.exit())
}
export function protect(value,decode=false){
 const code="$ErrorActionPreference='Stop';Add-Type -AssemblyName System.Security;$v=[Console]::ReadLine();"+
 (decode?'$b=[Convert]::FromBase64String($v);$p=[Security.Cryptography.ProtectedData]::Unprotect($b,$null,[Security.Cryptography.DataProtectionScope]::CurrentUser);[Console]::Write([Text.Encoding]::UTF8.GetString($p))':
 '$b=[Text.Encoding]::UTF8.GetBytes($v);$p=[Security.Cryptography.ProtectedData]::Protect($b,$null,[Security.Cryptography.DataProtectionScope]::CurrentUser);[Console]::Write([Convert]::ToBase64String($p))')
 return execFileSync(join(process.env.SystemRoot,'System32/WindowsPowerShell/v1.0/powershell.exe'),['-NoProfile','-NonInteractive','-Command',code],{input:value+'\n',encoding:'utf8',windowsHide:true,timeout:15000}).trim()
}
