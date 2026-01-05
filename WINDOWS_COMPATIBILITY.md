# Windows 10/11 兼容性说明

## 支持的 Windows 版本

SystemListen 已配置为同时支持 **Windows 10** 和 **Windows 11**。

### 最低系统要求

- **操作系统**: Windows 10 (版本 1809 或更高) / Windows 11
- **架构**: x64 (64位)
- **内存**: 建议 4GB 或更多
- **磁盘空间**: 至少 200MB 可用空间

## 兼容性保证

### 1. Electron 版本兼容性

当前使用的 Electron 28.3.3 完全支持 Windows 10 和 Windows 11，无需额外配置。

### 2. 应用程序清单文件

已创建 `build/app.manifest` 文件，明确声明支持：
- Windows 10 (GUID: `{8e0f7a12-bfb3-4fe8-b9a5-48fd50a15a9a}`)
- Windows 11 (使用相同的 GUID，向后兼容)

### 3. 使用的 API 兼容性

代码中使用的所有 Windows API 都在 Windows 10 和 Windows 11 上可用：

- ✅ **注册表访问**: 使用标准 Windows 注册表 API（Windows 10/11 都支持）
- ✅ **进程管理**: 使用 `taskkill` 等标准命令（Windows 10/11 都支持）
- ✅ **文件系统**: 使用 Node.js 标准文件系统 API（跨平台兼容）
- ✅ **系统托盘**: Electron 系统托盘 API（Windows 10/11 都支持）
- ✅ **自启动**: 使用注册表或启动文件夹（Windows 10/11 都支持）

### 4. 构建配置

`package.json` 中的构建配置已优化：

```json
{
  "win": {
    "target": [{"target": "nsis", "arch": ["x64"]}],
    "requestedExecutionLevel": "asInvoker",
    "compression": "normal"
  }
}
```

- **架构**: 仅构建 x64 版本（Windows 10/11 都支持）
- **执行级别**: `asInvoker`（不需要管理员权限即可运行）
- **压缩**: 使用标准压缩，确保兼容性

## 测试建议

### 在 Windows 10 上测试

1. 安装并运行应用程序
2. 验证所有功能：
   - 应用扫描
   - 应用监控
   - 应用锁定
   - 系统托盘
   - 自启动功能

### 在 Windows 11 上测试

1. 安装并运行应用程序
2. 验证所有功能（同上）
3. 特别注意：
   - 高 DPI 显示（Windows 11 可能有更高的 DPI）
   - 系统托盘图标显示
   - 窗口样式和主题

## 已知兼容性问题

目前没有已知的兼容性问题。如果发现问题，请：

1. 检查 Windows 版本和更新状态
2. 确保已安装最新的 Windows 更新
3. 检查是否有防病毒软件阻止应用程序运行

## 构建说明

### 构建 Windows 10/11 兼容版本

使用以下命令构建：

```bash
# 带时间戳的构建（推荐）
npm run build:timestamp

# 或标准构建
npm run build && npm run pack
```

构建完成后，生成的安装程序可以在 Windows 10 和 Windows 11 上安装和运行。

### 输出文件

构建完成后，在 `release` 目录下会生成：
- `SystemListen-1.0.0-YYYYMMDDHHmmss-x64.exe` - NSIS 安装程序

该安装程序可以在 Windows 10 和 Windows 11 上安装。

## 故障排除

### 问题：应用程序无法在 Windows 10 上运行

1. **检查 Windows 版本**: 确保是 Windows 10 版本 1809 或更高
2. **检查架构**: 确保是 64 位系统
3. **检查依赖**: 确保已安装 Visual C++ Redistributable

### 问题：应用程序无法在 Windows 11 上运行

1. **检查兼容性**: Windows 11 应该完全兼容，但确保系统已更新
2. **检查权限**: 某些功能可能需要管理员权限
3. **检查防病毒软件**: 某些防病毒软件可能阻止应用程序运行

## 更新日志

- **v1.0.0**: 初始版本，支持 Windows 10 和 Windows 11

