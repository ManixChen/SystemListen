import { useState } from 'react';
import { Box, Typography, Card, CardContent, FormControl, InputLabel, Select, MenuItem, TextField, Button, Dialog, DialogTitle, DialogContent, DialogActions, Alert, Snackbar } from '@mui/material';
import { useSettingsStore } from '../../stores/settingsStore';
import { useAuthStore } from '../../stores/authStore';
import LockIcon from '@mui/icons-material/Lock';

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
  const { user, hasPermission } = useAuthStore();
  const [passwordDialogOpen, setPasswordDialogOpen] = useState(false);
  const [passwordData, setPasswordData] = useState({
    currentPassword: '',
    newPassword: '',
    confirmPassword: '',
  });
  const [snackbar, setSnackbar] = useState<{ open: boolean; message: string; severity: 'success' | 'error' }>({
    open: false,
    message: '',
    severity: 'success',
  });

  const showSnackbar = (message: string, severity: 'success' | 'error') => {
    setSnackbar({ open: true, message, severity });
  };

  const handleChangePassword = async () => {
    if (!passwordData.newPassword || !passwordData.confirmPassword) {
      showSnackbar('请填写新密码和确认密码', 'error');
      return;
    }

    if (passwordData.newPassword !== passwordData.confirmPassword) {
      showSnackbar('两次输入的密码不一致', 'error');
      return;
    }

    if (passwordData.newPassword.length < 6) {
      showSnackbar('密码长度至少6位', 'error');
      return;
    }

    if (!passwordData.currentPassword) {
      showSnackbar('请输入当前密码', 'error');
      return;
    }

    // 验证当前密码
    if (window.electronAPI && window.electronAPI.userLogin && user) {
      const result = await window.electronAPI.userLogin(user.username, passwordData.currentPassword);
      if (!result.success) {
        showSnackbar('当前密码错误', 'error');
        return;
      }
    }

    try {
      if (user && window.electronAPI && window.electronAPI.updateUserPassword) {
        const result = await window.electronAPI.updateUserPassword(user.id, passwordData.newPassword, user.id);
        if (result.success) {
          showSnackbar('密码修改成功', 'success');
          setPasswordDialogOpen(false);
          setPasswordData({
            currentPassword: '',
            newPassword: '',
            confirmPassword: '',
          });
        } else {
          showSnackbar(result.message || '密码修改失败', 'error');
        }
      }
    } catch (error: any) {
      showSnackbar(error.message || '密码修改失败', 'error');
    }
  };

  return (
    <Box>
      <Typography variant="h4" gutterBottom>
        设置
      </Typography>
      {hasPermission('edit') && (
        <>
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
        </>
      )}
      <Card sx={{ mt: 3 }}>
        <CardContent>
          <Typography variant="h6" gutterBottom>
            个人信息
          </Typography>
          <Box sx={{ mt: 2 }}>
            <Typography variant="body1" gutterBottom>
              用户名: {user?.username}
            </Typography>
            <Typography variant="body1" gutterBottom>
              角色: {user?.role === 'super_admin' ? '超管' : '操作员'}
            </Typography>
            <Button
              variant="outlined"
              startIcon={<LockIcon />}
              onClick={() => setPasswordDialogOpen(true)}
              sx={{ mt: 2 }}
            >
              修改密码
            </Button>
          </Box>
        </CardContent>
      </Card>

      {/* 修改密码对话框 */}
      <Dialog open={passwordDialogOpen} onClose={() => setPasswordDialogOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle>修改密码</DialogTitle>
        <DialogContent>
          <TextField
            fullWidth
            label="当前密码"
            type="password"
            value={passwordData.currentPassword}
            onChange={(e) => setPasswordData({ ...passwordData, currentPassword: e.target.value })}
            margin="normal"
            required
          />
          <TextField
            fullWidth
            label="新密码"
            type="password"
            value={passwordData.newPassword}
            onChange={(e) => setPasswordData({ ...passwordData, newPassword: e.target.value })}
            margin="normal"
            required
            helperText="密码不能是最近5次使用过的密码"
          />
          <TextField
            fullWidth
            label="确认密码"
            type="password"
            value={passwordData.confirmPassword}
            onChange={(e) => setPasswordData({ ...passwordData, confirmPassword: e.target.value })}
            margin="normal"
            required
          />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setPasswordDialogOpen(false)}>取消</Button>
          <Button onClick={handleChangePassword} variant="contained">
            确定
          </Button>
        </DialogActions>
      </Dialog>

      <Snackbar
        open={snackbar.open}
        autoHideDuration={3000}
        onClose={() => setSnackbar({ ...snackbar, open: false })}
        anchorOrigin={{ vertical: 'top', horizontal: 'center' }}
      >
        <Alert severity={snackbar.severity}>{snackbar.message}</Alert>
      </Snackbar>
    </Box>
  );
}

export default Settings;

