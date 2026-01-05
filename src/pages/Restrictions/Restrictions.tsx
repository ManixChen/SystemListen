import { useEffect, useState } from 'react';
import {
  Box,
  Typography,
  Card,
  CardContent,
  Button,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  TextField,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  Switch,
  FormControlLabel,
  CircularProgress,
  Chip,
  LinearProgress,
  IconButton,
  Alert,
  Grid,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Paper,
  Autocomplete,
} from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import EditIcon from '@mui/icons-material/Edit';
import DeleteIcon from '@mui/icons-material/Delete';
import HistoryIcon from '@mui/icons-material/History';
import { useAppStore } from '../../stores/appStore';
import { useAuthStore } from '../../stores/authStore';

interface RestrictionStats {
  usageCount: number;
  totalDuration: number;
  remainingCount: number | null;
  remainingDuration: number | null;
}

function Restrictions() {
  const { apps } = useAppStore();
  const { hasPermission } = useAuthStore();
  const [rules, setRules] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [statsLoading, setStatsLoading] = useState<{ [key: number]: boolean }>({});
  const [stats, setStats] = useState<{ [key: number]: RestrictionStats }>({});
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingRule, setEditingRule] = useState<any | null>(null);
  const [logsDialogOpen, setLogsDialogOpen] = useState(false);
  const [usageLogs, setUsageLogs] = useState<any[]>([]);
  const [logsLoading, setLogsLoading] = useState(false);
  const [viewingAppId, setViewingAppId] = useState<string | null>(null);
  const [formData, setFormData] = useState({
    ruleType: 'app' as 'app' | 'category',
    appId: '',
    category: '',
    maxDailyDuration: '',
    maxSingleDuration: '',
    maxDailyCount: '',
    allowedTimeStart: '',
    allowedTimeEnd: '',
    isEnabled: true,
  });

  useEffect(() => {
    loadRules();
    // 每3秒刷新一次统计，确保实时更新
    const interval = setInterval(() => {
      loadStats();
    }, 3000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    if (rules.length > 0) {
      loadStats();
    }
  }, [rules]);

  const loadRules = async () => {
    try {
      if (window.electronAPI) {
        const ruleList = await window.electronAPI.getRestrictionRules();
        setRules(ruleList);
      }
    } catch (error) {
      console.error('Error loading rules:', error);
    } finally {
      setLoading(false);
    }
  };

  const loadStats = async () => {
    if (!window.electronAPI) return;

    for (const rule of rules) {
      if (!rule.isEnabled) continue;

      setStatsLoading(prev => ({ ...prev, [rule.id]: true }));
      try {
        let statsData: RestrictionStats | null = null;
        
        if (rule.ruleType === 'app' && rule.appId) {
          statsData = await window.electronAPI.getAppRestrictionStats(rule.appId, rule.id);
        } else if (rule.ruleType === 'category' && rule.category) {
          statsData = await window.electronAPI.getCategoryRestrictionStats(rule.category, rule.id);
        }

        if (statsData) {
          setStats(prev => ({ ...prev, [rule.id]: statsData! }));
        }
      } catch (error) {
        console.error(`Error loading stats for rule ${rule.id}:`, error);
      } finally {
        setStatsLoading(prev => ({ ...prev, [rule.id]: false }));
      }
    }
  };

  const handleAdd = () => {
    setEditingRule(null);
    resetForm();
    setDialogOpen(true);
  };

  const handleEdit = (rule: any) => {
    setEditingRule(rule);
    setFormData({
      ruleType: rule.ruleType,
      appId: rule.appId || '',
      category: rule.category || '',
      maxDailyDuration: rule.maxDailyDuration ? Math.floor(rule.maxDailyDuration / 60).toString() : '',
      maxSingleDuration: rule.maxSingleDuration ? Math.floor(rule.maxSingleDuration / 60).toString() : '',
      maxDailyCount: rule.maxDailyCount ? rule.maxDailyCount.toString() : '',
      allowedTimeStart: rule.allowedTimeStart || '',
      allowedTimeEnd: rule.allowedTimeEnd || '',
      isEnabled: rule.isEnabled === 1,
    });
    setDialogOpen(true);
  };

  const handleSave = async () => {
    try {
      if (window.electronAPI) {
        const rule = {
          ...(editingRule ? { id: editingRule.id } : {}),
          ...formData,
          maxDailyDuration: formData.maxDailyDuration ? parseInt(formData.maxDailyDuration) * 60 : undefined,
          maxSingleDuration: formData.maxSingleDuration ? parseInt(formData.maxSingleDuration) * 60 : undefined,
          maxDailyCount: formData.maxDailyCount ? parseInt(formData.maxDailyCount) : undefined,
          isEnabled: formData.isEnabled ? 1 : 0,
        };
        const success = await window.electronAPI.setRestrictionRule(rule);
        if (success) {
          await loadRules();
          setDialogOpen(false);
          resetForm();
        }
      }
    } catch (error) {
      console.error('Error saving rule:', error);
    }
  };

  const handleViewLogs = async (appId: string) => {
    setViewingAppId(appId);
    setLogsDialogOpen(true);
    setLogsLoading(true);
    try {
      if (window.electronAPI && window.electronAPI.getAppUsageLogs) {
        const logs = await window.electronAPI.getAppUsageLogs(appId, 100);
        setUsageLogs(logs);
      }
    } catch (error) {
      console.error('Error loading usage logs:', error);
    } finally {
      setLogsLoading(false);
    }
  };

  const formatDateTime = (timestamp: number) => {
    const date = new Date(timestamp);
    return date.toLocaleString('zh-CN', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
  };

  const formatDuration = (seconds?: number): string => {
    if (!seconds || seconds === 0) return '进行中';
    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    const secs = seconds % 60;
    if (hours > 0) {
      return `${hours}小时${minutes}分钟${secs}秒`;
    } else if (minutes > 0) {
      return `${minutes}分钟${secs}秒`;
    } else {
      return `${secs}秒`;
    }
  };

  const handleDelete = async (ruleId: number) => {
    if (!window.confirm('确定要删除这个限制规则吗？')) {
      return;
    }
    try {
      if (window.electronAPI) {
        const success = await window.electronAPI.deleteRestrictionRule(ruleId);
        if (success) {
          await loadRules();
        }
      }
    } catch (error) {
      console.error('Error deleting rule:', error);
    }
  };

  const resetForm = () => {
    setFormData({
      ruleType: 'app',
      appId: '',
      category: '',
      maxDailyDuration: '',
      maxSingleDuration: '',
      maxDailyCount: '',
      allowedTimeStart: '',
      allowedTimeEnd: '',
      isEnabled: true,
    });
  };

  const getProgressPercentage = (used: number, total: number | null): number => {
    if (!total || total === 0) return 0;
    return Math.min(100, (used / total) * 100);
  };

  const categories = Array.from(new Set(apps.map((app) => app.category)));

  if (loading) {
    return (
      <Box display="flex" justifyContent="center" alignItems="center" minHeight="400px">
        <CircularProgress />
      </Box>
    );
  }

  return (
    <Box>
      <Box display="flex" justifyContent="space-between" alignItems="center" mb={3}>
        <Typography variant="h4" sx={{ color: '#000', fontWeight: 700 }}>应用限制管理</Typography>
        {hasPermission('edit') && (
          <Button
            variant="contained"
            startIcon={<AddIcon />}
            onClick={handleAdd}
          >
            添加限制规则
          </Button>
        )}
      </Box>

      {rules.length === 0 ? (
        <Card>
          <CardContent>
            <Typography color="textSecondary" align="center">
              暂无限制规则，点击"添加限制规则"创建
            </Typography>
          </CardContent>
        </Card>
      ) : (
        <Grid container spacing={2}>
          {rules.map((rule) => {
            const ruleStats = stats[rule.id];
            const isLoading = statsLoading[rule.id];
            const app = rule.ruleType === 'app' ? apps.find((a) => a.id === rule.appId) : null;
            
            return (
              <Grid item xs={12} md={6} key={rule.id}>
                <Card sx={{ height: '100%' }}>
                  <CardContent>
                    <Box display="flex" justifyContent="space-between" alignItems="flex-start" mb={2}>
                      <Box flex={1}>
                        <Typography variant="h6" gutterBottom>
                          {rule.ruleType === 'app'
                            ? app?.name || '未知应用'
                            : rule.category}
                        </Typography>
                        <Box display="flex" gap={1} mb={1}>
                          <Chip
                            label={rule.ruleType === 'app' ? '应用限制' : '分类限制'}
                            size="small"
                            color="primary"
                          />
                          <Chip
                            label={rule.isEnabled === 1 ? '已启用' : '已禁用'}
                            size="small"
                            color={rule.isEnabled === 1 ? 'success' : 'default'}
                          />
                        </Box>
                      </Box>
                      <Box>
                        {rule.ruleType === 'app' && rule.appId && (
                          <IconButton
                            size="small"
                            onClick={() => handleViewLogs(rule.appId)}
                            color="info"
                            title="查看使用日志"
                          >
                            <HistoryIcon />
                          </IconButton>
                        )}
                        {hasPermission('edit') && (
                          <>
                            <IconButton
                              size="small"
                              onClick={() => handleEdit(rule)}
                              color="primary"
                            >
                              <EditIcon />
                            </IconButton>
                            <IconButton
                              size="small"
                              onClick={() => handleDelete(rule.id!)}
                              color="error"
                            >
                              <DeleteIcon />
                            </IconButton>
                          </>
                        )}
                      </Box>
                    </Box>

                    {/* 限制规则说明 */}
                    <Box mb={2}>
                      {rule.maxDailyDuration && (
                        <Typography variant="body2" color="textSecondary" gutterBottom>
                          每日最大时长: {Math.floor(rule.maxDailyDuration / 60)} 分钟
                        </Typography>
                      )}
                      {rule.maxSingleDuration && (
                        <Typography variant="body2" color="textSecondary" gutterBottom>
                          单次最大时长: {Math.floor(rule.maxSingleDuration / 60)} 分钟
                        </Typography>
                      )}
                      {rule.maxDailyCount && (
                        <Typography variant="body2" color="textSecondary" gutterBottom>
                          每日最大次数: {rule.maxDailyCount} 次
                        </Typography>
                      )}
                      {rule.allowedTimeStart && rule.allowedTimeEnd && (
                        <Typography variant="body2" color="textSecondary" gutterBottom>
                          允许使用时间: {rule.allowedTimeStart} - {rule.allowedTimeEnd}
                        </Typography>
                      )}
                    </Box>

                    {/* 使用统计 */}
                    {rule.isEnabled === 1 && (
                      <Box>
                        {isLoading ? (
                          <CircularProgress size={20} />
                        ) : ruleStats ? (
                          <Box>
                            {/* 使用次数统计 */}
                            {rule.maxDailyCount && (
                              <Box mb={2}>
                                <Box display="flex" justifyContent="space-between" mb={0.5}>
                                  <Typography variant="body2" color="textSecondary">
                                    今日使用次数
                                  </Typography>
                                  <Typography variant="body2" fontWeight="bold">
                                    {ruleStats.usageCount} / {rule.maxDailyCount} 次
                                  </Typography>
                                </Box>
                                <LinearProgress
                                  variant="determinate"
                                  value={getProgressPercentage(ruleStats.usageCount, rule.maxDailyCount)}
                                  color={ruleStats.remainingCount === 0 ? 'error' : 'primary'}
                                  sx={{ height: 8, borderRadius: 4 }}
                                />
                                {ruleStats.remainingCount !== null && (
                                  <Typography variant="caption" color="textSecondary" mt={0.5} display="block">
                                    剩余 {ruleStats.remainingCount} 次
                                  </Typography>
                                )}
                              </Box>
                            )}

                            {/* 使用时长统计 */}
                            {rule.maxDailyDuration && (
                              <Box mb={2}>
                                <Box display="flex" justifyContent="space-between" mb={0.5}>
                                  <Typography variant="body2" color="textSecondary">
                                    今日使用时长
                                  </Typography>
                                  <Typography variant="body2" fontWeight="bold">
                                    {formatDuration(ruleStats.totalDuration)} / {formatDuration(rule.maxDailyDuration)}
                                  </Typography>
                                </Box>
                                <LinearProgress
                                  variant="determinate"
                                  value={getProgressPercentage(ruleStats.totalDuration, rule.maxDailyDuration)}
                                  color={ruleStats.remainingDuration === 0 ? 'error' : 'primary'}
                                  sx={{ height: 8, borderRadius: 4 }}
                                />
                                {ruleStats.remainingDuration !== null && (
                                  <Typography variant="caption" color="textSecondary" mt={0.5} display="block">
                                    剩余 {formatDuration(ruleStats.remainingDuration)}
                                  </Typography>
                                )}
                              </Box>
                            )}

                            {/* 警告提示 */}
                            {(ruleStats.remainingCount === 0 || ruleStats.remainingDuration === 0) && (
                              <Alert severity="warning" sx={{ mt: 1 }}>
                                已达到限制，应用将被锁定
                              </Alert>
                            )}
                          </Box>
                        ) : (
                          <Typography variant="body2" color="textSecondary">
                            暂无使用数据
                          </Typography>
                        )}
                      </Box>
                    )}
                  </CardContent>
                </Card>
              </Grid>
            );
          })}
        </Grid>
      )}

      <Dialog open={dialogOpen} onClose={() => setDialogOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle>{editingRule ? '编辑限制规则' : '添加限制规则'}</DialogTitle>
        <DialogContent>
          <FormControl fullWidth sx={{ mt: 2 }}>
            <InputLabel>规则类型</InputLabel>
            <Select
              value={formData.ruleType}
              onChange={(e) =>
                setFormData({ ...formData, ruleType: e.target.value as 'app' | 'category' })
              }
              label="规则类型"
            >
              <MenuItem value="app">应用限制</MenuItem>
              <MenuItem value="category">分类限制</MenuItem>
            </Select>
          </FormControl>

          {formData.ruleType === 'app' ? (
            <Autocomplete
              fullWidth
              options={apps}
              getOptionLabel={(option) => option.name}
              value={apps.find((app) => app.id === formData.appId) || null}
              onChange={(_, newValue) => {
                setFormData({ ...formData, appId: newValue?.id || '' });
              }}
              disabled={!!editingRule}
              sx={{ mt: 2 }}
              renderInput={(params) => (
                <TextField {...params} label="选择应用" placeholder="搜索应用名称..." />
              )}
              filterOptions={(options, { inputValue }) => {
                return options.filter((option) =>
                  option.name.toLowerCase().includes(inputValue.toLowerCase())
                );
              }}
            />
          ) : (
            <FormControl fullWidth sx={{ mt: 2 }}>
              <InputLabel>选择分类</InputLabel>
              <Select
                value={formData.category}
                onChange={(e) => setFormData({ ...formData, category: e.target.value })}
                label="选择分类"
                disabled={!!editingRule}
              >
                {categories.map((cat) => (
                  <MenuItem key={cat} value={cat}>
                    {cat}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>
          )}

          <TextField
            fullWidth
            label="每日最大时长（分钟）"
            type="number"
            value={formData.maxDailyDuration}
            onChange={(e) => setFormData({ ...formData, maxDailyDuration: e.target.value })}
            sx={{ mt: 2 }}
            helperText="设置该应用/分类每天最多可以使用多长时间"
          />

          <TextField
            fullWidth
            label="单次最大时长（分钟）"
            type="number"
            value={formData.maxSingleDuration}
            onChange={(e) => setFormData({ ...formData, maxSingleDuration: e.target.value })}
            sx={{ mt: 2 }}
            helperText="设置单次连续使用的最长时间，超过后将自动锁定"
          />

          <TextField
            fullWidth
            label="每日最大次数"
            type="number"
            value={formData.maxDailyCount}
            onChange={(e) => setFormData({ ...formData, maxDailyCount: e.target.value })}
            sx={{ mt: 2 }}
            helperText="设置该应用/分类每天最多可以打开多少次"
          />

          <Box sx={{ mt: 2, display: 'flex', gap: 2 }}>
            <TextField
              fullWidth
              label="允许使用开始时间"
              type="time"
              value={formData.allowedTimeStart}
              onChange={(e) => setFormData({ ...formData, allowedTimeStart: e.target.value })}
              InputLabelProps={{ shrink: true }}
              helperText="例如: 09:00"
            />
            <TextField
              fullWidth
              label="允许使用结束时间"
              type="time"
              value={formData.allowedTimeEnd}
              onChange={(e) => setFormData({ ...formData, allowedTimeEnd: e.target.value })}
              InputLabelProps={{ shrink: true }}
              helperText="例如: 22:00"
            />
          </Box>

          <FormControlLabel
            control={
              <Switch
                checked={formData.isEnabled}
                onChange={(e) => setFormData({ ...formData, isEnabled: e.target.checked })}
              />
            }
            label="启用此规则"
            sx={{ mt: 2 }}
          />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDialogOpen(false)}>取消</Button>
          <Button onClick={handleSave} variant="contained">
            {editingRule ? '保存' : '添加'}
          </Button>
        </DialogActions>
      </Dialog>

      {/* 使用日志对话框 */}
      <Dialog 
        open={logsDialogOpen} 
        onClose={() => setLogsDialogOpen(false)} 
        maxWidth="md" 
        fullWidth
      >
        <DialogTitle>
          使用日志 - {apps.find(a => a.id === viewingAppId)?.name || '未知应用'}
        </DialogTitle>
        <DialogContent>
          {logsLoading ? (
            <Box display="flex" justifyContent="center" p={3}>
              <CircularProgress />
            </Box>
          ) : usageLogs.length === 0 ? (
            <Typography color="textSecondary" align="center" p={3}>
              暂无使用记录
            </Typography>
          ) : (
            <TableContainer component={Paper} sx={{ maxHeight: 400 }}>
              <Table stickyHeader>
                <TableHead>
                  <TableRow>
                    <TableCell>开始时间</TableCell>
                    <TableCell>结束时间</TableCell>
                    <TableCell align="right">使用时长</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {usageLogs.map((log) => (
                    <TableRow key={log.id}>
                      <TableCell>{formatDateTime(log.startTime)}</TableCell>
                      <TableCell>
                        {log.endTime ? formatDateTime(log.endTime) : '进行中'}
                      </TableCell>
                      <TableCell align="right">{formatDuration(log.duration)}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableContainer>
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setLogsDialogOpen(false)}>关闭</Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}

export default Restrictions;
