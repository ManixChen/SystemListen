@echo off
echo 测试 exe 文件...
echo.

cd release\win-unpacked
echo 当前目录: %CD%
echo.

echo 检查 SystemListen.exe...
if exist SystemListen.exe (
    echo SystemListen.exe 存在
    echo.
    echo 尝试运行（查看错误信息）...
    SystemListen.exe
) else (
    echo SystemListen.exe 不存在！
)

echo.
pause

