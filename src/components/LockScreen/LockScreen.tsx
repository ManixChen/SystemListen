import React, { useState, useEffect } from 'react';
import {
  Box,
  Dialog,
  DialogContent,
  TextField,
  Button,
  Typography,
  CircularProgress,
  Alert,
  LinearProgress,
  Fade,
} from '@mui/material';
import LockIcon from '@mui/icons-material/Lock';
import AccessTimeIcon from '@mui/icons-material/AccessTime';
import BlockIcon from '@mui/icons-material/Block';
import ScheduleIcon from '@mui/icons-material/Schedule';

interface LockScreenProps {
  open: boolean;
  appName: string;
  unlockMode: 'auto' | 'admin';
  autoUnlockMinutes?: number;
  lockReason?: string;
  onUnlock: (username: string, password: string) => Promise<boolean>;
  onAutoUnlock?: () => void;
}

const LockScreen: React.FC<LockScreenProps> = ({
  open,
  appName,
  unlockMode,
  autoUnlockMinutes = 5,
  lockReason = 'unknown',
  onUnlock,
  onAutoUnlock,
}) => {
  const [username, setUsername] = useState('root');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [remainingTime, setRemainingTime] = useState<number | null>(
    unlockMode === 'auto' ? autoUnlockMinutes * 60 : null
  );

  useEffect(() => {
    if (!open) {
      setUsername('root');
      setPassword('');
      setError('');
      setRemainingTime(unlockMode === 'auto' ? autoUnlockMinutes * 60 : null);
      return;
    }

    if (unlockMode === 'auto' && remainingTime !== null && remainingTime > 0) {
      const interval = setInterval(() => {
        setRemainingTime((prev) => {
          if (prev === null || prev <= 1) {
            if (onAutoUnlock) {
              onAutoUnlock();
            }
            return 0;
          }
          return prev - 1;
        });
      }, 1000);

      return () => clearInterval(interval);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, unlockMode, autoUnlockMinutes]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      const success = await onUnlock(username, password);
      if (!success) {
        setError('用户名或密码错误');
        setPassword('');
      }
    } catch (err) {
      setError('解锁失败，请重试');
      setPassword('');
    } finally {
      setLoading(false);
    }
  };

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  const getLockReasonText = () => {
    switch (lockReason) {
      case 'single_duration':
        return '已达到单次使用时长限制';
      case 'daily_count':
        return '已达到每日使用次数限制';
      case 'daily_duration':
        return '已达到每日使用时长限制';
      case 'time_range':
        return '不在允许使用的时间段内';
      default:
        return '已达到使用限制';
    }
  };

  const getLockIcon = () => {
    switch (lockReason) {
      case 'single_duration':
        return <AccessTimeIcon sx={{ fontSize: 100, color: '#ff6b6b' }} />;
      case 'daily_count':
        return <BlockIcon sx={{ fontSize: 100, color: '#ff6b6b' }} />;
      case 'daily_duration':
        return <ScheduleIcon sx={{ fontSize: 100, color: '#ff6b6b' }} />;
      default:
        return <LockIcon sx={{ fontSize: 100, color: '#ff6b6b' }} />;
    }
  };

  const progress = remainingTime !== null && autoUnlockMinutes > 0
    ? ((autoUnlockMinutes * 60 - remainingTime) / (autoUnlockMinutes * 60)) * 100
    : 0;

  return (
    <Dialog
      open={open}
      fullScreen
      disableEscapeKeyDown
      sx={{
        '& .MuiDialog-paper': {
          background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
          color: '#fff',
          position: 'relative',
          overflow: 'hidden',
        },
      }}
    >
      {/* 背景装饰 */}
      <Box
        sx={{
          position: 'absolute',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          opacity: 0.1,
          backgroundImage: 'radial-gradient(circle at 20% 50%, rgba(255,255,255,0.3) 0%, transparent 50%), radial-gradient(circle at 80% 80%, rgba(255,255,255,0.3) 0%, transparent 50%)',
        }}
      />
      
      <DialogContent sx={{ position: 'relative', zIndex: 1 }}>
        <Fade in={open} timeout={500}>
          <Box
            display="flex"
            flexDirection="column"
            alignItems="center"
            justifyContent="center"
            minHeight="100vh"
            p={3}
          >
            {/* 锁图标 */}
            <Box
              sx={{
                mb: 4,
                animation: 'pulse 2s ease-in-out infinite',
                '@keyframes pulse': {
                  '0%, 100%': {
                    transform: 'scale(1)',
                    opacity: 1,
                  },
                  '50%': {
                    transform: 'scale(1.1)',
                    opacity: 0.8,
                  },
                },
              }}
            >
              {getLockIcon()}
            </Box>

            {/* 标题 */}
            <Typography
              variant="h3"
              gutterBottom
              align="center"
              sx={{
                fontWeight: 700,
                mb: 2,
                textShadow: '0 2px 10px rgba(0,0,0,0.3)',
              }}
            >
              应用已锁定
            </Typography>

            {/* 应用名称和原因 */}
            <Typography
              variant="h5"
              gutterBottom
              align="center"
              sx={{
                mb: 1,
                opacity: 0.95,
                fontWeight: 500,
              }}
            >
              {appName}
            </Typography>
            <Typography
              variant="h6"
              align="center"
              sx={{
                mb: 4,
                opacity: 0.9,
                fontWeight: 400,
              }}
            >
              {getLockReasonText()}
            </Typography>

            {/* 自动解锁倒计时 */}
            {unlockMode === 'auto' && remainingTime !== null && remainingTime > 0 && (
              <Box sx={{ width: '100%', maxWidth: 400, mb: 4 }}>
                <Typography
                  variant="h4"
                  align="center"
                  sx={{
                    mb: 2,
                    fontWeight: 600,
                    textShadow: '0 2px 10px rgba(0,0,0,0.3)',
                  }}
                >
                  {formatTime(remainingTime)}
                </Typography>
                <LinearProgress
                  variant="determinate"
                  value={progress}
                  sx={{
                    height: 8,
                    borderRadius: 4,
                    backgroundColor: 'rgba(255,255,255,0.2)',
                    '& .MuiLinearProgress-bar': {
                      backgroundColor: '#fff',
                      borderRadius: 4,
                    },
                  }}
                />
                <Typography
                  variant="body2"
                  align="center"
                  sx={{ mt: 1, opacity: 0.9 }}
                >
                  将在 {formatTime(remainingTime)} 后自动解锁
                </Typography>
              </Box>
            )}

            {/* 管理员解锁表单 */}
            {unlockMode === 'admin' || (unlockMode === 'auto' && remainingTime !== null && remainingTime > 0) ? (
              <Box
                component="form"
                onSubmit={handleSubmit}
                sx={{
                  width: '100%',
                  maxWidth: 450,
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 2.5,
                  mt: unlockMode === 'auto' ? 2 : 4,
                }}
              >
                {unlockMode === 'admin' && (
                  <Typography
                    variant="h6"
                    align="center"
                    sx={{ mb: 2, opacity: 0.95 }}
                  >
                    请输入管理员密码解锁
                  </Typography>
                )}

                <TextField
                  fullWidth
                  label="用户名"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  disabled={loading}
                  required
                  autoFocus
                  sx={{
                    '& .MuiOutlinedInput-root': {
                      backgroundColor: 'rgba(255,255,255,0.95)',
                      borderRadius: 2,
                      '& fieldset': {
                        borderColor: 'rgba(255,255,255,0.5)',
                      },
                      '&:hover fieldset': {
                        borderColor: 'rgba(255,255,255,0.8)',
                      },
                      '&.Mui-focused fieldset': {
                        borderColor: '#fff',
                        borderWidth: 2,
                      },
                    },
                    '& .MuiInputLabel-root': {
                      color: 'rgba(0,0,0,0.7)',
                    },
                    '& .MuiInputBase-input': {
                      color: '#000',
                    },
                  }}
                />
                <TextField
                  fullWidth
                  label="密码"
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  disabled={loading}
                  required
                  sx={{
                    '& .MuiOutlinedInput-root': {
                      backgroundColor: 'rgba(255,255,255,0.95)',
                      borderRadius: 2,
                      '& fieldset': {
                        borderColor: 'rgba(255,255,255,0.5)',
                      },
                      '&:hover fieldset': {
                        borderColor: 'rgba(255,255,255,0.8)',
                      },
                      '&.Mui-focused fieldset': {
                        borderColor: '#fff',
                        borderWidth: 2,
                      },
                    },
                    '& .MuiInputLabel-root': {
                      color: 'rgba(0,0,0,0.7)',
                    },
                    '& .MuiInputBase-input': {
                      color: '#000',
                    },
                  }}
                />

                {error && (
                  <Alert
                    severity="error"
                    sx={{
                      backgroundColor: 'rgba(255,0,0,0.2)',
                      color: '#fff',
                      border: '1px solid rgba(255,255,255,0.3)',
                      borderRadius: 2,
                    }}
                  >
                    {error}
                  </Alert>
                )}

                <Button
                  type="submit"
                  variant="contained"
                  size="large"
                  disabled={loading || !username || !password}
                  sx={{
                    mt: 2,
                    py: 1.8,
                    fontSize: '1.1rem',
                    fontWeight: 600,
                    backgroundColor: '#fff',
                    color: '#667eea',
                    borderRadius: 2,
                    boxShadow: '0 4px 20px rgba(0,0,0,0.3)',
                    '&:hover': {
                      backgroundColor: 'rgba(255,255,255,0.95)',
                      transform: 'translateY(-2px)',
                      boxShadow: '0 6px 25px rgba(0,0,0,0.4)',
                    },
                    '&:disabled': {
                      backgroundColor: 'rgba(255,255,255,0.5)',
                      color: 'rgba(102,126,234,0.5)',
                    },
                    transition: 'all 0.3s ease',
                  }}
                >
                  {loading ? (
                    <CircularProgress size={24} sx={{ color: '#667eea' }} />
                  ) : (
                    '立即解锁'
                  )}
                </Button>

                {unlockMode === 'auto' && remainingTime !== null && remainingTime > 0 && (
                  <Typography
                    variant="body2"
                    align="center"
                    sx={{ mt: 1, opacity: 0.9 }}
                  >
                    或等待自动解锁
                  </Typography>
                )}
              </Box>
            ) : null}
          </Box>
        </Fade>
      </DialogContent>
    </Dialog>
  );
};

export default LockScreen;
