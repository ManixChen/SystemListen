import { Box, Typography, Card, CardContent, FormControl, InputLabel, Select, MenuItem, Switch, FormControlLabel } from '@mui/material';
import { useSettingsStore } from '../../stores/settingsStore';

function Settings() {
  const { themeMode, language, setThemeMode, setLanguage } = useSettingsStore();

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
    </Box>
  );
}

export default Settings;

