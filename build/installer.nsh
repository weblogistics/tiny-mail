; Registers Tiny Mail with Windows as a mail app, so it's offered under
; Settings > Apps > Default apps for mailto: links. Included automatically by
; electron-builder. SHCTX is HKCU or HKLM to match the chosen install mode.

!define MAIL_CLIENT_KEY "Software\Clients\Mail\${PRODUCT_NAME}"
!define MAILTO_PROGID "TinyMail.Url.mailto"

!macro customInstall
  WriteRegStr SHCTX "Software\Classes\${MAILTO_PROGID}" "" "URL:MailTo Protocol"
  WriteRegStr SHCTX "Software\Classes\${MAILTO_PROGID}" "URL Protocol" ""
  WriteRegStr SHCTX "Software\Classes\${MAILTO_PROGID}\DefaultIcon" "" "$INSTDIR\${APP_EXECUTABLE_FILENAME},0"
  WriteRegStr SHCTX "Software\Classes\${MAILTO_PROGID}\shell\open\command" "" '"$INSTDIR\${APP_EXECUTABLE_FILENAME}" "%1"'

  WriteRegStr SHCTX "${MAIL_CLIENT_KEY}" "" "${PRODUCT_NAME}"
  WriteRegStr SHCTX "${MAIL_CLIENT_KEY}\DefaultIcon" "" "$INSTDIR\${APP_EXECUTABLE_FILENAME},0"
  WriteRegStr SHCTX "${MAIL_CLIENT_KEY}\shell\open\command" "" '"$INSTDIR\${APP_EXECUTABLE_FILENAME}"'
  WriteRegStr SHCTX "${MAIL_CLIENT_KEY}\Capabilities" "ApplicationName" "${PRODUCT_NAME}"
  WriteRegStr SHCTX "${MAIL_CLIENT_KEY}\Capabilities" "ApplicationDescription" "Send and receive email with ${PRODUCT_NAME}"
  WriteRegStr SHCTX "${MAIL_CLIENT_KEY}\Capabilities" "ApplicationIcon" "$INSTDIR\${APP_EXECUTABLE_FILENAME},0"
  WriteRegStr SHCTX "${MAIL_CLIENT_KEY}\Capabilities\URLAssociations" "mailto" "${MAILTO_PROGID}"
  WriteRegStr SHCTX "Software\RegisteredApplications" "${PRODUCT_NAME}" "${MAIL_CLIENT_KEY}\Capabilities"

  ; SHCNE_ASSOCCHANGED, so Windows picks this up without signing out.
  System::Call 'shell32::SHChangeNotify(i 0x08000000, i 0, p 0, p 0)'
!macroend

!macro customUnInstall
  DeleteRegValue SHCTX "Software\RegisteredApplications" "${PRODUCT_NAME}"
  DeleteRegKey SHCTX "${MAIL_CLIENT_KEY}"
  DeleteRegKey SHCTX "Software\Classes\${MAILTO_PROGID}"
  System::Call 'shell32::SHChangeNotify(i 0x08000000, i 0, p 0, p 0)'
!macroend
