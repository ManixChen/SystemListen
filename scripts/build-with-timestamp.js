const { execSync } = require('child_process');
const fs = require('fs');
const path = require('path');

// 生成时间戳：YYYYMMDDHHmmss
function getTimestamp() {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  const hours = String(now.getHours()).padStart(2, '0');
  const minutes = String(now.getMinutes()).padStart(2, '0');
  const seconds = String(now.getSeconds()).padStart(2, '0');
  return `${year}${month}${day}${hours}${minutes}${seconds}`;
}

// 清理旧的exe文件（保留最新的5个）
function cleanOldBuilds() {
  const releaseDir = path.join(__dirname, '../release');
  
  if (!fs.existsSync(releaseDir)) {
    console.log('Release 目录不存在，跳过清理');
    return;
  }

  // 获取所有exe文件
  const files = fs.readdirSync(releaseDir)
    .filter(file => file.endsWith('.exe'))
    .map(file => {
      const filePath = path.join(releaseDir, file);
      const stats = fs.statSync(filePath);
      return {
        name: file,
        path: filePath,
        mtime: stats.mtime.getTime()
      };
    })
    .sort((a, b) => b.mtime - a.mtime); // 按修改时间降序排序

  // 如果超过5个，删除旧的
  if (files.length > 5) {
    const filesToDelete = files.slice(5); // 保留前5个，删除其余的
    console.log(`\n发现 ${files.length} 个构建文件，保留最新的 5 个，删除 ${filesToDelete.length} 个旧文件：`);
    
    filesToDelete.forEach(file => {
      try {
        fs.unlinkSync(file.path);
        console.log(`  已删除: ${file.name}`);
      } catch (error) {
        console.error(`  删除失败: ${file.name} - ${error.message}`);
      }
    });
  } else {
    console.log(`\n当前有 ${files.length} 个构建文件，无需清理（保留最新 5 个）`);
  }
}

// 重命名构建文件，添加时间戳
function renameBuildFiles(timestamp) {
  const releaseDir = path.join(__dirname, '../release');
  if (!fs.existsSync(releaseDir)) {
    return;
  }

  const files = fs.readdirSync(releaseDir)
    .filter(file => file.endsWith('.exe') && !file.includes(timestamp));

  files.forEach(file => {
    const oldPath = path.join(releaseDir, file);
    // 提取文件名和扩展名
    const ext = path.extname(file);
    const baseName = path.basename(file, ext);
    
    let newName;
    // 处理不同的文件名格式
    if (baseName.includes('-portable')) {
      // 便携版: SystemListen-1.0.0-x64-portable -> SystemListen-1.0.0-20250101120000-x64-portable
      newName = baseName.replace(/-x64-portable$/, `-${timestamp}-x64-portable`) + ext;
    } else if (baseName.includes('-x64')) {
      // 安装版: SystemListen-1.0.0-x64 -> SystemListen-1.0.0-20250101120000-x64
      newName = baseName.replace(/-x64$/, `-${timestamp}-x64`) + ext;
    } else {
      // 其他格式，在版本号后添加时间戳
      newName = baseName.replace(/-(\d+\.\d+\.\d+)/, `-$1-${timestamp}`) + ext;
    }
    
    const newPath = path.join(releaseDir, newName);
    
    try {
      // 检查新文件名是否已存在
      if (fs.existsSync(newPath)) {
        console.log(`  跳过: ${file} (目标文件已存在)`);
        return;
      }
      
      fs.renameSync(oldPath, newPath);
      console.log(`  重命名: ${file} -> ${newName}`);
    } catch (error) {
      console.error(`  重命名失败: ${file} - ${error.message}`);
    }
  });
}

// 主函数
function main() {
  const timestamp = getTimestamp();
  console.log(`\n=== 开始构建 SystemListen ===`);
  console.log(`构建时间戳: ${timestamp}`);
  console.log(`文件名格式: SystemListen-1.0.0-${timestamp}-x64.exe\n`);

  // 修改 artifactName 使用时间戳
  const packageJsonPath = path.join(__dirname, '../package.json');
  const packageJson = JSON.parse(fs.readFileSync(packageJsonPath, 'utf8'));
  const originalArtifactName = packageJson.build.win.artifactName;
  
  // 临时修改 artifactName
  packageJson.build.win.artifactName = `${packageJson.build.productName}-${packageJson.version}-${timestamp}-${'${arch}'}.${'${ext}'}`;
  fs.writeFileSync(packageJsonPath, JSON.stringify(packageJson, null, 2));

  try {
    // 先清理旧文件
    cleanOldBuilds();
    
    // 执行构建
    console.log('\n开始执行构建...\n');
    execSync('npm run build', { stdio: 'inherit', cwd: path.join(__dirname, '..') });
    execSync('npm run pack', { stdio: 'inherit', cwd: path.join(__dirname, '..') });
    
    // 如果构建的文件没有时间戳（可能electron-builder没有使用我们的配置），手动重命名
    console.log('\n检查并重命名构建文件...');
    renameBuildFiles(timestamp);
    
    console.log('\n=== 构建完成 ===');
    console.log(`输出文件: release/SystemListen-1.0.0-${timestamp}-x64.exe`);
  } catch (error) {
    console.error('\n构建失败:', error.message);
    process.exit(1);
  } finally {
    // 恢复原始的 artifactName
    packageJson.build.win.artifactName = originalArtifactName;
    fs.writeFileSync(packageJsonPath, JSON.stringify(packageJson, null, 2));
  }
}

main();

