; 卸载时显示确认对话框
!macro customUnInit
  ; 显示确认对话框，提醒用户卸载需要管理员权限
  MessageBox MB_YESNO|MB_ICONQUESTION "确定要卸载 SystemListen 吗？$\n$\n注意：卸载需要管理员权限。$\n卸载后将删除所有应用数据。" IDYES continue
  Abort
  continue:
!macroend

; 注意：在 NSIS 构建时无法直接验证管理员密码
; 如果需要密码验证，建议：
; 1. 使用 Windows UAC 提示（通过 allowElevation: true 已启用）
; 2. 在应用内实现卸载保护功能
; 3. 使用 Windows 服务或系统级保护机制

