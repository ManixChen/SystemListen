import { useState, useEffect } from 'react';
import { ThemeProvider, CssBaseline } from '@mui/material';
import { BrowserRouter } from 'react-router-dom';
import { lightTheme, darkTheme } from './themes/theme';
import AppRouter from './routes/AppRouter';
import { useSettingsStore } from './stores/settingsStore';
import LockScreen from './components/LockScreen/LockScreen';

function App() {
  const { themeMode } = useSettingsStore();
  const theme = themeMode === 'dark' ? darkTheme : lightTheme;
  const [lockScreenOpen, setLockScreenOpen] = useState(false);
  const [lockScreenData, setLockScreenData] = useState<{
    appId: string;
    appName: string;
    unlockMode: 'auto' | 'admin';
    autoUnlockMinutes?: number;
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

