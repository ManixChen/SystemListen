@echo off
echo ========================================
echo    SystemListen 构建脚本（带时间戳）
echo ========================================
echo.

echo [1/4] 清理旧的构建文件（保留最新5个）...
call npm run clean:builds
if %errorlevel% neq 0 (
    echo 警告: 清理旧文件时出现问题，继续构建...
)

echo.
echo [2/4] 构建前端和主进程...
call npm run build
if %errorlevel% neq 0 (
    echo 构建失败！
    pause
    exit /b 1
)

echo.
echo [3/4] 重新构建 native 模块...
call npm rebuild
if %errorlevel% neq 0 (
    echo 警告: native 模块重建失败，继续尝试打包...
)

echo.
echo [4/4] 打包成 EXE（带时间戳）...
REM 设置环境变量，强制从源码编译 native 模块
set ELECTRON_SKIP_BINARY_DOWNLOAD=1
set npm_config_build_from_source=true
call npm run build:timestamp
if %errorlevel% neq 0 (
    echo 打包失败！
    pause
    exit /b 1
)

echo.
echo ========================================
echo [完成] 构建完成！
echo EXE 文件位置: release\ 目录
echo 文件名格式: SystemListen-1.0.0-YYYYMMDDHHmmss-x64.exe
echo ========================================
echo.
pause
