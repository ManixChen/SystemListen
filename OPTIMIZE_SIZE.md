# 应用体积优化说明

## 已实施的优化措施

### 1. 构建配置优化

#### package.json
- **排除不必要文件**：排除 `.map`、`.md`、`.ts` 源文件、开发脚本等
- **最大压缩**：使用 `compression: "maximum"` 替代 `"normal"`
- **文件过滤**：只包含运行必需的文件

#### vite.config.ts
- **禁用 Source Map**：`sourcemap: false` 可显著减小体积
- **代码压缩**：使用 `terser` 进行代码压缩
- **移除 Console**：自动移除 `console.log`、`console.info`、`console.debug`
- **代码分割**：已配置 vendor chunks 分离

#### tsconfig.electron.json
- **禁用 Source Map**：`"sourceMap": false` 减小 Electron 主进程代码体积

### 2. 预期效果

优化后，应用体积预计可减小：
- **Source Map 文件**：约 30-50% 的 JavaScript 文件大小
- **Console 语句移除**：约 5-10% 的代码体积
- **最大压缩**：比普通压缩再减小 10-20%
- **文件排除**：减少不必要的文件打包

**总体预计可减小 40-60% 的体积**

### 3. 构建命令

使用以下命令进行优化构建：

```bash
# 完整优化构建
npm run build:timestamp
```

### 4. 进一步优化建议

如果还需要减小体积，可以考虑：

1. **移除未使用的依赖**
   ```bash
   # 检查未使用的依赖
   npx depcheck
   ```

2. **使用更小的图标**
   - 确保图标文件大小合理（建议 < 500KB）

3. **按需加载**
   - 考虑将某些功能模块改为按需加载

4. **移除不必要的语言包**
   - Electron 默认包含所有语言包，可以只保留需要的

5. **使用 UPX 压缩**（可选，可能影响启动速度）
   ```json
   "win": {
     "target": "nsis",
     "compression": "maximum"
   }
   ```

### 5. 验证优化效果

构建完成后，检查 `release` 目录下的文件大小：

```bash
# Windows
dir release\*.exe

# 查看详细信息
powershell "Get-ChildItem release\*.exe | Select-Object Name, @{Name='Size(MB)';Expression={[math]::Round($_.Length/1MB,2)}}"
```

### 6. 注意事项

- **Source Map 禁用**：生产环境调试会更困难，但可以减小体积
- **Console 移除**：确保没有依赖 console 输出的关键逻辑
- **压缩级别**：`maximum` 压缩会增加构建时间，但显著减小体积

## 优化前后对比

建议记录优化前后的文件大小，以便评估优化效果：

| 项目 | 优化前 | 优化后 | 减小比例 |
|------|--------|--------|----------|
| 安装包大小 | - | - | - |
| 解压后大小 | - | - | - |

