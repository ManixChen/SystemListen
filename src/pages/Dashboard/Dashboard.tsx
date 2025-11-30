import { useEffect, useState } from 'react';
import { 
  Grid, 
  Card, 
  CardContent, 
  Typography, 
  Box, 
  CircularProgress,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Paper,
  Chip,
  Divider,
} from '@mui/material';
import AccessTimeIcon from '@mui/icons-material/AccessTime';
import AppsIcon from '@mui/icons-material/Apps';
import TrendingUpIcon from '@mui/icons-material/TrendingUp';
import PersonIcon from '@mui/icons-material/Person';
import HistoryIcon from '@mui/icons-material/History';
import { useAppStore } from '../../stores/appStore';
import { useAuthStore } from '../../stores/authStore';

interface UserActivityLog {
  id: number;
  userId: number;
  username: string;
  action: string;
  details?: string;
  ipAddress?: string;
  createdAt: number;
}

function Dashboard() {
  const { apps, activeApp } = useAppStore();
  const { user } = useAuthStore();
  const [todayUsage, setTodayUsage] = useState<any[]>([]);
  const [activityLogs, setActivityLogs] = useState<UserActivityLog[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadDashboardData();
    const interval = setInterval(() => {
      loadDashboardData();
    }, 5000);
    return () => clearInterval(interval);
  }, []);

  const loadDashboardData = async () => {
    try {
      if (window.electronAPI) {
        const usage = await window.electronAPI.getTodayUsage();
        setTodayUsage(usage);
        
        // 加载用户操作日志
        if (window.electronAPI.getUserActivityLogs) {
          const logs = await window.electronAPI.getUserActivityLogs(20, user?.id);
          setActivityLogs(logs);
        }
        
        setLoading(false);
      }
    } catch (error) {
      console.error('Error loading dashboard data:', error);
      setLoading(false);
    }
  };

  const totalTodayUsage = todayUsage.reduce((sum, item) => sum + (item.totalDuration || 0), 0);
  const totalApps = apps.length;
  const activeAppsCount = activeApp ? 1 : 0;

  const formatDuration = (seconds: number) => {
    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    return `${hours}小时 ${minutes}分钟`;
  };

  const formatAction = (action: string) => {
    const actionMap: Record<string, string> = {
      'login': '登录',
      'login_failed': '登录失败',
      'logout': '退出',
      'create_user': '创建用户',
      'update_user': '更新用户',
      'delete_user': '删除用户',
      'change_password': '修改密码',
      'update_role': '更新角色',
    };
    return actionMap[action] || action;
  };

  const getActionColor = (action: string) => {
    if (action === 'login') return 'success';
    if (action === 'login_failed') return 'error';
    if (action === 'logout') return 'default';
    return 'primary';
  };

  if (loading) {
    return (
      <Box display="flex" justifyContent="center" alignItems="center" minHeight="400px">
        <CircularProgress />
      </Box>
    );
  }

  return (
    <Box>
      <Typography variant="h4" gutterBottom>
        仪表盘
      </Typography>
      
      {/* 统计卡片 - 统一高度 */}
      <Grid container spacing={3} sx={{ mt: 2 }}>
        <Grid item xs={12} sm={6} md={3}>
          <Card sx={{ height: '100%', display: 'flex', flexDirection: 'column' }}>
            <CardContent sx={{ flex: 1, display: 'flex', flexDirection: 'column', minHeight: 140 }}>
              <Box display="flex" alignItems="center" mb={2}>
                <AccessTimeIcon color="primary" sx={{ mr: 1, fontSize: 40 }} />
                <Box flex={1}>
                  <Typography color="textSecondary" variant="body2" gutterBottom>
                    今日使用时长
                  </Typography>
                  <Typography variant="h5" fontWeight="bold">
                    {formatDuration(totalTodayUsage)}
                  </Typography>
                </Box>
              </Box>
            </CardContent>
          </Card>
        </Grid>
        
        <Grid item xs={12} sm={6} md={3}>
          <Card sx={{ height: '100%', display: 'flex', flexDirection: 'column' }}>
            <CardContent sx={{ flex: 1, display: 'flex', flexDirection: 'column', minHeight: 140 }}>
              <Box display="flex" alignItems="center" mb={2}>
                <AppsIcon color="primary" sx={{ mr: 1, fontSize: 40 }} />
                <Box flex={1}>
                  <Typography color="textSecondary" variant="body2" gutterBottom>
                    应用总数
                  </Typography>
                  <Typography variant="h5" fontWeight="bold">
                    {totalApps}
                  </Typography>
                </Box>
              </Box>
            </CardContent>
          </Card>
        </Grid>
        
        <Grid item xs={12} sm={6} md={3}>
          <Card sx={{ height: '100%', display: 'flex', flexDirection: 'column' }}>
            <CardContent sx={{ flex: 1, display: 'flex', flexDirection: 'column', minHeight: 140 }}>
              <Box display="flex" alignItems="center" mb={2}>
                <TrendingUpIcon color="primary" sx={{ mr: 1, fontSize: 40 }} />
                <Box flex={1}>
                  <Typography color="textSecondary" variant="body2" gutterBottom>
                    当前运行
                  </Typography>
                  <Typography variant="h5" fontWeight="bold">
                    {activeAppsCount}
                  </Typography>
                </Box>
              </Box>
            </CardContent>
          </Card>
        </Grid>
        
        <Grid item xs={12} sm={6} md={3}>
          <Card sx={{ height: '100%', display: 'flex', flexDirection: 'column' }}>
            <CardContent sx={{ flex: 1, display: 'flex', flexDirection: 'column', minHeight: 140 }}>
              <Box display="flex" alignItems="center" mb={2}>
                <PersonIcon color="primary" sx={{ mr: 1, fontSize: 40 }} />
                <Box flex={1}>
                  <Typography color="textSecondary" variant="body2" gutterBottom>
                    当前应用
                  </Typography>
                  <Typography 
                    variant="h6" 
                    fontWeight="bold"
                    sx={{
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      display: '-webkit-box',
                      WebkitLineClamp: 2,
                      WebkitBoxOrient: 'vertical',
                    }}
                  >
                    {activeApp ? activeApp.name : '无'}
                  </Typography>
                </Box>
              </Box>
            </CardContent>
          </Card>
        </Grid>
      </Grid>

      {/* 用户操作日志 */}
      <Box sx={{ mt: 4 }}>
        <Box display="flex" alignItems="center" mb={2}>
          <HistoryIcon sx={{ mr: 1, color: 'primary.main' }} />
          <Typography variant="h5">
            操作日志
          </Typography>
        </Box>
        <Divider sx={{ mb: 2 }} />
        <TableContainer component={Paper}>
          <Table>
            <TableHead>
              <TableRow>
                <TableCell>时间</TableCell>
                <TableCell>用户</TableCell>
                <TableCell>操作</TableCell>
                <TableCell>详情</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {activityLogs.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={4} align="center">
                    <Typography color="textSecondary" sx={{ py: 3 }}>
                      暂无操作日志
                    </Typography>
                  </TableCell>
                </TableRow>
              ) : (
                activityLogs.map((log) => (
                  <TableRow key={log.id} hover>
                    <TableCell>
                      {new Date(log.createdAt).toLocaleString('zh-CN')}
                    </TableCell>
                    <TableCell>
                      <Chip 
                        label={log.username} 
                        size="small" 
                        color={log.userId === user?.id ? 'primary' : 'default'}
                      />
                    </TableCell>
                    <TableCell>
                      <Chip 
                        label={formatAction(log.action)} 
                        size="small" 
                        color={getActionColor(log.action) as any}
                      />
                    </TableCell>
                    <TableCell>
                      <Typography variant="body2" color="textSecondary">
                        {log.details || '-'}
                      </Typography>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </TableContainer>
      </Box>
    </Box>
  );
}

export default Dashboard;

