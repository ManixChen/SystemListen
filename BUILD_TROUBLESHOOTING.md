# 构建问题排查指南

## 问题：网络连接错误 (ECONNRESET)

如果遇到 `prebuild-install warn install read ECONNRESET` 错误，这是因为无法从 GitHub 下载预编译的 native 模块。

### 解决方案

#### 方案 1：从源码编译（推荐）

electron-builder 已配置为从源码编译 native 模块。确保你的系统已安装：

**Windows 要求：**
- Visual Studio Build Tools 或 Visual Studio（包含 C++ 工作负载）
- Python 3.x
- node-gyp（通常随 npm 一起安装）

**安装 Visual Studio Build Tools：**
1. 下载并安装 [Visual Studio Build Tools](https://visualstudio.microsoft.com/downloads/#build-tools-for-visual-studio-2022)
2. 选择 "C++ build tools" 工作负载
3. 确保安装了 Windows 10/11 SDK

**验证安装：**
```bash
# 检查 Python
python --version

# 检查 node-gyp
npm list -g node-gyp
```

#### 方案 2：使用代理或 VPN

如果你有代理或 VPN，可以配置使用：

```bash
# 设置代理（如果使用）
set HTTP_PROXY=http://your-proxy:port
set HTTPS_PROXY=http://your-proxy:port

# 然后运行构建
npm run dist
```

#### 方案 3：手动下载预编译文件

如果网络问题持续，可以：

1. 手动下载预编译文件：
   - 访问：https://github.com/WiseLibs/better-sqlite3/releases
   - 下载对应版本的预编译文件
   - 放到项目的 `prebuilds` 目录

2. 或者使用已安装的模块：
   ```bash
   # 确保本地已正确安装
   npm rebuild better-sqlite3
   ```

#### 方案 4：使用国内镜像

已创建 `.npmrc` 文件配置使用淘宝镜像。如果仍有问题，可以：

```bash
# 临时使用镜像
npm config set registry https://registry.npmmirror.com

# 或者设置环境变量
set ELECTRON_MIRROR=https://npmmirror.com/mirrors/electron/
```

### 快速修复命令

```bash
# 1. 重新构建 native 模块
npm rebuild

# 2. 清理缓存
npm cache clean --force

# 3. 重新安装依赖
rm -rf node_modules
npm install

# 4. 再次构建
npm run dist
```

### 如果仍然失败

如果以上方法都不行，可以尝试：

1. **使用便携版构建**（跳过安装包）：
   ```bash
   npm run build
   electron-builder --win portable
   ```

2. **检查防火墙/杀毒软件**：可能阻止了网络连接或文件访问

3. **使用管理员权限运行**：某些情况下需要管理员权限

4. **检查磁盘空间**：确保有足够的空间（至少 2GB）

### 常见错误

#### 错误：`node-gyp rebuild failed`
- **原因**：缺少编译工具
- **解决**：安装 Visual Studio Build Tools

#### 错误：`Python not found`
- **原因**：系统找不到 Python
- **解决**：安装 Python 3.x 并添加到 PATH

#### 错误：`MSBuild not found`
- **原因**：缺少 Visual Studio 或 Build Tools
- **解决**：安装 Visual Studio Build Tools

### 联系支持

如果问题持续存在，请提供：
- 完整的错误日志
- 操作系统版本
- Node.js 版本
- npm 版本
- 是否安装了 Visual Studio Build Tools

