@echo off
echo 正在清理 release 目录...

REM 尝试关闭可能正在运行的 SystemListen 进程
taskkill /F /IM SystemListen.exe 2>nul
timeout /t 2 /nobreak >nul

REM 删除 release 目录
if exist "release\win-unpacked" (
    echo 删除 win-unpacked 目录...
    rmdir /s /q "release\win-unpacked" 2>nul
)

if exist "release\*.exe" (
    echo 删除旧的 exe 文件...
    del /f /q "release\*.exe" 2>nul
)

if exist "release\*.blockmap" (
    echo 删除旧的 blockmap 文件...
    del /f /q "release\*.blockmap" 2>nul
)

echo 清理完成！
pause

