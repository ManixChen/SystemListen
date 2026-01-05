import { useEffect, useState } from 'react';
import {
  Box,
  Typography,
  TextField,
  Card,
  CardContent,
  Grid,
  Chip,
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
import AddIcon from '@mui/icons-material/Add';
import { useAppStore, App } from '../../stores/appStore';
import { useAuthStore } from '../../stores/authStore';

type ViewMode = 'grid' | 'list';

function AppList() {
  const { apps, setApps, loading, setLoading } = useAppStore();
  const { hasPermission } = useAuthStore();
  const [searchTerm, setSearchTerm] = useState('');
  const [anchorEl, setAnchorEl] = useState<null | HTMLElement>(null);
  const [selectedApp, setSelectedApp] = useState<App | null>(null);
  const [editDialogOpen, setEditDialogOpen] = useState(false);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [addAppDialogOpen, setAddAppDialogOpen] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState('');
  const [scanning, setScanning] = useState(false);
  const [viewMode, setViewMode] = useState<ViewMode>('grid');
  const [newAppData, setNewAppData] = useState({
    name: '',
    processName: '',
    path: '',
    category: 'Other',
    iconPath: '',
  });
  const [selectingFile, setSelectingFile] = useState(false);
  const [selectedLetter, setSelectedLetter] = useState<string | null>(null);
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

  const handleSelectFile = async () => {
    if (!window.electronAPI || !window.electronAPI.selectExeFile) {
      setSnackbar({ open: true, message: '文件选择功能不可用', severity: 'error' });
      return;
    }

    setSelectingFile(true);
    try {
      const result = await window.electronAPI.selectExeFile();
      if (result.success && result.data) {
        setNewAppData({
          name: result.data.name || '',
          processName: result.data.processName || '',
          path: result.data.path || '',
          category: newAppData.category, // 保留用户选择的分类
          iconPath: result.data.iconPath || result.data.path || '',
        });
        setSnackbar({ open: true, message: '文件选择成功，信息已自动填充', severity: 'success' });
      } else {
        if (result.message !== '未选择文件') {
          setSnackbar({ open: true, message: result.message || '选择文件失败', severity: 'error' });
        }
      }
    } catch (error) {
      console.error('Error selecting file:', error);
      setSnackbar({ 
        open: true, 
        message: `选择文件失败: ${error}`, 
        severity: 'error' 
      });
    } finally {
      setSelectingFile(false);
    }
  };

  const handleAddApp = async () => {
    if (!newAppData.name || !newAppData.processName) {
      setSnackbar({ open: true, message: '请填写应用名称和进程名，或点击"选择应用程序"按钮自动填充', severity: 'error' });
      return;
    }

    try {
      if (window.electronAPI && window.electronAPI.addApp) {
        const result = await window.electronAPI.addApp({
          name: newAppData.name,
          processName: newAppData.processName,
          path: newAppData.path || '',
          category: newAppData.category,
          iconPath: newAppData.iconPath || newAppData.path || '',
        });
        
        if (result.success) {
          setSnackbar({ open: true, message: '应用添加成功', severity: 'success' });
          setAddAppDialogOpen(false);
          setNewAppData({
            name: '',
            processName: '',
            path: '',
            category: 'Other',
            iconPath: '',
          });
          await loadApps();
        } else {
          setSnackbar({ open: true, message: result.message || '添加失败', severity: 'error' });
        }
      }
    } catch (error) {
      console.error('Error adding app:', error);
      setSnackbar({ 
        open: true, 
        message: `添加失败: ${error}`, 
        severity: 'error' 
      });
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

  // 获取应用名称的首字母（支持中文和英文）
  const getFirstLetter = (name: string): string => {
    const firstChar = name.trim().charAt(0).toUpperCase();
    // 如果是英文字母，返回字母
    if (/[A-Z]/.test(firstChar)) {
      return firstChar;
    }
    // 如果是中文字符，使用拼音首字母（简化处理，使用Unicode范围判断）
    if (/[\u4e00-\u9fa5]/.test(firstChar)) {
      // 这里简化处理，实际可以使用拼音库
      // 暂时返回"#"作为中文的标识
      return '#';
    }
    // 其他字符返回"#"
    return '#';
  };

  // 生成字母索引列表（A-Z + #）
  const alphabetIndex = ['#', ...Array.from({ length: 26 }, (_, i) => String.fromCharCode(65 + i))];

  // 先按搜索条件过滤
  const searchFilteredApps = apps.filter(
    (app) =>
      app.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      app.processName.toLowerCase().includes(searchTerm.toLowerCase())
  );

  // 按字母分组应用（基于搜索过滤后的结果）
  const appsByLetter = searchFilteredApps.reduce((acc, app) => {
    const letter = getFirstLetter(app.name);
    if (!acc[letter]) {
      acc[letter] = [];
    }
    acc[letter].push(app);
    return acc;
  }, {} as Record<string, App[]>);

  // 最终过滤应用（支持字母筛选）
  const filteredApps = searchFilteredApps.filter(
    (app) => {
      // 如果选择了字母，只显示该字母开头的应用
      if (selectedLetter) {
        const firstLetter = getFirstLetter(app.name);
        return firstLetter === selectedLetter;
      }
      
      return true;
    }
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
        <Typography variant="h4" sx={{ color: '#000', fontWeight: 700 }}>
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
          {hasPermission('edit') && (
            <Button
              variant="outlined"
              startIcon={<AddIcon />}
              onClick={() => {
                setNewAppData({
                  name: '',
                  processName: '',
                  path: '',
                  category: 'Other',
                  iconPath: '',
                });
                setAddAppDialogOpen(true);
              }}
            >
              手动添加应用
            </Button>
          )}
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
          onChange={(e) => {
            setSearchTerm(e.target.value);
            // 搜索时清除字母筛选
            if (e.target.value) {
              setSelectedLetter(null);
            }
          }}
          sx={{ maxWidth: 400 }}
        />
      </Box>

      <Box display="flex" gap={2}>
        {/* 字母索引侧边栏 */}
        <Box
          sx={{
            width: 40,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: 0.5,
            position: 'sticky',
            top: 80,
            height: 'fit-content',
            maxHeight: 'calc(100vh - 120px)',
            overflowY: 'auto',
            '&::-webkit-scrollbar': {
              width: '4px',
            },
            '&::-webkit-scrollbar-thumb': {
              backgroundColor: 'rgba(0,0,0,0.2)',
              borderRadius: '2px',
            },
          }}
        >
          {alphabetIndex.map((letter) => {
            const hasApps = appsByLetter[letter] && appsByLetter[letter].length > 0;
            return (
              <Button
                key={letter}
                onClick={() => {
                  if (hasApps) {
                    setSelectedLetter(selectedLetter === letter ? null : letter);
                    setSearchTerm(''); // 选择字母时清除搜索
                  }
                }}
                sx={{
                  minWidth: 32,
                  width: 32,
                  height: 32,
                  padding: 0,
                  fontSize: '0.75rem',
                  fontWeight: selectedLetter === letter ? 'bold' : 'normal',
                  color: selectedLetter === letter ? 'primary.main' : hasApps ? 'text.primary' : 'text.disabled',
                  backgroundColor: selectedLetter === letter ? 'action.selected' : 'transparent',
                  '&:hover': {
                    backgroundColor: hasApps ? 'action.hover' : 'transparent',
                  },
                  cursor: hasApps ? 'pointer' : 'default',
                }}
                disabled={!hasApps}
              >
                {letter}
              </Button>
            );
          })}
        </Box>

        {/* 应用列表 */}
        <Box flex={1}>
          {viewMode === 'grid' ? (
        <Grid container spacing={2}>
          {filteredApps.map((app) => (
            <Grid item xs={12} sm={6} md={4} lg={3} key={app.id}>
              <Card
                sx={{
                  height: '100%',
                  display: 'flex',
                  flexDirection: 'column',
                  transition: 'all 0.3s cubic-bezier(0.4, 0, 0.2, 1)',
                  '&:hover': {
                    transform: 'translateY(-8px)',
                  },
                }}
              >
                <CardContent sx={{ flex: 1, display: 'flex', flexDirection: 'column', minHeight: 140, p: 2.5 }}>
                  <Box display="flex" alignItems="flex-start" justifyContent="space-between" flex={1}>
                    <Box display="flex" flexDirection="column" flex={1} minWidth={0}>
                      <Tooltip title={app.name} arrow>
                        <Typography 
                          variant="h6" 
                          sx={{ 
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                            display: '-webkit-box',
                            WebkitLineClamp: 2,
                            WebkitBoxOrient: 'vertical',
                            wordBreak: 'break-word',
                            mb: 0.5,
                          }}
                        >
                          {app.name}
                        </Typography>
                      </Tooltip>
                      <Tooltip title={app.processName} arrow>
                        <Typography 
                          variant="body2" 
                          color="textSecondary"
                          sx={{
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                            display: '-webkit-box',
                            WebkitLineClamp: 1,
                            WebkitBoxOrient: 'vertical',
                            mb: 1,
                          }}
                        >
                          {app.processName}
                        </Typography>
                      </Tooltip>
                      <Chip
                        label={app.category}
                        size="small"
                        sx={{ width: 'fit-content' }}
                        color={app.category === 'Games' ? 'error' : 'default'}
                      />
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
                    <Tooltip title={app.name} arrow>
                      <Typography 
                        variant="body1"
                        sx={{
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                          display: '-webkit-box',
                          WebkitLineClamp: 2,
                          WebkitBoxOrient: 'vertical',
                          wordBreak: 'break-word',
                          maxWidth: 300,
                        }}
                      >
                        {app.name}
                      </Typography>
                    </Tooltip>
                  </TableCell>
                  <TableCell>
                    <Tooltip title={app.processName} arrow>
                      <Typography 
                        variant="body2" 
                        color="textSecondary"
                        sx={{
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                          whiteSpace: 'nowrap',
                          maxWidth: 200,
                        }}
                      >
                        {app.processName}
                      </Typography>
                    </Tooltip>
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
        </Box>
      </Box>

      <Menu anchorEl={anchorEl} open={Boolean(anchorEl)} onClose={handleMenuClose}>
        {hasPermission('edit') && (
          <>
            <MenuItem onClick={handleEditCategory}>编辑分类</MenuItem>
            <MenuItem onClick={handleDeleteApp} sx={{ color: 'error.main' }}>
              <DeleteIcon sx={{ mr: 1, fontSize: 20 }} />
              删除应用
            </MenuItem>
          </>
        )}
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

      {/* 手动添加应用对话框 */}
      <Dialog open={addAppDialogOpen} onClose={() => setAddAppDialogOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle>手动添加应用</DialogTitle>
        <DialogContent>
          <Box sx={{ mb: 2, mt: 1 }}>
            <Button
              variant="outlined"
              fullWidth
              startIcon={<AddIcon />}
              onClick={handleSelectFile}
              disabled={selectingFile}
              sx={{ mb: 2 }}
            >
              {selectingFile ? '正在选择...' : '选择应用程序（推荐）'}
            </Button>
            <Typography variant="caption" color="textSecondary" sx={{ display: 'block', textAlign: 'center' }}>
              点击按钮选择 .exe 文件，系统将自动填充应用信息
            </Typography>
          </Box>
          
          <TextField
            fullWidth
            label="应用名称"
            value={newAppData.name}
            onChange={(e) => setNewAppData({ ...newAppData, name: e.target.value })}
            margin="normal"
            required
            helperText="应用的显示名称（选择文件后自动填充）"
          />
          <TextField
            fullWidth
            label="进程名"
            value={newAppData.processName}
            onChange={(e) => setNewAppData({ ...newAppData, processName: e.target.value })}
            margin="normal"
            required
            helperText="例如: notepad.exe（选择文件后自动填充）"
          />
          <TextField
            fullWidth
            label="应用路径"
            value={newAppData.path}
            onChange={(e) => setNewAppData({ ...newAppData, path: e.target.value })}
            margin="normal"
            helperText="可执行文件的完整路径（选择文件后自动填充）"
            InputProps={{
              readOnly: true,
            }}
          />
          <FormControl fullWidth margin="normal">
            <InputLabel>分类</InputLabel>
            <Select
              value={newAppData.category}
              onChange={(e) => setNewAppData({ ...newAppData, category: e.target.value })}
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
          <Button onClick={() => setAddAppDialogOpen(false)}>取消</Button>
          <Button 
            onClick={handleAddApp} 
            variant="contained"
            disabled={!newAppData.name || !newAppData.processName}
          >
            添加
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

