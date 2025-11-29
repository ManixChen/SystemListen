@echo off
echo 测试运行编译后的应用...
echo.

cd release\win-unpacked
echo 当前目录: %CD%
echo.

if exist SystemListen.exe (
    echo 找到 SystemListen.exe
    echo.
    echo 运行应用（查看控制台输出）...
    echo.
    SystemListen.exe
    echo.
    echo 应用已退出，退出代码: %ERRORLEVEL%
) else (
    echo 错误: 找不到 SystemListen.exe
    echo 请先运行 npm run pack 进行打包
)

echo.
pause

