const { execSync } = require('child_process');
const fs = require('fs');
const path = require('path');

// 清理 release 目录
function cleanRelease() {
  const releaseDir = path.join(__dirname, '../release');
  
  console.log('正在清理 release 目录...\n');

  // 尝试关闭可能正在运行的 SystemListen 进程
  try {
    console.log('尝试关闭 SystemListen 进程...');
    if (process.platform === 'win32') {
      execSync('taskkill /F /IM SystemListen.exe 2>nul', { stdio: 'ignore' });
    } else {
      execSync('pkill -f SystemListen 2>/dev/null', { stdio: 'ignore' });
    }
    console.log('等待进程关闭...');
    // 等待 2 秒
    setTimeout(() => {}, 2000);
  } catch (error) {
    // 忽略错误（进程可能不存在）
  }

  if (!fs.existsSync(releaseDir)) {
    console.log('Release 目录不存在，跳过清理');
    return;
  }

  // 删除 win-unpacked 目录
  const winUnpackedDir = path.join(releaseDir, 'win-unpacked');
  if (fs.existsSync(winUnpackedDir)) {
    console.log('删除 win-unpacked 目录...');
    try {
      fs.rmSync(winUnpackedDir, { recursive: true, force: true, maxRetries: 3, retryDelay: 1000 });
      console.log('  ✓ win-unpacked 目录已删除');
    } catch (error) {
      console.error('  ✗ 无法删除 win-unpacked 目录:', error.message);
      console.log('  提示: 请手动关闭 SystemListen 进程后重试');
      process.exit(1);
    }
  }

  // 删除旧的 exe 文件（保留最新的 5 个）
  const files = fs.readdirSync(releaseDir)
    .filter(file => file.endsWith('.exe') || file.endsWith('.blockmap'))
    .map(file => {
      const filePath = path.join(releaseDir, file);
      return {
        name: file,
        path: filePath,
        time: fs.statSync(filePath).mtime.getTime(),
      };
    })
    .sort((a, b) => b.time - a.time);

  // 删除旧的 blockmap 文件
  const blockmapFiles = files.filter(f => f.name.endsWith('.blockmap'));
  blockmapFiles.forEach(file => {
    try {
      fs.unlinkSync(file.path);
      console.log(`  ✓ 已删除: ${file.name}`);
    } catch (error) {
      console.error(`  ✗ 无法删除 ${file.name}:`, error.message);
    }
  });

  console.log('\n清理完成！');
}

cleanRelease();

