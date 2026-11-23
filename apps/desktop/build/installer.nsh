!define NESVO_PROTOCOL_KEY "Software\Classes\nesvo"
!define NESVO_PROTOCOL_COMMAND '"$INSTDIR\${APP_EXECUTABLE_FILENAME}" "%1"'

!macro customInit
  ReadRegStr $0 HKCU "${INSTALL_REGISTRY_KEY}" InstallLocation
  ${If} $0 == "$LocalAppData\Programs\@nesvodesktop"
  ${AndIf} $INSTDIR == $0
    ${IfNot} ${FileExists} "$INSTDIR\${UNINSTALL_FILENAME}"
    ${AndIf} ${FileExists} "$INSTDIR\${APP_EXECUTABLE_FILENAME}"
      MessageBox MB_OK|MB_ICONSTOP "Nesvo could not find the previous uninstaller. Reinstall your previous version, then run this installer again." /SD IDOK
      SetErrorLevel 2
      Quit
    ${EndIf}
    StrCpy $INSTDIR "$LocalAppData\Programs\${APP_FILENAME}"
  ${EndIf}
!macroend

!macro customInstall
  WriteRegStr SHELL_CONTEXT "${NESVO_PROTOCOL_KEY}" "" "URL:${PRODUCT_NAME}"
  WriteRegStr SHELL_CONTEXT "${NESVO_PROTOCOL_KEY}" "URL Protocol" ""
  WriteRegStr SHELL_CONTEXT "${NESVO_PROTOCOL_KEY}\DefaultIcon" "" '"$appExe",0'
  WriteRegStr SHELL_CONTEXT "${NESVO_PROTOCOL_KEY}\shell\open\command" "" '${NESVO_PROTOCOL_COMMAND}'
!macroend

!macro customUnInstall
  ReadRegStr $0 SHELL_CONTEXT "${NESVO_PROTOCOL_KEY}\shell\open\command" ""
  ${If} $0 == '${NESVO_PROTOCOL_COMMAND}'
  ${AndIfNot} ${isUpdated}
    DeleteRegKey SHELL_CONTEXT "${NESVO_PROTOCOL_KEY}"
  ${EndIf}
!macroend
