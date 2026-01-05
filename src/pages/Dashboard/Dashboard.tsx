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
  Chip,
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
      <Typography
        variant="h4"
        gutterBottom
        sx={{
          fontWeight: 700,
          mb: 4,
          color: '#000',
        }}
      >
        仪表盘
      </Typography>
      
      {/* 统计卡片 - 统一高度 */}
      <Grid container spacing={{ xs: 2, sm: 3, md: 3 }} sx={{ mt: 2 }}>
        <Grid item xs={12} sm={6} md={3}>
          <Card
            sx={{
              height: '100%',
              display: 'flex',
              flexDirection: 'column',
              background: 'linear-gradient(135deg, rgba(99, 102, 241, 0.1) 0%, rgba(139, 92, 246, 0.1) 100%)',
              border: '1px solid rgba(99, 102, 241, 0.2)',
            }}
          >
            <CardContent sx={{ flex: 1, display: 'flex', flexDirection: 'column', p: 3 }}>
              <Box display="flex" alignItems="center" mb={2}>
                <Box
                  sx={{
                    width: 56,
                    height: 56,
                    borderRadius: 3,
                    background: 'linear-gradient(135deg, #6366f1 0%, #8b5cf6 100%)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    mr: 2,
                    boxShadow: '0 4px 12px rgba(99, 102, 241, 0.3)',
                  }}
                >
                  <AccessTimeIcon sx={{ fontSize: 28, color: 'white' }} />
                </Box>
                <Box flex={1}>
                  <Typography color="textSecondary" variant="body2" gutterBottom sx={{ fontWeight: 500 }}>
                    今日使用时长
                  </Typography>
                  <Typography variant="h5" fontWeight={700} sx={{ color: 'primary.main' }}>
                    {formatDuration(totalTodayUsage)}
                  </Typography>
                </Box>
              </Box>
            </CardContent>
          </Card>
        </Grid>
        
        <Grid item xs={12} sm={6} md={3}>
          <Card
            sx={{
              height: '100%',
              display: 'flex',
              flexDirection: 'column',
              background: 'linear-gradient(135deg, rgba(236, 72, 153, 0.1) 0%, rgba(244, 114, 182, 0.1) 100%)',
              border: '1px solid rgba(236, 72, 153, 0.2)',
            }}
          >
            <CardContent sx={{ flex: 1, display: 'flex', flexDirection: 'column', p: 3 }}>
              <Box display="flex" alignItems="center" mb={2}>
                <Box
                  sx={{
                    width: 56,
                    height: 56,
                    borderRadius: 3,
                    background: 'linear-gradient(135deg, #ec4899 0%, #f472b6 100%)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    mr: 2,
                    boxShadow: '0 4px 12px rgba(236, 72, 153, 0.3)',
                  }}
                >
                  <AppsIcon sx={{ fontSize: 28, color: 'white' }} />
                </Box>
                <Box flex={1}>
                  <Typography color="textSecondary" variant="body2" gutterBottom sx={{ fontWeight: 500 }}>
                    应用总数
                  </Typography>
                  <Typography variant="h5" fontWeight={700} sx={{ color: 'secondary.main' }}>
                    {totalApps}
                  </Typography>
                </Box>
              </Box>
            </CardContent>
          </Card>
        </Grid>
        
        <Grid item xs={12} sm={6} md={3}>
          <Card
            sx={{
              height: '100%',
              display: 'flex',
              flexDirection: 'column',
              background: 'linear-gradient(135deg, rgba(34, 197, 94, 0.1) 0%, rgba(74, 222, 128, 0.1) 100%)',
              border: '1px solid rgba(34, 197, 94, 0.2)',
            }}
          >
            <CardContent sx={{ flex: 1, display: 'flex', flexDirection: 'column', p: 3 }}>
              <Box display="flex" alignItems="center" mb={2}>
                <Box
                  sx={{
                    width: 56,
                    height: 56,
                    borderRadius: 3,
                    background: 'linear-gradient(135deg, #22c55e 0%, #4ade80 100%)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    mr: 2,
                    boxShadow: '0 4px 12px rgba(34, 197, 94, 0.3)',
                  }}
                >
                  <TrendingUpIcon sx={{ fontSize: 28, color: 'white' }} />
                </Box>
                <Box flex={1}>
                  <Typography color="textSecondary" variant="body2" gutterBottom sx={{ fontWeight: 500 }}>
                    当前运行
                  </Typography>
                  <Typography variant="h5" fontWeight={700} sx={{ color: '#22c55e' }}>
                    {activeAppsCount}
                  </Typography>
                </Box>
              </Box>
            </CardContent>
          </Card>
        </Grid>
        
        <Grid item xs={12} sm={6} md={3}>
          <Card
            sx={{
              height: '100%',
              display: 'flex',
              flexDirection: 'column',
              background: 'linear-gradient(135deg, rgba(251, 191, 36, 0.1) 0%, rgba(253, 224, 71, 0.1) 100%)',
              border: '1px solid rgba(251, 191, 36, 0.2)',
            }}
          >
            <CardContent sx={{ flex: 1, display: 'flex', flexDirection: 'column', p: 3 }}>
              <Box display="flex" alignItems="center" mb={2}>
                <Box
                  sx={{
                    width: 56,
                    height: 56,
                    borderRadius: 3,
                    background: 'linear-gradient(135deg, #fbbf24 0%, #fde047 100%)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    mr: 2,
                    boxShadow: '0 4px 12px rgba(251, 191, 36, 0.3)',
                  }}
                >
                  <PersonIcon sx={{ fontSize: 28, color: 'white' }} />
                </Box>
                <Box flex={1} minWidth={0}>
                  <Typography color="textSecondary" variant="body2" gutterBottom sx={{ fontWeight: 500 }}>
                    当前应用
                  </Typography>
                  <Typography 
                    variant="h6" 
                    fontWeight={700}
                    sx={{
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      display: '-webkit-box',
                      WebkitLineClamp: 2,
                      WebkitBoxOrient: 'vertical',
                      color: '#f59e0b',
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
        <Box display="flex" alignItems="center" mb={3}>
          <Box
            sx={{
              width: 40,
              height: 40,
              borderRadius: 2,
              background: 'linear-gradient(135deg, #6366f1 0%, #8b5cf6 100%)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              mr: 2,
              boxShadow: '0 4px 12px rgba(99, 102, 241, 0.3)',
            }}
          >
            <HistoryIcon sx={{ fontSize: 20, color: 'white' }} />
          </Box>
          <Typography variant="h5" fontWeight={600}>
            操作日志
          </Typography>
        </Box>
        <Card>
          <TableContainer>
            <Table>
              <TableHead>
                <TableRow>
                  <TableCell sx={{ fontWeight: 600, py: 2 }}>时间</TableCell>
                  <TableCell sx={{ fontWeight: 600, py: 2 }}>用户</TableCell>
                  <TableCell sx={{ fontWeight: 600, py: 2 }}>操作</TableCell>
                  <TableCell sx={{ fontWeight: 600, py: 2 }}>详情</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {activityLogs.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={4} align="center" sx={{ py: 6 }}>
                      <Typography color="textSecondary" variant="body1">
                        暂无操作日志
                      </Typography>
                    </TableCell>
                  </TableRow>
                ) : (
                  activityLogs.map((log, index) => (
                    <TableRow
                      key={log.id}
                      hover
                      sx={{
                        transition: 'all 0.2s',
                        '&:hover': {
                          background: 'rgba(99, 102, 241, 0.05)',
                        },
                        animation: `fadeIn 0.3s ease-out ${index * 0.05}s both`,
                      }}
                    >
                      <TableCell sx={{ py: 2 }}>
                        <Typography variant="body2">
                          {new Date(log.createdAt).toLocaleString('zh-CN')}
                        </Typography>
                      </TableCell>
                      <TableCell sx={{ py: 2 }}>
                        <Chip 
                          label={log.username} 
                          size="small" 
                          color={log.userId === user?.id ? 'primary' : 'default'}
                          sx={{ fontWeight: 600 }}
                        />
                      </TableCell>
                      <TableCell sx={{ py: 2 }}>
                        <Chip 
                          label={formatAction(log.action)} 
                          size="small" 
                          color={getActionColor(log.action) as any}
                          sx={{ fontWeight: 600 }}
                        />
                      </TableCell>
                      <TableCell sx={{ py: 2 }}>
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
        </Card>
      </Box>
    </Box>
  );
}

export default Dashboard;

