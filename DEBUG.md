# 调试 EXE 无法打开的问题

## 常见原因和解决方案

### 1. 路径问题

打包后文件结构：
```
resources/
  app.asar (包含所有代码)
  app.asar.unpacked/ (native 模块)
    node_modules/
      better-sqlite3/
      active-win/
```

主进程文件在：`app.asar/dist-electron/main.js`
Preload 文件在：`app.asar/dist-electron/preload/preload.js`
前端文件在：`app.asar/dist/index.html`

### 2. 检查方法

#### 方法一：查看错误日志

1. 在命令行运行 exe：
   ```bash
   cd release\win-unpacked
   SystemListen.exe
   ```

2. 查看 Windows 事件查看器：
   - Win + R → `eventvwr.msc`
   - Windows 日志 → 应用程序
   - 查找 SystemListen 相关错误

#### 方法二：添加调试日志

在 `electron/main.ts` 中添加：

```typescript
app.on('ready', () => {
  console.log('App path:', app.getAppPath());
  console.log('User data:', app.getPath('userData'));
  console.log('__dirname:', __dirname);
});
```

#### 方法三：检查文件是否存在

解压 `app.asar` 检查文件：
```bash
npx asar extract release/win-unpacked/resources/app.asar app-extracted
```

### 3. 常见问题

#### 问题 1: 找不到 preload 文件
**症状**: 窗口不显示或白屏
**解决**: 检查 preload 路径是否正确

#### 问题 2: 找不到 index.html
**症状**: 窗口显示但空白
**解决**: 使用 `app.getAppPath()` 获取正确路径

#### 问题 3: Native 模块加载失败
**症状**: 应用启动后立即崩溃
**解决**: 
- 检查 `asarUnpack` 配置
- 确保 native 模块在 `app.asar.unpacked` 中

#### 问题 4: 数据库初始化失败
**症状**: 应用启动但功能异常
**解决**: 检查数据库路径权限

### 4. 快速修复

如果 exe 无法打开，尝试：

1. **重新构建**：
   ```bash
   npm run build
   npm run pack
   ```

2. **检查文件完整性**：
   ```bash
   # 检查 dist 和 dist-electron 是否存在
   dir dist
   dir dist-electron
   ```

3. **使用便携版测试**：
   ```bash
   electron-builder --win portable
   ```

4. **查看详细日志**：
   在 `electron/main.ts` 开头添加：
   ```typescript
   process.on('uncaughtException', (error) => {
     console.error('Uncaught Exception:', error);
     dialog.showErrorBox('Error', error.message);
   });
   ```

### 5. 测试步骤

1. 先测试开发版本：
   ```bash
   npm run dev
   ```
   如果开发版本正常，问题在打包配置

2. 测试打包后的解压版本：
   ```bash
   cd release/win-unpacked
   SystemListen.exe
   ```

3. 如果解压版本正常，问题在安装包

### 6. 获取错误信息

创建一个测试脚本 `test-exe.bat`：
```batch
@echo off
cd release\win-unpacked
SystemListen.exe 2>&1 | tee error.log
pause
```

运行后查看 `error.log` 文件。

