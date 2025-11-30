import { useState, useEffect } from 'react';
import { ThemeProvider, CssBaseline, Dialog, DialogTitle, DialogContent, DialogActions, Button, TextField } from '@mui/material';
import { BrowserRouter } from 'react-router-dom';
import { lightTheme, darkTheme } from './themes/theme';
import AppRouter from './routes/AppRouter';
import { useSettingsStore } from './stores/settingsStore';
import { useAuthStore } from './stores/authStore';
import LockScreen from './components/LockScreen/LockScreen';
import Login from './components/Login/Login';

function App() {
  const { themeMode } = useSettingsStore();
  const { isAuthenticated, setUser } = useAuthStore();
  const theme = themeMode === 'dark' ? darkTheme : lightTheme;
  const [lockScreenOpen, setLockScreenOpen] = useState(false);
  const [lockScreenData, setLockScreenData] = useState<{
    appId: string;
    appName: string;
    unlockMode: 'auto' | 'admin';
    autoUnlockMinutes?: number;
    lockReason?: string;
  } | null>(null);

  useEffect(() => {
    // 监听锁屏事件
    if (window.electronIPC) {
      const handleShowLockScreen = (data: {
        appId: string;
        appName: string;
        unlockMode: 'auto' | 'admin';
        autoUnlockMinutes?: number;
        lockReason?: string;
      }) => {
        setLockScreenData(data);
        setLockScreenOpen(true);
      };

      const handleHideLockScreen = () => {
        setLockScreenOpen(false);
        setLockScreenData(null);
      };

      window.electronIPC.on('show-lock-screen', handleShowLockScreen);
      window.electronIPC.on('hide-lock-screen', handleHideLockScreen);

      return () => {
        window.electronIPC?.removeListener('show-lock-screen', handleShowLockScreen);
        window.electronIPC?.removeListener('hide-lock-screen', handleHideLockScreen);
      };
    }
  }, []);

  const handleUnlock = async (username: string, password: string): Promise<boolean> => {
    if (!lockScreenData) return false;
    
    try {
      if (window.electronAPI && window.electronAPI.unlockApp) {
        const success = await window.electronAPI.unlockApp(
          lockScreenData.appId,
          username,
          password
        );
        if (success) {
          setLockScreenOpen(false);
          setLockScreenData(null);
        }
        return success;
      }
    } catch (error) {
      console.error('Error unlocking app:', error);
    }
    return false;
  };

  const handleAutoUnlock = async () => {
    if (!lockScreenData) return;
    
    try {
      // 自动解锁时也需要调用解锁API
      if (window.electronAPI && window.electronAPI.unlockApp) {
        await window.electronAPI.unlockApp(
          lockScreenData.appId,
          'auto',
          'auto'
        );
      }
      setLockScreenOpen(false);
      setLockScreenData(null);
    } catch (error) {
      console.error('Error auto unlocking app:', error);
      // 即使出错也关闭锁屏
      setLockScreenOpen(false);
      setLockScreenData(null);
    }
  };

  const handleLogin = async (username: string, password: string): Promise<boolean> => {
    try {
      if (window.electronAPI && window.electronAPI.userLogin) {
        const result = await window.electronAPI.userLogin(username, password);
        if (result.success && result.user) {
          setUser(result.user);
          return true;
        }
      }
      return false;
    } catch (error) {
      console.error('Error during login:', error);
      return false;
    }
  };

  const [showPasswordChangeDialog, setShowPasswordChangeDialog] = useState(false);
  const [passwordChangeData, setPasswordChangeData] = useState({
    username: '',
    currentPassword: '',
    newPassword: '',
    confirmPassword: '',
  });

  const handleLogoClick = () => {
    // 暗门：点击logo五次可以修改密码
    setShowPasswordChangeDialog(true);
  };

  const handlePasswordChange = async () => {
    if (!passwordChangeData.username || !passwordChangeData.currentPassword || 
        !passwordChangeData.newPassword || !passwordChangeData.confirmPassword) {
      alert('请填写所有字段');
      return;
    }

    if (passwordChangeData.newPassword !== passwordChangeData.confirmPassword) {
      alert('两次输入的密码不一致');
      return;
    }

    if (passwordChangeData.newPassword.length < 6) {
      alert('密码长度至少6位');
      return;
    }

    // 验证当前密码
    if (window.electronAPI && window.electronAPI.userLogin) {
      const result = await window.electronAPI.userLogin(
        passwordChangeData.username,
        passwordChangeData.currentPassword
      );
      if (!result.success) {
        alert('当前密码错误');
        return;
      }

      // 获取用户ID并更新密码
      if (result.user && window.electronAPI.updateUserPassword) {
        const updateResult = await window.electronAPI.updateUserPassword(
          result.user.id,
          passwordChangeData.newPassword
        );
        if (updateResult.success) {
          alert('密码修改成功');
          setShowPasswordChangeDialog(false);
          setPasswordChangeData({
            username: '',
            currentPassword: '',
            newPassword: '',
            confirmPassword: '',
          });
        } else {
          alert(updateResult.message || '密码修改失败');
        }
      }
    }
  };

  // 如果未登录，显示登录界面
  if (!isAuthenticated) {
    return (
      <ThemeProvider theme={theme}>
        <CssBaseline />
        <Login onLogin={handleLogin} onLogoClick={handleLogoClick} />
        {/* 暗门：修改密码对话框 */}
        <Dialog open={showPasswordChangeDialog} onClose={() => setShowPasswordChangeDialog(false)} maxWidth="sm" fullWidth>
          <DialogTitle>修改密码（暗门）</DialogTitle>
          <DialogContent>
            <TextField
              fullWidth
              label="用户名"
              value={passwordChangeData.username}
              onChange={(e) => setPasswordChangeData({ ...passwordChangeData, username: e.target.value })}
              margin="normal"
              required
              helperText="请输入要修改密码的用户名"
            />
            <TextField
              fullWidth
              label="当前密码"
              type="password"
              value={passwordChangeData.currentPassword}
              onChange={(e) => setPasswordChangeData({ ...passwordChangeData, currentPassword: e.target.value })}
              margin="normal"
              required
            />
            <TextField
              fullWidth
              label="新密码"
              type="password"
              value={passwordChangeData.newPassword}
              onChange={(e) => setPasswordChangeData({ ...passwordChangeData, newPassword: e.target.value })}
              margin="normal"
              required
              helperText="密码不能是最近5次使用过的密码"
            />
            <TextField
              fullWidth
              label="确认密码"
              type="password"
              value={passwordChangeData.confirmPassword}
              onChange={(e) => setPasswordChangeData({ ...passwordChangeData, confirmPassword: e.target.value })}
              margin="normal"
              required
            />
          </DialogContent>
          <DialogActions>
            <Button onClick={() => setShowPasswordChangeDialog(false)}>取消</Button>
            <Button onClick={handlePasswordChange} variant="contained">确定</Button>
          </DialogActions>
        </Dialog>
      </ThemeProvider>
    );
  }

  return (
    <ThemeProvider theme={theme}>
      <CssBaseline />
      <BrowserRouter>
        <AppRouter />
      </BrowserRouter>
      {lockScreenData && (
        <LockScreen
          open={lockScreenOpen}
          appName={lockScreenData.appName}
          unlockMode={lockScreenData.unlockMode}
          autoUnlockMinutes={lockScreenData.autoUnlockMinutes}
          lockReason={lockScreenData.lockReason}
          onUnlock={handleUnlock}
          onAutoUnlock={handleAutoUnlock}
        />
      )}
    </ThemeProvider>
  );
}

export default App;

