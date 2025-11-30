import { useEffect, useState } from 'react';
import {
  Box,
  Typography,
  TextField,
  Card,
  CardContent,
  Grid,
  Chip,
  Avatar,
  IconButton,
  Menu,
  MenuItem,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Button,
  FormControl,
  InputLabel,
  Select,
  CircularProgress,
  Alert,
  Snackbar,
  Tabs,
  Tab,
  Badge,
  Paper,
} from '@mui/material';
import MoreVertIcon from '@mui/icons-material/MoreVert';
import RefreshIcon from '@mui/icons-material/Refresh';
import { useAppStore, App } from '../../stores/appStore';

function AppList() {
  const { apps, setApps, loading, setLoading } = useAppStore();
  const [searchTerm, setSearchTerm] = useState('');
  const [anchorEl, setAnchorEl] = useState<null | HTMLElement>(null);
  const [selectedApp, setSelectedApp] = useState<App | null>(null);
  const [editDialogOpen, setEditDialogOpen] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState('');
  const [selectedTab, setSelectedTab] = useState<string>('全部');
  const [scanning, setScanning] = useState(false);
  const [draggedCategory, setDraggedCategory] = useState<string | null>(null);
  const [categoryOrder, setCategoryOrder] = useState<string[]>([]);
  const [snackbar, setSnackbar] = useState<{ open: boolean; message: string; severity: 'success' | 'error' }>({
    open: false,
    message: '',
    severity: 'success',
  });

  // 从本地存储加载分类顺序
  useEffect(() => {
    const savedOrder = localStorage.getItem('categoryOrder');
    if (savedOrder) {
      try {
        const order = JSON.parse(savedOrder);
        setCategoryOrder(order);
      } catch (e) {
        console.error('Failed to load category order:', e);
      }
    }
  }, []);

  // 保存分类顺序到本地存储
  const saveCategoryOrder = (order: string[]) => {
    localStorage.setItem('categoryOrder', JSON.stringify(order));
    setCategoryOrder(order);
  };

  useEffect(() => {
    loadApps();
    
    // 调试：检查 electronAPI 是否可用
    if (window.electronAPI) {
      console.log('electronAPI available:', Object.keys(window.electronAPI));
      console.log('scanWindowsApps available:', typeof window.electronAPI.scanWindowsApps);
    } else {
      console.warn('electronAPI not available');
    }
  }, []);

  const loadApps = async () => {
    try {
      setLoading(true);
      if (window.electronAPI) {
        const appList = await window.electronAPI.getApps();
        setApps(appList);
      }
    } catch (error) {
      console.error('Error loading apps:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleMenuOpen = (event: React.MouseEvent<HTMLElement>, app: App) => {
    setAnchorEl(event.currentTarget);
    setSelectedApp(app);
  };

  const handleMenuClose = () => {
    setAnchorEl(null);
  };

  const handleEditCategory = () => {
    if (selectedApp) {
      setSelectedCategory(selectedApp.category);
      setEditDialogOpen(true);
    }
    handleMenuClose();
  };

  const handleSaveCategory = async () => {
    if (selectedApp && window.electronAPI) {
      const success = await window.electronAPI.updateAppCategory(
        selectedApp.id,
        selectedCategory
      );
      if (success) {
        loadApps();
        setEditDialogOpen(false);
        setSnackbar({ open: true, message: '分类更新成功', severity: 'success' });
      } else {
        setSnackbar({ open: true, message: '分类更新失败', severity: 'error' });
      }
    }
  };

  const handleCleanDuplicates = async () => {
    if (!window.electronAPI) {
      setSnackbar({ 
        open: true, 
        message: 'Electron API 未初始化', 
        severity: 'error' 
      });
      return;
    }
    
    if (typeof window.electronAPI.cleanDuplicateApps !== 'function') {
      setSnackbar({ 
        open: true, 
        message: 'cleanDuplicateApps API 不可用', 
        severity: 'error' 
      });
      return;
    }
    
    setScanning(true);
    try {
      const result = await window.electronAPI.cleanDuplicateApps();
      if (result.success) {
        setSnackbar({ 
          open: true, 
          message: result.message || `成功清理 ${result.count} 个重复应用`, 
          severity: 'success' 
        });
        // 重新加载应用列表
        await loadApps();
      } else {
        setSnackbar({ 
          open: true, 
          message: result.message || '清理失败', 
          severity: 'error' 
        });
      }
    } catch (error) {
      console.error('Error cleaning duplicates:', error);
      setSnackbar({ 
        open: true, 
        message: `清理失败: ${error}`, 
        severity: 'error' 
      });
    } finally {
      setScanning(false);
    }
  };

  const handleScanApps = async () => {
    if (!window.electronAPI) {
      setSnackbar({ 
        open: true, 
        message: 'Electron API 未初始化', 
        severity: 'error' 
      });
      return;
    }
    
    if (typeof window.electronAPI.scanWindowsApps !== 'function') {
      setSnackbar({ 
        open: true, 
        message: 'scanWindowsApps API 不可用，请重启应用', 
        severity: 'error' 
      });
      return;
    }
    
    setScanning(true);
    try {
      const result = await window.electronAPI.scanWindowsApps();
      if (result.success) {
        setSnackbar({ 
          open: true, 
          message: result.message || `成功扫描 ${result.count} 个应用`, 
          severity: 'success' 
        });
        // 重新加载应用列表
        await loadApps();
      } else {
        setSnackbar({ 
          open: true, 
          message: result.message || '扫描失败', 
          severity: 'error' 
        });
      }
    } catch (error) {
      console.error('Error scanning apps:', error);
      setSnackbar({ 
        open: true, 
        message: `扫描失败: ${error}`, 
        severity: 'error' 
      });
    } finally {
      setScanning(false);
    }
  };

  // 预定义的分类列表（按优先级排序）
  const predefinedCategories = [
    '全部',
    'Games',
    'Office',
    'Development',
    'Media',
    'Education',
    'Social',
    'Browser',
    'Utility',
    'System',
    'Other',
  ];
  
  // 合并预定义分类和已有应用分类
  const existingCategories = Array.from(new Set(apps.map((app) => app.category)));
  const allCategoriesRaw = Array.from(new Set([...predefinedCategories, ...existingCategories]));

  // 按分类统计应用数量
  const categoryCounts = apps.reduce((acc, app) => {
    acc[app.category] = (acc[app.category] || 0) + 1;
    return acc;
  }, {} as Record<string, number>);

  // 排序分类：优先使用用户自定义顺序，否则按使用频率排序，System 和 Other 放在最后
  const getSortedCategories = () => {
    // 如果有保存的顺序，使用保存的顺序
    if (categoryOrder.length > 0) {
      const ordered = [...categoryOrder];
      // 添加新出现的分类到末尾（System 和 Other 之前）
      const newCategories = allCategoriesRaw.filter(cat => !ordered.includes(cat) && cat !== '全部');
      const systemAndOther = newCategories.filter(cat => cat === 'System' || cat === 'Other');
      const otherNew = newCategories.filter(cat => cat !== 'System' && cat !== 'Other');
      return ['全部', ...ordered.filter(cat => cat !== '全部'), ...otherNew, ...systemAndOther];
    }
    
    // 默认排序：按使用频率（应用数量）排序，System 和 Other 放在最后
    return allCategoriesRaw.sort((a, b) => {
      // "全部" 始终在第一位
      if (a === '全部') return -1;
      if (b === '全部') return 1;
      
      // System 和 Other 放在最后
      if (a === 'System' && b !== 'Other') return 1;
      if (a === 'Other') return 1;
      if (b === 'System' && a !== 'Other') return -1;
      if (b === 'Other') return -1;
      
      // 其他分类按应用数量排序（多的在前）
      const countA = categoryCounts[a] || 0;
      const countB = categoryCounts[b] || 0;
      return countB - countA;
    });
  };

  const allCategories = getSortedCategories();

  // 处理拖拽开始
  const handleDragStart = (category: string) => {
    if (category === '全部') return; // 不允许拖拽"全部"
    setDraggedCategory(category);
  };

  // 处理拖拽结束
  const handleDragEnd = () => {
    setDraggedCategory(null);
  };

  // 处理拖拽悬停
  const handleDragOver = (e: React.DragEvent, targetCategory: string) => {
    e.preventDefault();
    if (!draggedCategory || draggedCategory === targetCategory || targetCategory === '全部') {
      return;
    }

    const currentOrder = categoryOrder.length > 0 ? categoryOrder : allCategories.filter(c => c !== '全部');
    const draggedIndex = currentOrder.indexOf(draggedCategory);
    const targetIndex = currentOrder.indexOf(targetCategory);

    if (draggedIndex === -1 || targetIndex === -1) return;

    const newOrder = [...currentOrder];
    newOrder.splice(draggedIndex, 1);
    newOrder.splice(targetIndex, 0, draggedCategory);
    
    // 确保 System 和 Other 在最后
    const systemIndex = newOrder.indexOf('System');
    const otherIndex = newOrder.indexOf('Other');
    if (systemIndex !== -1 && systemIndex < newOrder.length - 2) {
      newOrder.splice(systemIndex, 1);
      newOrder.push('System');
    }
    if (otherIndex !== -1 && otherIndex < newOrder.length - 1) {
      newOrder.splice(otherIndex, 1);
      newOrder.push('Other');
    }

    saveCategoryOrder(newOrder);
  };

  // 筛选应用：先按分类，再按搜索词
  const filteredApps = apps.filter((app) => {
    // 分类筛选
    if (selectedTab !== '全部' && app.category !== selectedTab) {
      return false;
    }
    
    // 搜索筛选
    if (searchTerm) {
      const searchLower = searchTerm.toLowerCase();
      return (
        app.name.toLowerCase().includes(searchLower) ||
        app.processName.toLowerCase().includes(searchLower) ||
        (app.subCategory && app.subCategory.toLowerCase().includes(searchLower))
      );
    }
    
    return true;
  });

  // 编辑对话框中的分类列表（不包含"全部"）
  const categories = allCategories.filter(cat => cat !== '全部');

  if (loading) {
    return (
      <Box display="flex" justifyContent="center" alignItems="center" minHeight="400px">
        <CircularProgress />
      </Box>
    );
  }

  return (
    <Box>
      <Box display="flex" justifyContent="space-between" alignItems="center" mb={2}>
        <Typography variant="h4">
          应用列表
        </Typography>
        <Box display="flex" gap={2}>
          <Button
            variant="outlined"
            onClick={handleCleanDuplicates}
            disabled={scanning || apps.length === 0}
          >
            清理重复
          </Button>
          <Button
            variant="outlined"
            color="warning"
            onClick={handleClearAndRescan}
            disabled={scanning}
          >
            清空并重新扫描
          </Button>
          <Button
            variant="contained"
            startIcon={<RefreshIcon />}
            onClick={handleScanApps}
            disabled={scanning}
          >
            {scanning ? '扫描中...' : '扫描 Windows 应用'}
          </Button>
        </Box>
      </Box>
      
      {apps.length === 0 && !loading && (
        <Alert severity="info" sx={{ mb: 3 }}>
          还没有应用数据。点击"扫描 Windows 应用"按钮来扫描系统中已安装的应用。
        </Alert>
      )}

      {/* 分类标签页 - 支持拖拽排序 */}
      <Paper sx={{ mb: 3, mt: 2 }}>
        <Tabs
          value={selectedTab}
          onChange={(_, newValue) => setSelectedTab(newValue)}
          variant="scrollable"
          scrollButtons="auto"
          sx={{ borderBottom: 1, borderColor: 'divider' }}
        >
          {allCategories.map((category) => (
            <Tab
              key={category}
              label={
                <Box
                  draggable={category !== '全部'}
                  onDragStart={() => handleDragStart(category)}
                  onDragEnd={handleDragEnd}
                  onDragOver={(e) => handleDragOver(e, category)}
                  sx={{
                    cursor: category !== '全部' ? 'grab' : 'default',
                    opacity: draggedCategory === category ? 0.5 : 1,
                    '&:active': {
                      cursor: category !== '全部' ? 'grabbing' : 'default',
                    },
                  }}
                >
                  <Badge badgeContent={category === '全部' ? apps.length : categoryCounts[category] || 0} color="primary">
                    {category}
                  </Badge>
                </Box>
              }
              value={category}
            />
          ))}
        </Tabs>
      </Paper>

      {/* 搜索框 */}
      <Box sx={{ mb: 3 }}>
        <TextField
          fullWidth
          label="搜索应用"
          variant="outlined"
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          sx={{ maxWidth: 400 }}
          placeholder="搜索应用名称、进程名或子分类..."
        />
      </Box>

      {/* 统计信息 */}
      {selectedTab !== '全部' && (
        <Box sx={{ mb: 2 }}>
          <Typography variant="body2" color="textSecondary">
            当前分类：{selectedTab} ({filteredApps.length} 个应用)
          </Typography>
        </Box>
      )}

      {/* 应用列表 */}
      {filteredApps.length === 0 ? (
        <Alert severity="info">
          {searchTerm ? '没有找到匹配的应用' : `当前分类下没有应用`}
        </Alert>
      ) : (
        <Grid container spacing={2}>
          {filteredApps.map((app) => (
            <Grid item xs={12} sm={6} md={4} key={app.id}>
              <Card>
                <CardContent>
                  <Box display="flex" alignItems="center" justifyContent="space-between">
                    <Box display="flex" alignItems="center" flex={1}>
                      <Avatar sx={{ mr: 2, bgcolor: 'primary.main' }}>
                        {app.name.charAt(0).toUpperCase()}
                      </Avatar>
                      <Box flex={1}>
                      <Typography variant="h6">{app.name}</Typography>
                      {app.processName && app.processName !== app.name && (
                        <Typography variant="body2" color="textSecondary" sx={{ fontSize: '0.75rem' }}>
                          进程: {app.processName}
                        </Typography>
                      )}
                        <Box sx={{ mt: 1, display: 'flex', gap: 0.5, flexWrap: 'wrap' }}>
                          <Chip
                            label={app.category}
                            size="small"
                            color={app.category === 'Games' ? 'error' : app.category === 'System' ? 'default' : 'primary'}
                          />
                          {app.subCategory && (
                            <Chip
                              label={app.subCategory}
                              size="small"
                              variant="outlined"
                              color="secondary"
                            />
                          )}
                        </Box>
                      </Box>
                    </Box>
                    <IconButton onClick={(e) => handleMenuOpen(e, app)}>
                      <MoreVertIcon />
                    </IconButton>
                  </Box>
                </CardContent>
              </Card>
            </Grid>
          ))}
        </Grid>
      )}

      <Menu anchorEl={anchorEl} open={Boolean(anchorEl)} onClose={handleMenuClose}>
        <MenuItem onClick={handleEditCategory}>编辑分类</MenuItem>
      </Menu>

      <Dialog open={editDialogOpen} onClose={() => setEditDialogOpen(false)}>
        <DialogTitle>编辑应用分类</DialogTitle>
        <DialogContent>
          <FormControl fullWidth sx={{ mt: 2 }}>
            <InputLabel>分类</InputLabel>
            <Select
              value={selectedCategory}
              onChange={(e) => setSelectedCategory(e.target.value)}
              label="分类"
            >
              {categories.map((cat) => (
                <MenuItem key={cat} value={cat}>
                  {cat}
                </MenuItem>
              ))}
            </Select>
          </FormControl>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setEditDialogOpen(false)}>取消</Button>
          <Button onClick={handleSaveCategory} variant="contained">
            保存
          </Button>
        </DialogActions>
      </Dialog>

      <Snackbar
        open={snackbar.open}
        autoHideDuration={3000}
        onClose={() => setSnackbar({ ...snackbar, open: false })}
      >
        <Alert 
          onClose={() => setSnackbar({ ...snackbar, open: false })} 
          severity={snackbar.severity}
          sx={{ width: '100%' }}
        >
          {snackbar.message}
        </Alert>
      </Snackbar>
    </Box>
  );
}

export default AppList;

