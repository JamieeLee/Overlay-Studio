; Update-only customization for the pinned electron-builder NSIS assisted installer.
; A manually launched installer keeps its existing installation choices and Finish page.
!ifndef BUILD_UNINSTALLER
!define STUDIO_UPDATE_ICON "${__FILEDIR__}\icon.ico"
Var StudioSplashIcon
!macro customInstallMode
  ${if} ${isUpdated}
  ${andIf} ${isForceRun}
    ; initMultiUser has already selected the installed scope from the registry.
    ${if} $installMode == "all"
      StrCpy $isForceMachineInstall "1"
    ${else}
      StrCpy $isForceCurrentInstall "1"
    ${endIf}
  ${endIf}
!macroend

; Update-only splash: keep the existing NSIS progress control and its
; installation messages; do not simulate progress or change manual setup.
!macro customPageAfterChangeDir
  !define MUI_PAGE_CUSTOMFUNCTION_SHOW StudioUpdateProgressShow
  Function StudioUpdateProgressShow
    ${if} ${isUpdated}
    ${andIf} ${isForceRun}
    ${andIfNot} ${Silent}
      Call StudioUpdateSplash
    ${endIf}
  FunctionEnd
!macroend

Function StudioUpdateSplash
  StrCmp $StudioSplashIcon "" 0 splashDone
  Push $0
  Push $1
  Push $2
  Push $3
  Push $4
  Push $5
  Push $6
  Push $7
  Push $8
  Push $9
  Push $R0
  Push $R1
  Push $R2
  Push $R3
  Push $R4
  Push $R5
  Push $R6
  ; Locate the live InstallFiles page and native progress bar first.
  FindWindow $1 "#32770" "" $HWNDPARENT
  StrCmp $1 0 splashRestore
  GetDlgItem $0 $1 1004
  StrCmp $0 0 splashRestore
  System::Call '*(i,i,i,i) p.r2'
  System::Call 'user32::GetWindowRect(p r0,p r2)i.r3'
  StrCmp $3 0 splashFree
  System::Call '*$2(i.r3,i.r4,i.r5,i.r6)'
  IntOp $6 $6 - $4
  IntCmp $6 4 splashFree splashFree 0
  ; Size relative to the real progress bar, preserving the current DPI.
  IntOp $7 $6 * 3
  IntOp $8 $6 * 3
  IntOp $8 $8 / 4
  IntOp $R0 $8 * 3
  ; Use the existing outer width, with a compact row height.
  System::Call 'user32::GetWindowRect(p $HWNDPARENT,p r2)i.r3'
  StrCmp $3 0 splashFree
  System::Call '*$2(i.r3,i.r4,i.r5,i.r11)'
  IntOp $R2 $5 - $3
  IntOp $R6 $R1 - $4
  IntCmp $R2 120 splashFree splashFree 0
  IntCmp $R6 60 splashFree splashFree 0
  IntOp $R3 $7 + $8
  IntOp $R3 $R3 + $8
  IntOp $5 $R2 - $7
  IntOp $5 $5 - $R0
  IntCmp $5 40 splashFree splashFree 0
  InitPluginsDir
  File "/oname=$PLUGINSDIR\studio-update.ico" "${STUDIO_UPDATE_ICON}"
  ; Load at the native splash size. If loading fails, keep standard setup UI.
  System::Call 'user32::LoadImageW(p 0,w "$PLUGINSDIR\studio-update.ico",i 1,i r7,i r7,i 0x10)p.r9'
  StrCmp $9 0 splashFree
  System::Call 'user32::CreateWindowExW(i 0,w "STATIC",w "",i 0x50000003,i r8,i r8,i r7,i r7,p r1,p 0,p 0,p 0)p.r11'
  StrCmp $R1 0 splashDeleteIcon
  SendMessage $R1 0x0170 $9 0
  ; Keep the normal installer layout until the outer window has been
  ; successfully resized. On failure restore its original styles and size.
  System::Call 'user32::GetWindowLongW(p $HWNDPARENT,i -16)i.r14'
  System::Call 'user32::GetWindowLongW(p $HWNDPARENT,i -20)i.r15'
  IntOp $4 $R4 & 0xFF30FFFF
  System::Call 'user32::SetWindowLongW(p $HWNDPARENT,i -16,i r4)'
  IntOp $4 $R5 & 0xFFFDFCFE
  System::Call 'user32::SetWindowLongW(p $HWNDPARENT,i -20,i r4)'
  System::Call 'user32::SetWindowPos(p $HWNDPARENT,p 0,i 0,i 0,i r12,i r13,i 0x76)i.r3'
  StrCmp $3 0 splashFallback
  System::Call 'user32::GetClientRect(p $HWNDPARENT,p r2)i.r3'
  StrCmp $3 0 splashFallback
  System::Call '*$2(i,i,i.r3,i.r4)'
  IntOp $3 $3 - $R2
  IntCmp $3 -8 splashCheckHeight splashFallback splashCheckHeight
 splashCheckHeight:
  IntOp $4 $4 - $R3
  IntCmp $4 -8 splashCommit splashFallback splashCommit
 splashCommit:
  StrCpy $StudioSplashIcon $R1
  ; Hide every direct wizard child except the active page, including
  ; the header, icon, separator, Back/Next/Cancel and branding controls.
  System::Call 'user32::GetWindow(p $HWNDPARENT,i 5)p.r4'
 splashParentLoop:
  StrCmp $4 0 splashPageChildren
  StrCmp $4 $1 splashNextParent
  ShowWindow $4 0
 splashNextParent:
  System::Call 'user32::GetWindow(p r4,i 2)p.r4'
  Goto splashParentLoop
 splashPageChildren:
  System::Call 'user32::GetWindow(p r1,i 5)p.r4'
 splashPageLoop:
  StrCmp $4 0 splashLayout
  StrCmp $4 $0 splashNextPage
  StrCmp $4 $StudioSplashIcon splashNextPage
  ShowWindow $4 0
 splashNextPage:
  System::Call 'user32::GetWindow(p r4,i 2)p.r4'
  Goto splashPageLoop
 splashLayout:
  SetCtlColors $HWNDPARENT F5F4FA 1C1B28
  SetCtlColors $1 F5F4FA 1C1B28
  SetCtlColors $StudioSplashIcon F5F4FA 1C1B28
  System::Call 'uxtheme::SetWindowTheme(p r0,w " ",w " ")'
  SendMessage $0 0x409 0 0x00D4EBA1
  SendMessage $0 0x2001 0 0x00434334
  SendMessage $HWNDPARENT 0x000C 0 "STR:Updating Ad Overlay Studio"
  ; The active page covers the entire client area, including the old header.
  System::Call 'user32::SetWindowPos(p r1,p 0,i 0,i 0,i r12,i r13,i 0x50)'
  IntOp $3 $7 + $8
  IntOp $3 $3 + $8
  IntOp $4 $7 - $6
  IntOp $4 $4 / 2
  IntOp $4 $4 + $8
  System::Call 'user32::SetWindowPos(p r0,p 0,i r3,i r4,i r5,i r6,i 0x50)'
  System::Call 'user32::SetWindowPos(p $StudioSplashIcon,p 0,i r8,i r8,i r7,i r7,i 0x50)'
  ShowWindow $1 5
  ShowWindow $0 5
  ShowWindow $StudioSplashIcon 5
  ShowWindow $HWNDPARENT 5
  System::Call 'user32::RedrawWindow(p $HWNDPARENT,p 0,p 0,i 0x185)'
  Goto splashFree
 splashFallback:
  System::Call 'user32::SetWindowLongW(p $HWNDPARENT,i -16,i r14)'
  System::Call 'user32::SetWindowLongW(p $HWNDPARENT,i -20,i r15)'
  System::Call 'user32::SetWindowPos(p $HWNDPARENT,p 0,i 0,i 0,i r12,i r16,i 0x76)'
  System::Call 'user32::DestroyWindow(p r11)'
  ShowWindow $HWNDPARENT 5
 splashDeleteIcon:
  System::Call 'user32::DestroyIcon(p r9)'
 splashFree:
  System::Free $2
 splashRestore:
  Pop $R6
  Pop $R5
  Pop $R4
  Pop $R3
  Pop $R2
  Pop $R1
  Pop $R0
  Pop $9
  Pop $8
  Pop $7
  Pop $6
  Pop $5
  Pop $4
  Pop $3
  Pop $2
  Pop $1
  Pop $0
 splashDone:
FunctionEnd

!macro customInstall
  ; Called after the files, registry and shortcuts have been installed.
  ; Leave silent and ordinary manual installation behavior unchanged.
  ${if} ${isUpdated}
  ${andIf} ${isForceRun}
  ${andIfNot} ${Silent}
    ; Launch under the original desktop user, just like electron-builder's
    ; StartApp macro. Do not re-enter the assisted installer Finish page.
    ${StdUtils.ExecShellAsUser} $0 "$launchLink" "open" "--updated"
    HideWindow
    !insertmacro quitSuccess
  ${endIf}
!macroend
!endif
