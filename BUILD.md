# 构建指南 - 编译成 EXE

## 前置要求

1. 确保已安装所有依赖：
```bash
npm install
```

2. 确保项目可以正常运行：
```bash
npm run dev
```

## 构建步骤

### 方法一：带时间戳的构建（推荐）

这会生成带时间戳的exe文件，并自动清理旧的构建文件（保留最新5个）：

```bash
npm run build:timestamp
```

或者使用批处理脚本（Windows）：
```bash
build.bat
```

**生成的文件名格式**：`SystemListen-1.0.0-YYYYMMDDHHmmss-x64.exe`

例如：`SystemListen-1.0.0-20250101120000-x64.exe`（2025年1月1日12:00:00构建）

### 方法二：完整构建（不带时间戳）

这会先构建前端和 Electron 主进程，然后打包成 exe：

```bash
npm run dist
```

### 方法三：分步构建

1. **构建前端和主进程**：
```bash
npm run build
```

2. **打包成 exe**：
```bash
npm run pack
```

### 清理旧的构建文件

手动清理旧的构建文件（保留最新5个）：

```bash
npm run clean:builds
```

## 构建输出

构建完成后，exe 文件会在 `release` 目录下：

### 带时间戳构建（推荐）

- **安装程序**：`SystemListen-1.0.0-YYYYMMDDHHmmss-x64.exe` (NSIS 安装包)
- **便携版**：`SystemListen-1.0.0-YYYYMMDDHHmmss-x64-portable.exe` (无需安装，直接运行)

例如：
- `SystemListen-1.0.0-20250101120000-x64.exe`
- `SystemListen-1.0.0-20250101120000-x64-portable.exe`

### 普通构建

- **安装程序**：`SystemListen-1.0.0-x64.exe` (NSIS 安装包)
- **便携版**：`SystemListen-1.0.0-x64-portable.exe` (无需安装，直接运行)

### 自动清理

使用 `build:timestamp` 构建时，会自动清理旧的构建文件，只保留最新的5个版本。

## 构建配置说明

### Windows 构建选项

- **NSIS 安装包**：标准的 Windows 安装程序，支持自定义安装路径
- **Portable 便携版**：无需安装，解压即用

### 自定义图标（可选）

如果需要自定义应用图标：

1. 准备图标文件：
   - Windows: `build/icon.ico` (256x256 或更大)
   - macOS: `build/icon.icns`
   - Linux: `build/icon.png` (512x512)

2. 将图标文件放到 `build` 目录

3. 如果没有图标文件，electron-builder 会使用默认图标

### 构建优化

如果需要减小安装包大小，可以在 `package.json` 的 `build.files` 中排除不需要的文件：

```json
"files": [
  "dist/**/*",
  "dist-electron/**/*",
  "package.json",
  "!node_modules/**/*",
  "!**/*.{md,ts,map}"
]
```

## 常见问题

### 1. 构建失败：找不到图标文件

**解决方案**：
- 创建 `build` 目录
- 添加图标文件，或删除配置中的 `icon` 字段使用默认图标

### 2. 构建失败：native 模块问题

如果遇到 `better-sqlite3` 或其他 native 模块的构建错误：

```bash
# 重新构建 native 模块
npm rebuild
```

### 3. 构建包太大

可以排除开发依赖和不需要的文件：

```json
"files": [
  "dist/**/*",
  "dist-electron/**/*",
  "package.json"
],
"asarUnpack": [
  "node_modules/better-sqlite3/**/*"
]
```

### 4. 需要代码签名

如果需要为 exe 添加数字签名，在 `package.json` 中添加：

```json
"win": {
  "certificateFile": "path/to/certificate.pfx",
  "certificatePassword": "password"
}
```

## 快速构建命令

```bash
# 仅构建 Windows 版本
npm run build && electron-builder --win

# 仅构建便携版
npm run build && electron-builder --win portable

# 仅构建安装包
npm run build && electron-builder --win nsis
```

## 测试构建结果

构建完成后，可以在 `release` 目录找到生成的 exe 文件，直接运行测试。

