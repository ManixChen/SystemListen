# 打包问题修复说明

## 修复的问题

### 1. 页面空白问题

**原因**：
- 打包后资源路径不正确
- React Router 在 Electron 中使用 BrowserRouter 可能导致路径问题
- HTML 和静态资源文件路径查找失败

**修复**：
1. 将 `BrowserRouter` 改为 `HashRouter`（更适合 Electron 的 file:// 协议）
2. 改进了 HTML 文件加载的错误处理和多个备用路径查找
3. 改进了 preload 文件的路径查找逻辑
4. 添加了详细的错误日志和对话框提示

### 2. 安装版配置

**修复**：
1. 移除了 portable 版本，只生成安装版（NSIS）
2. 确保 `allowToChangeInstallationDirectory: true` 允许用户选择安装路径
3. 优化了安装器配置

## 修改的文件

1. **src/App.tsx**
   - 将 `BrowserRouter` 改为 `HashRouter`

2. **electron/main.ts**
   - 改进了 HTML 文件加载逻辑，添加多个备用路径
   - 改进了 preload 文件路径查找
   - 添加了详细的错误处理和日志
   - 添加了页面加载失败监听

3. **vite.config.ts**
   - 确保 `base: './'` 使用相对路径
   - 优化了资源文件命名规则

4. **package.json**
   - 移除了 portable 版本
   - 优化了 NSIS 安装器配置
   - 确保允许用户选择安装路径

## 打包步骤

```bash
# 1. 清理并重新构建
npm run build

# 2. 打包成安装版
npm run pack

# 或者使用带时间戳的构建
npm run build:timestamp
```

## 验证方法

1. **检查打包后的文件结构**：
   ```
   release/
     SystemListen-1.0.0-x64.exe (安装程序)
     win-unpacked/ (解压后的应用)
   ```

2. **测试安装**：
   - 运行安装程序
   - 验证可以选择安装路径
   - 验证应用可以正常启动
   - 验证所有页面可以正常加载

3. **检查日志**：
   - 在命令行运行应用查看控制台输出
   - 检查路径是否正确

## 常见问题排查

### 问题1：页面仍然空白

**检查**：
1. 打开开发者工具（在开发模式下自动打开）
2. 查看控制台错误信息
3. 检查 Network 标签，查看资源是否加载成功
4. 检查 Console 标签，查看是否有 JavaScript 错误

**解决**：
- 检查 `dist` 目录是否包含所有文件
- 检查 `dist-electron` 目录是否包含所有文件
- 重新运行 `npm run build` 和 `npm run pack`

### 问题2：找不到 preload 文件

**检查**：
- 查看控制台日志中的 preload 路径
- 确认 `dist-electron/preload/preload.js` 存在

**解决**：
- 确保运行了 `npm run build:electron`
- 检查 `tsconfig.electron.json` 配置

### 问题3：资源文件 404

**检查**：
- 查看 Network 标签中的 404 错误
- 检查资源路径是否正确

**解决**：
- 确保 `vite.config.ts` 中 `base: './'`
- 检查 `dist/assets` 目录是否存在

## 注意事项

1. **开发环境 vs 生产环境**：
   - 开发环境使用 `http://localhost:5173`
   - 生产环境使用 `file://` 协议加载本地文件

2. **路径差异**：
   - 开发环境：`__dirname` 指向 `dist-electron`
   - 生产环境：`app.getAppPath()` 指向 `resources/app.asar`

3. **HashRouter vs BrowserRouter**：
   - Electron 应用推荐使用 `HashRouter`
   - 路由会变成 `file:///path/to/index.html#/dashboard` 格式

