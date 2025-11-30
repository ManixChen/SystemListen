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
  ToggleButton,
  ToggleButtonGroup,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Paper,
  Tooltip,
} from '@mui/material';
import MoreVertIcon from '@mui/icons-material/MoreVert';
import RefreshIcon from '@mui/icons-material/Refresh';
import PlayArrowIcon from '@mui/icons-material/PlayArrow';
import DeleteIcon from '@mui/icons-material/Delete';
import ViewModuleIcon from '@mui/icons-material/ViewModule';
import ViewListIcon from '@mui/icons-material/ViewList';
import { useAppStore, App } from '../../stores/appStore';

type ViewMode = 'grid' | 'list';

function AppList() {
  const { apps, setApps, loading, setLoading } = useAppStore();
  const [searchTerm, setSearchTerm] = useState('');
  const [anchorEl, setAnchorEl] = useState<null | HTMLElement>(null);
  const [selectedApp, setSelectedApp] = useState<App | null>(null);
  const [editDialogOpen, setEditDialogOpen] = useState(false);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState('');
  const [scanning, setScanning] = useState(false);
  const [viewMode, setViewMode] = useState<ViewMode>('grid');
  const [snackbar, setSnackbar] = useState<{ open: boolean; message: string; severity: 'success' | 'error' }>({
    open: false,
    message: '',
    severity: 'success',
  });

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

  const handleLaunchApp = async (app: App) => {
    if (!window.electronAPI) {
      setSnackbar({ 
        open: true, 
        message: 'Electron API 未初始化', 
        severity: 'error' 
      });
      return;
    }

    try {
      const result = await window.electronAPI.launchApp(app.id);
      if (result.success) {
        setSnackbar({ open: true, message: result.message || '应用已启动', severity: 'success' });
      } else {
        setSnackbar({ open: true, message: result.message || '启动失败', severity: 'error' });
      }
    } catch (error) {
      console.error('Error launching app:', error);
      setSnackbar({ 
        open: true, 
        message: `启动失败: ${error}`, 
        severity: 'error' 
      });
    }
  };

  const handleDeleteApp = () => {
    if (selectedApp) {
      setDeleteDialogOpen(true);
    }
    handleMenuClose();
  };

  const handleConfirmDelete = async () => {
    if (selectedApp && window.electronAPI) {
      try {
        const result = await window.electronAPI.deleteApp(selectedApp.id);
        if (result.success) {
          setSnackbar({ open: true, message: result.message || '应用已删除', severity: 'success' });
          await loadApps();
        } else {
          setSnackbar({ open: true, message: result.message || '删除失败', severity: 'error' });
        }
      } catch (error) {
        console.error('Error deleting app:', error);
        setSnackbar({ 
          open: true, 
          message: `删除失败: ${error}`, 
          severity: 'error' 
        });
      }
    }
    setDeleteDialogOpen(false);
    setSelectedApp(null);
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

  const filteredApps = apps.filter(
    (app) =>
      app.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      app.processName.toLowerCase().includes(searchTerm.toLowerCase())
  );

  // 预定义的分类列表
  const predefinedCategories = [
    'Games',
    'Office',
    'System',
    'Development',
    'Media',
    'Education',
    'Social',
    'Browser',
    'Other',
  ];
  
  // 合并预定义分类和已有应用分类
  const existingCategories = Array.from(new Set(apps.map((app) => app.category)));
  const categories = Array.from(new Set([...predefinedCategories, ...existingCategories]));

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
        <Box display="flex" gap={2} alignItems="center">
          <ToggleButtonGroup
            value={viewMode}
            exclusive
            onChange={(_, newMode) => {
              if (newMode !== null) {
                setViewMode(newMode);
              }
            }}
            size="small"
          >
            <ToggleButton value="grid">
              <ViewModuleIcon />
            </ToggleButton>
            <ToggleButton value="list">
              <ViewListIcon />
            </ToggleButton>
          </ToggleButtonGroup>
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

      <Box sx={{ mb: 3, mt: 2 }}>
        <TextField
          fullWidth
          label="搜索应用"
          variant="outlined"
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          sx={{ maxWidth: 400 }}
        />
      </Box>

      {viewMode === 'grid' ? (
        <Grid container spacing={2}>
          {filteredApps.map((app) => (
            <Grid item xs={12} sm={6} md={4} key={app.id}>
              <Card sx={{ height: '100%', display: 'flex', flexDirection: 'column' }}>
                <CardContent sx={{ flex: 1, display: 'flex', flexDirection: 'column', minHeight: 140 }}>
                  <Box display="flex" alignItems="center" justifyContent="space-between" flex={1}>
                    <Box display="flex" alignItems="center" flex={1}>
                      <Avatar sx={{ mr: 2, bgcolor: 'primary.main' }}>
                        {app.name.charAt(0).toUpperCase()}
                      </Avatar>
                      <Box flex={1}>
                        <Typography variant="h6" noWrap>{app.name}</Typography>
                        <Typography variant="body2" color="textSecondary" noWrap>
                          {app.processName}
                        </Typography>
                        <Chip
                          label={app.category}
                          size="small"
                          sx={{ mt: 1 }}
                          color={app.category === 'Games' ? 'error' : 'default'}
                        />
                      </Box>
                    </Box>
                    <Box display="flex" flexDirection="column" gap={0.5}>
                      <Tooltip title="打开应用">
                        <IconButton 
                          size="small" 
                          onClick={() => handleLaunchApp(app)}
                          color="primary"
                        >
                          <PlayArrowIcon />
                        </IconButton>
                      </Tooltip>
                      <IconButton 
                        size="small" 
                        onClick={(e) => handleMenuOpen(e, app)}
                      >
                        <MoreVertIcon />
                      </IconButton>
                    </Box>
                  </Box>
                </CardContent>
              </Card>
            </Grid>
          ))}
        </Grid>
      ) : (
        <TableContainer component={Paper}>
          <Table>
            <TableHead>
              <TableRow>
                <TableCell>应用名称</TableCell>
                <TableCell>进程名</TableCell>
                <TableCell>分类</TableCell>
                <TableCell align="right">操作</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {filteredApps.map((app) => (
                <TableRow key={app.id} hover>
                  <TableCell>
                    <Box display="flex" alignItems="center" gap={1}>
                      <Avatar sx={{ width: 32, height: 32, bgcolor: 'primary.main' }}>
                        {app.name.charAt(0).toUpperCase()}
                      </Avatar>
                      <Typography variant="body1">{app.name}</Typography>
                    </Box>
                  </TableCell>
                  <TableCell>
                    <Typography variant="body2" color="textSecondary">
                      {app.processName}
                    </Typography>
                  </TableCell>
                  <TableCell>
                    <Chip
                      label={app.category}
                      size="small"
                      color={app.category === 'Games' ? 'error' : 'default'}
                    />
                  </TableCell>
                  <TableCell align="right">
                    <Box display="flex" gap={1} justifyContent="flex-end">
                      <Tooltip title="打开应用">
                        <IconButton 
                          size="small" 
                          onClick={() => handleLaunchApp(app)}
                          color="primary"
                        >
                          <PlayArrowIcon />
                        </IconButton>
                      </Tooltip>
                      <IconButton 
                        size="small" 
                        onClick={(e) => handleMenuOpen(e, app)}
                      >
                        <MoreVertIcon />
                      </IconButton>
                    </Box>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      )}

      <Menu anchorEl={anchorEl} open={Boolean(anchorEl)} onClose={handleMenuClose}>
        <MenuItem onClick={handleEditCategory}>编辑分类</MenuItem>
        <MenuItem onClick={handleDeleteApp} sx={{ color: 'error.main' }}>
          <DeleteIcon sx={{ mr: 1, fontSize: 20 }} />
          删除应用
        </MenuItem>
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

      <Dialog open={deleteDialogOpen} onClose={() => setDeleteDialogOpen(false)}>
        <DialogTitle>确认删除</DialogTitle>
        <DialogContent>
          <Typography>
            确定要删除应用 "{selectedApp?.name}" 吗？此操作无法撤销。
          </Typography>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDeleteDialogOpen(false)}>取消</Button>
          <Button onClick={handleConfirmDelete} variant="contained" color="error">
            删除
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

