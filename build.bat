@echo off
echo 开始构建 SystemListen...
echo.

echo [1/3] 构建前端和主进程...
call npm run build
if %errorlevel% neq 0 (
    echo 构建失败！
    pause
    exit /b 1
)

echo.
echo [2/3] 重新构建 native 模块...
call npm rebuild
if %errorlevel% neq 0 (
    echo 警告: native 模块重建失败，继续尝试打包...
)

echo.
echo [3/3] 打包成 EXE...
REM 设置环境变量，强制从源码编译 native 模块
set ELECTRON_SKIP_BINARY_DOWNLOAD=1
set npm_config_build_from_source=true
call npm run pack
if %errorlevel% neq 0 (
    echo 打包失败！
    pause
    exit /b 1
)

echo.
echo [完成] 构建完成！
echo EXE 文件位置: release\ 目录
echo.
pause
