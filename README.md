# SystemListen - 全平台应用程序监控平台

基于 Electron + React 18 + TypeScript + Material-UI v5 构建的全平台应用程序监控与管理平台。

## 功能特性

- ✅ **应用分类管理** - 自动识别和手动设置应用分类
- ✅ **实时应用监控** - 监控当前运行的应用及其资源使用情况
- ✅ **使用统计** - 详细的应用使用时长、趋势分析
- ✅ **家长控制** - 设置应用使用限制（时长、次数、时间段）
- ✅ **防沉迷功能** - 达到限制后自动锁定应用
- ✅ **现代化 UI** - 基于 Material-UI v5 的响应式界面

## 技术栈

- **框架**: Electron 28
- **前端**: React 18 + TypeScript
- **UI 框架**: Material-UI (MUI) v5
- **状态管理**: Zustand
- **路由**: React Router v6
- **数据可视化**: Recharts
- **数据库**: SQLite (better-sqlite3)
- **构建工具**: Vite

## 开发环境要求

- Node.js >= 18.0.0
- npm >= 9.0.0

## 安装依赖

```bash
npm install
```

## 开发运行

```bash
npm run dev
```

这将同时启动 Vite 开发服务器和 Electron 应用。

## 构建

### 构建前端和 Electron 主进程

```bash
npm run build
```

### 打包应用

```bash
npm run dist
```

打包后的应用将输出到 `release` 目录。

## 项目结构

```
SystemListen/
├── electron/              # Electron 主进程代码
│   ├── main/             # 主进程模块
│   │   ├── main.ts       # 入口文件
│   │   ├── appMonitor.ts # 应用监控
│   │   ├── appLocker.ts  # 应用锁定
│   │   └── database.ts   # 数据库操作
│   └── preload/          # 预加载脚本
├── src/                  # React 渲染进程代码
│   ├── components/       # React 组件
│   ├── pages/            # 页面组件
│   ├── stores/           # 状态管理
│   ├── routes/           # 路由配置
│   └── themes/           # 主题配置
└── package.json
```

## 主要功能模块

### 1. 应用监控模块

- 实时获取当前活动应用
- 监控应用 CPU 和内存使用率
- 自动记录应用使用时长

### 2. 应用分类模块

- 自动识别应用分类（基于进程名、路径等）
- 支持手动设置和批量修改分类
- 支持多级分类

### 3. 使用统计模块

- 按日/周/月统计使用时长
- 使用趋势图表展示
- 分类使用统计

### 4. 家长控制模块

- 设置应用使用时长限制
- 设置使用次数限制
- 设置时间段限制
- 达到限制后自动锁定应用

## 平台支持

- ✅ Windows 10/11
- ✅ macOS 10.15+
- ✅ Linux (Ubuntu 20.04+, Debian 11+)

## 注意事项

1. **权限要求**: 应用监控功能需要系统权限，首次运行时可能需要授权
2. **数据库位置**: 数据存储在用户数据目录，路径因平台而异
3. **应用锁定**: 锁定功能使用系统命令，可能需要管理员权限

## 开发计划

- [ ] 多用户支持
- [ ] 数据导出功能
- [ ] 远程管理功能
- [ ] 更多统计图表
- [ ] 应用图标自动获取
- [ ] 白名单/黑名单管理界面

## 许可证

MIT

## 贡献

欢迎提交 Issue 和 Pull Request！

安装依赖：
npm install
开发运行：
npm run dev
构建应用：
npm run build
注意事项