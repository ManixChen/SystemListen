# 快速构建指南

## 问题解决

如果遇到 `ffi-napi` 或其他 native 模块编译失败的问题，已配置 `npmRebuild: false` 来跳过 native 模块重建，直接使用已安装的版本。

## 构建步骤

### 1. 确保 native 模块已正确安装

```bash
# 重建 native 模块（在开发环境中）
npm rebuild
```

### 2. 构建应用

```bash
# 完整构建（推荐）
npm run dist

# 或分步构建
npm run build
npm run pack
```

## 配置说明

- `npmRebuild: false` - 跳过 native 模块重建，使用已安装的版本
- `asarUnpack` - 将 native 模块从 asar 中解包，确保能正常工作

## 如果仍然失败

1. **确保 native 模块已正确编译**：
   ```bash
   npm rebuild better-sqlite3
   npm rebuild active-win
   ```

2. **清理并重新安装**：
   ```bash
   rm -rf node_modules
   npm install
   npm rebuild
   ```

3. **使用预编译版本**：
   确保 `node_modules` 中的 native 模块已正确编译，electron-builder 会直接使用它们。

## 注意事项

- 打包时会使用 `node_modules` 中已编译的 native 模块
- 确保开发环境和打包环境使用相同的架构（x64）
- 如果更换了 Electron 版本，需要重新运行 `npm rebuild`

