# 修复 Native 模块版本不匹配问题

## 问题

错误信息：
```
The module was compiled against a different Node.js version using NODE_MODULE_VERSION 127. 
This version of Node.js requires NODE_MODULE_VERSION 119.
```

这是因为 `better-sqlite3` 等 native 模块是针对系统 Node.js 编译的，但 Electron 使用不同的 Node.js 版本。

## 解决方案

### 1. 重新编译 native 模块（已完成）

已运行 `electron-rebuild` 重新编译所有 native 模块以匹配 Electron 的 Node.js 版本。

### 2. 重新构建应用

现在需要重新构建和打包：

```bash
# 完整构建（包括重新编译 native 模块）
npm run build

# 打包
npm run pack
```

### 3. 验证

构建完成后，检查 `node_modules/better-sqlite3/build/Release/` 目录，确保 `.node` 文件已更新。

## 配置说明

- `npmRebuild: true` - electron-builder 会在打包时重新编译 native 模块
- `rebuild:electron` 脚本 - 手动重建 native 模块以匹配 Electron 版本
- `asarUnpack` - 确保 native 模块从 asar 中解包，可以正常加载

## 如果问题仍然存在

1. **清理并重新安装**：
   ```bash
   rm -rf node_modules
   npm install
   npm run rebuild:electron
   npm run build
   npm run pack
   ```

2. **检查 Electron 版本**：
   确保 `package.json` 中的 Electron 版本与 `electron-rebuild` 使用的版本一致。

3. **手动验证**：
   ```bash
   # 检查 better-sqlite3 的编译版本
   node -e "console.log(process.versions)"
   # 然后检查模块是否匹配
   ```

## 预防措施

每次更新 Electron 版本后，都需要重新运行：
```bash
npm run rebuild:electron
```

