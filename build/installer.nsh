; 卸载时需要管理员密码验证
!macro customUnInit
  ; 显示密码输入对话框
  !system "powershell -Command $\"$password = Read-Host -AsSecureString '请输入管理员密码以卸载 SystemListen'; $BSTR = [System.Runtime.InteropServices.Marshal]::SecureStringToBSTR($password); $plainPassword = [System.Runtime.InteropServices.Marshal]::PtrToStringAuto($BSTR); Write-Output $plainPassword$\" > %TEMP%\uninstall_password.txt"
  
  ; 验证密码（这里需要根据实际需求实现密码验证逻辑）
  ; 注意：这是一个示例，实际使用时需要连接到后端验证密码
  
  ; 如果验证失败，取消卸载
  ; Abort
!macroend

; 防止卸载（可选，如果需要完全禁止卸载）
; !macro customUnInit
;   MessageBox MB_YESNO "确定要卸载 SystemListen 吗？卸载需要管理员权限。" IDYES continue
;   Abort
;   continue:
; !macroend

