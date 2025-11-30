import { Box, Typography, Card, CardContent, FormControl, InputLabel, Select, MenuItem, Switch, FormControlLabel, TextField } from '@mui/material';
import { useSettingsStore } from '../../stores/settingsStore';

function Settings() {
  const { 
    themeMode, 
    language, 
    unlockMode,
    autoUnlockMinutes,
    setThemeMode, 
    setLanguage,
    setUnlockMode,
    setAutoUnlockMinutes,
  } = useSettingsStore();

  return (
    <Box>
      <Typography variant="h4" gutterBottom>
        设置
      </Typography>
      <Card sx={{ mt: 3 }}>
        <CardContent>
          <Typography variant="h6" gutterBottom>
            外观设置
          </Typography>
          <FormControl fullWidth sx={{ mt: 2 }}>
            <InputLabel>主题模式</InputLabel>
            <Select
              value={themeMode}
              onChange={(e) => setThemeMode(e.target.value as 'light' | 'dark' | 'system')}
              label="主题模式"
            >
              <MenuItem value="light">浅色</MenuItem>
              <MenuItem value="dark">深色</MenuItem>
              <MenuItem value="system">跟随系统</MenuItem>
            </Select>
          </FormControl>
        </CardContent>
      </Card>
      <Card sx={{ mt: 3 }}>
        <CardContent>
          <Typography variant="h6" gutterBottom>
            语言设置
          </Typography>
          <FormControl fullWidth sx={{ mt: 2 }}>
            <InputLabel>语言</InputLabel>
            <Select value={language} onChange={(e) => setLanguage(e.target.value)} label="语言">
              <MenuItem value="zh-CN">简体中文</MenuItem>
              <MenuItem value="zh-TW">繁体中文</MenuItem>
              <MenuItem value="en-US">English</MenuItem>
            </Select>
          </FormControl>
        </CardContent>
      </Card>
      <Card sx={{ mt: 3 }}>
        <CardContent>
          <Typography variant="h6" gutterBottom>
            锁屏设置
          </Typography>
          <FormControl fullWidth sx={{ mt: 2 }}>
            <InputLabel>解锁模式</InputLabel>
            <Select
              value={unlockMode}
              onChange={(e) => setUnlockMode(e.target.value as 'auto' | 'admin')}
              label="解锁模式"
            >
              <MenuItem value="auto">自动解锁</MenuItem>
              <MenuItem value="admin">管理员解锁</MenuItem>
            </Select>
          </FormControl>
          {unlockMode === 'auto' && (
            <TextField
              fullWidth
              label="自动解锁时间（分钟）"
              type="number"
              value={autoUnlockMinutes}
              onChange={(e) => setAutoUnlockMinutes(parseInt(e.target.value) || 5)}
              sx={{ mt: 2 }}
              inputProps={{ min: 1, max: 60 }}
              helperText="设置自动解锁的等待时间（1-60分钟）"
            />
          )}
          {unlockMode === 'admin' && (
            <Typography variant="body2" color="textSecondary" sx={{ mt: 2 }}>
              管理员解锁模式：必须输入正确的用户名和密码才能解锁
              <br />
              默认账号：root
              <br />
              默认密码：20251130
            </Typography>
          )}
        </CardContent>
      </Card>
    </Box>
  );
}

export default Settings;

