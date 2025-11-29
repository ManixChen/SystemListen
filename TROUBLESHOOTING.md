# 故障排查指南

## 编译后无法运行的问题

### 1. 查看错误信息

**方法一：命令行运行**
```bash
cd release\win-unpacked
SystemListen.exe
```
查看控制台输出的错误信息。

**方法二：使用测试脚本**
```bash
test-run.bat
```

### 2. 常见错误及解决方案

#### 错误：sql.js 文件找不到

**症状**：控制台显示 "Failed to load sql.js file" 或类似错误

**解决方案**：
1. 检查 `release/win-unpacked/resources/app.asar.unpacked/node_modules/sql.js/dist/` 是否存在
2. 确保 `package.json` 中的 `asarUnpack` 包含 `node_modules/sql.js/**/*`

#### 错误：数据库初始化失败

**症状**：显示 "Database initialization failed"

**解决方案**：
1. 检查用户数据目录权限
2. 检查磁盘空间
3. 查看详细错误日志

#### 错误：窗口不显示

**症状**：进程启动但没有窗口

**解决方案**：
1. 检查 `dist/index.html` 是否存在
2. 检查 preload 文件路径
3. 查看控制台是否有 JavaScript 错误

### 3. 调试步骤

1. **检查文件结构**：
   ```bash
   # 检查打包后的文件
   dir release\win-unpacked\resources\app.asar.unpacked\node_modules\sql.js\dist
   ```

2. **解压 asar 检查内容**：
   ```bash
   npx asar extract release/win-unpacked/resources/app.asar app-extracted
   dir app-extracted\dist
   ```

3. **查看日志文件**：
   如果应用创建了日志文件，查看日志内容

### 4. 快速修复

如果 sql.js 路径问题持续存在，可以尝试：

1. **使用内联 sql.js**（修改代码，将 sql.js 打包进主进程）
2. **使用替代方案**（如 JSON 文件存储，虽然性能较差但更简单）

### 5. 获取帮助

如果问题仍然存在，请提供：
- 完整的错误日志（从控制台复制）
- 打包后的文件结构（`release/win-unpacked` 目录）
- 操作系统版本
- Electron 版本

