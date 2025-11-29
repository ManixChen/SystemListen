import { useEffect, useState } from 'react';
import { Grid, Card, CardContent, Typography, Box, CircularProgress } from '@mui/material';
import AccessTimeIcon from '@mui/icons-material/AccessTime';
import AppsIcon from '@mui/icons-material/Apps';
import TrendingUpIcon from '@mui/icons-material/TrendingUp';
import { useAppStore } from '../../stores/appStore';

function Dashboard() {
  const { apps, activeApp } = useAppStore();
  const [todayUsage, setTodayUsage] = useState<any[]>([]);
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
      <Grid container spacing={3} sx={{ mt: 2 }}>
        <Grid item xs={12} sm={6} md={3}>
          <Card>
            <CardContent>
              <Box display="flex" alignItems="center" mb={2}>
                <AccessTimeIcon color="primary" sx={{ mr: 1, fontSize: 40 }} />
                <Box>
                  <Typography color="textSecondary" gutterBottom>
                    今日使用时长
                  </Typography>
                  <Typography variant="h5">
                    {formatDuration(totalTodayUsage)}
                  </Typography>
                </Box>
              </Box>
            </CardContent>
          </Card>
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <Card>
            <CardContent>
              <Box display="flex" alignItems="center" mb={2}>
                <AppsIcon color="primary" sx={{ mr: 1, fontSize: 40 }} />
                <Box>
                  <Typography color="textSecondary" gutterBottom>
                    应用总数
                  </Typography>
                  <Typography variant="h5">{totalApps}</Typography>
                </Box>
              </Box>
            </CardContent>
          </Card>
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <Card>
            <CardContent>
              <Box display="flex" alignItems="center" mb={2}>
                <TrendingUpIcon color="primary" sx={{ mr: 1, fontSize: 40 }} />
                <Box>
                  <Typography color="textSecondary" gutterBottom>
                    当前运行
                  </Typography>
                  <Typography variant="h5">{activeAppsCount}</Typography>
                </Box>
              </Box>
            </CardContent>
          </Card>
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <Card>
            <CardContent>
              <Box display="flex" alignItems="center" mb={2}>
                <Typography color="textSecondary" gutterBottom>
                  当前应用
                </Typography>
              </Box>
              <Typography variant="h6">
                {activeApp ? activeApp.name : '无'}
              </Typography>
            </CardContent>
          </Card>
        </Grid>
      </Grid>
    </Box>
  );
}

export default Dashboard;

