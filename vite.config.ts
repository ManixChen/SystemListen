import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'path';

export default defineConfig({
  plugins: [react()],
  base: './', // 使用相对路径，确保打包后资源路径正确
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
      '@electron': path.resolve(__dirname, './electron'),
    },
  },
  server: {
    port: 5173,
  },
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    chunkSizeWarningLimit: 1000,
    assetsDir: 'assets', // 静态资源目录
    minify: 'esbuild', // 使用 esbuild 压缩（更快，效果也很好）
    sourcemap: false, // 禁用 source map 以减小体积
    rollupOptions: {
      output: {
        manualChunks: {
          'react-vendor': ['react', 'react-dom', 'react-router-dom'],
          'mui-vendor': ['@mui/material', '@mui/icons-material', '@emotion/react', '@emotion/styled'],
          'charts-vendor': ['recharts'],
        },
        // 确保资源文件名包含哈希，避免缓存问题
        assetFileNames: 'assets/[name].[hash].[ext]',
        chunkFileNames: 'assets/[name].[hash].js',
        entryFileNames: 'assets/[name].[hash].js',
      },
    },
    // 移除 console 和 debugger（通过 esbuild 插件实现）
    esbuild: {
      drop: ['console', 'debugger'], // 生产环境移除 console 和 debugger
    },
  },
});

