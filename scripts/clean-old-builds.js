const fs = require('fs');
const path = require('path');

/**
 * 清理旧的构建文件，保留最新的5个
 */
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
        mtime: stats.mtime.getTime(),
        size: stats.size
      };
    })
    .sort((a, b) => b.mtime - a.mtime); // 按修改时间降序排序

  if (files.length === 0) {
    console.log('没有找到构建文件');
    return;
  }

  console.log(`\n找到 ${files.length} 个构建文件：`);
  files.forEach((file, index) => {
    const date = new Date(file.mtime).toLocaleString('zh-CN');
    const sizeMB = (file.size / 1024 / 1024).toFixed(2);
    const marker = index < 5 ? '✓ 保留' : '✗ 删除';
    console.log(`  ${marker} [${index + 1}] ${file.name} (${date}, ${sizeMB} MB)`);
  });

  // 如果超过5个，删除旧的
  if (files.length > 5) {
    const filesToDelete = files.slice(5); // 保留前5个，删除其余的
    console.log(`\n删除 ${filesToDelete.length} 个旧文件：`);
    
    let deletedCount = 0;
    let failedCount = 0;
    
    filesToDelete.forEach(file => {
      try {
        fs.unlinkSync(file.path);
        console.log(`  ✓ 已删除: ${file.name}`);
        deletedCount++;
      } catch (error) {
        console.error(`  ✗ 删除失败: ${file.name} - ${error.message}`);
        failedCount++;
      }
    });
    
    console.log(`\n清理完成: 成功删除 ${deletedCount} 个文件${failedCount > 0 ? `，失败 ${failedCount} 个` : ''}`);
  } else {
    console.log(`\n当前有 ${files.length} 个构建文件，无需清理（保留最新 5 个）`);
  }
}

// 如果直接运行此脚本
if (require.main === module) {
  cleanOldBuilds();
}

module.exports = { cleanOldBuilds };

