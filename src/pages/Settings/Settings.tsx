import { useState, useEffect } from 'react';
import { Box, Typography, Card, CardContent, FormControl, InputLabel, Select, MenuItem, TextField, Button, Dialog, DialogTitle, DialogContent, DialogActions, Alert, Snackbar, Switch, FormControlLabel, CircularProgress } from '@mui/material';
import { useSettingsStore } from '../../stores/settingsStore';
import { useAuthStore } from '../../stores/authStore';
import LockIcon from '@mui/icons-material/Lock';
import EmailIcon from '@mui/icons-material/Email';
import SendIcon from '@mui/icons-material/Send';
import HelpOutlineIcon from '@mui/icons-material/HelpOutline';
import InfoIcon from '@mui/icons-material/Info';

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
  const [emailConfig, setEmailConfig] = useState({
    smtpHost: '',
    smtpPort: 587,
    smtpSecure: false,
    smtpUser: '',
    smtpPassword: '',
    fromEmail: '',
    fromName: '',
    notifyOnAppLaunch: false,
    notifyOnLimitReached: true,
  });
  const [loadingEmailConfig, setLoadingEmailConfig] = useState(false);
  const [testingConnection, setTestingConnection] = useState(false);
  const [sendingTestEmail, setSendingTestEmail] = useState(false);
  const [testEmailDialogOpen, setTestEmailDialogOpen] = useState(false);
  const [testEmailTo, setTestEmailTo] = useState('');
  const [helpDialogOpen, setHelpDialogOpen] = useState(false);
  const [selectedProvider, setSelectedProvider] = useState<string>('');

  const showSnackbar = (message: string, severity: 'success' | 'error') => {
    setSnackbar({ open: true, message, severity });
  };

  useEffect(() => {
    loadEmailConfig();
  }, []);

  const loadEmailConfig = async () => {
    setLoadingEmailConfig(true);
    try {
      if (window.electronAPI && window.electronAPI.getEmailConfig) {
        const config = await window.electronAPI.getEmailConfig();
        if (config) {
          setEmailConfig({
            smtpHost: config.smtpHost || '',
            smtpPort: config.smtpPort || 587,
            smtpSecure: config.smtpSecure || false,
            smtpUser: config.smtpUser || '',
            smtpPassword: config.smtpPassword || '',
            fromEmail: config.fromEmail || '',
            fromName: config.fromName || '',
            notifyOnAppLaunch: config.notifyOnAppLaunch || false,
            notifyOnLimitReached: config.notifyOnLimitReached !== false,
          });
        }
      }
    } catch (error) {
      console.error('Error loading email config:', error);
    } finally {
      setLoadingEmailConfig(false);
    }
  };

  const handleSaveEmailConfig = async () => {
    if (!emailConfig.smtpHost || !emailConfig.smtpUser || !emailConfig.fromEmail) {
      showSnackbar('请填写SMTP服务器、用户名和发件人邮箱', 'error');
      return;
    }

    if (!window.electronAPI) {
      showSnackbar('Electron API 未初始化，请重启应用', 'error');
      console.error('window.electronAPI is not defined');
      return;
    }

    if (!window.electronAPI.setEmailConfig) {
      showSnackbar('setEmailConfig API 不可用，请重启应用', 'error');
      console.error('window.electronAPI.setEmailConfig is not defined');
      return;
    }

    try {
      console.log('Saving email config:', { ...emailConfig, smtpPassword: '***' });
      const success = await window.electronAPI.setEmailConfig(emailConfig);
      console.log('Save email config result:', success);
      if (success) {
        showSnackbar('邮件配置保存成功', 'success');
        // 重新加载配置以确保同步
        await loadEmailConfig();
      } else {
        showSnackbar('邮件配置保存失败', 'error');
      }
    } catch (error: any) {
      console.error('Error saving email config:', error);
      showSnackbar(error.message || '邮件配置保存失败', 'error');
    }
  };

  const handleTestConnection = async () => {
    if (!window.electronAPI) {
      showSnackbar('Electron API 未初始化，请重启应用', 'error');
      console.error('window.electronAPI is not defined');
      return;
    }

    if (!window.electronAPI.testEmailConnection) {
      showSnackbar('testEmailConnection API 不可用，请重启应用', 'error');
      console.error('window.electronAPI.testEmailConnection is not defined');
      return;
    }

    setTestingConnection(true);
    try {
      console.log('Testing email connection with config:', { ...emailConfig, smtpPassword: '***' });
      const result = await window.electronAPI.testEmailConnection(emailConfig);
      console.log('Test connection result:', result);
      showSnackbar(result.message, result.success ? 'success' : 'error');
    } catch (error: any) {
      console.error('Error testing email connection:', error);
      showSnackbar(error.message || '测试连接失败', 'error');
    } finally {
      setTestingConnection(false);
    }
  };

  const handleSendTestEmail = async () => {
    if (!testEmailTo) {
      showSnackbar('请输入测试邮箱地址', 'error');
      return;
    }

    if (!window.electronAPI) {
      showSnackbar('Electron API 未初始化，请重启应用', 'error');
      console.error('window.electronAPI is not defined');
      return;
    }

    if (!window.electronAPI.sendTestEmail) {
      showSnackbar('sendTestEmail API 不可用，请重启应用', 'error');
      console.error('window.electronAPI.sendTestEmail is not defined');
      return;
    }

    setSendingTestEmail(true);
    try {
      console.log('Sending test email to:', testEmailTo);
      console.log('Using config:', { ...emailConfig, smtpPassword: '***' });
      const result = await window.electronAPI.sendTestEmail(emailConfig, testEmailTo);
      console.log('Send test email result:', result);
      showSnackbar(result.message, result.success ? 'success' : 'error');
      if (result.success) {
        setTestEmailDialogOpen(false);
        setTestEmailTo('');
      }
    } catch (error: any) {
      console.error('Error sending test email:', error);
      showSnackbar(error.message || '发送测试邮件失败', 'error');
    } finally {
      setSendingTestEmail(false);
    }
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
        const result = await window.electronAPI.updateUserPassword(user.id, passwordData.newPassword);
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
      <Typography variant="h4" gutterBottom sx={{ color: '#000', fontWeight: 700 }}>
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
          {/* 邮件配置 - 仅管理员可见 */}
          <Card sx={{ mt: 3 }}>
            <CardContent>
              <Box display="flex" alignItems="center" justifyContent="space-between" mb={2}>
                <Box display="flex" alignItems="center" gap={1}>
                  <EmailIcon />
                  <Typography variant="h6">
                    邮件服务配置
                  </Typography>
                </Box>
                <Button
                  size="small"
                  startIcon={<HelpOutlineIcon />}
                  onClick={() => setHelpDialogOpen(true)}
                >
                  配置帮助
                </Button>
              </Box>
              {/* 常用邮箱服务商快速配置 */}
              <FormControl fullWidth sx={{ mb: 2 }}>
                <InputLabel>快速配置（选择邮箱服务商）</InputLabel>
                <Select
                  value={selectedProvider}
                  onChange={(e) => {
                    const provider = e.target.value;
                    setSelectedProvider(provider);
                    if (provider === '163') {
                      setEmailConfig({
                        ...emailConfig,
                        smtpHost: 'smtp.163.com',
                        smtpPort: 465,
                        smtpSecure: true,
                        smtpUser: '', // 用户需要填写完整邮箱
                        smtpPassword: '', // 用户需要填写授权码
                        fromEmail: '', // 用户需要填写
                        fromName: 'SystemListen',
                      });
                    } else if (provider === 'qq') {
                      setEmailConfig({
                        ...emailConfig,
                        smtpHost: 'smtp.qq.com',
                        smtpPort: 465,
                        smtpSecure: true,
                        smtpUser: '',
                        smtpPassword: '',
                        fromEmail: '',
                        fromName: 'SystemListen',
                      });
                    } else if (provider === 'gmail') {
                      setEmailConfig({
                        ...emailConfig,
                        smtpHost: 'smtp.gmail.com',
                        smtpPort: 587,
                        smtpSecure: false,
                        smtpUser: '',
                        smtpPassword: '',
                        fromEmail: '',
                        fromName: 'SystemListen',
                      });
                    }
                  }}
                  label="快速配置（选择邮箱服务商）"
                >
                  <MenuItem value="">手动配置</MenuItem>
                  <MenuItem value="163">163邮箱</MenuItem>
                  <MenuItem value="qq">QQ邮箱</MenuItem>
                  <MenuItem value="gmail">Gmail</MenuItem>
                </Select>
              </FormControl>
              {loadingEmailConfig ? (
                <Box display="flex" justifyContent="center" p={3}>
                  <CircularProgress />
                </Box>
              ) : (
                <>
                  <TextField
                    fullWidth
                    label="SMTP服务器"
                    value={emailConfig.smtpHost}
                    onChange={(e) => setEmailConfig({ ...emailConfig, smtpHost: e.target.value })}
                    margin="normal"
                    required
                    helperText="163邮箱: smtp.163.com | QQ邮箱: smtp.qq.com | Gmail: smtp.gmail.com"
                  />
                  <TextField
                    fullWidth
                    label="SMTP端口"
                    type="number"
                    value={emailConfig.smtpPort}
                    onChange={(e) => setEmailConfig({ ...emailConfig, smtpPort: parseInt(e.target.value) || 587 })}
                    margin="normal"
                    required
                    helperText="常用端口: 587 (TLS), 465 (SSL), 25"
                  />
                  <FormControlLabel
                    control={
                      <Switch
                        checked={emailConfig.smtpSecure}
                        onChange={(e) => setEmailConfig({ ...emailConfig, smtpSecure: e.target.checked })}
                      />
                    }
                    label="使用SSL/TLS安全连接"
                    sx={{ mt: 1 }}
                  />
                  <TextField
                    fullWidth
                    label="SMTP用户名"
                    value={emailConfig.smtpUser}
                    onChange={(e) => setEmailConfig({ ...emailConfig, smtpUser: e.target.value })}
                    margin="normal"
                    required
                    helperText="163邮箱: 填写完整的邮箱地址（如: yourname@163.com）"
                  />
                  <TextField
                    fullWidth
                    label="SMTP密码/授权码"
                    type="password"
                    value={emailConfig.smtpPassword}
                    onChange={(e) => setEmailConfig({ ...emailConfig, smtpPassword: e.target.value })}
                    margin="normal"
                    required
                    helperText="163邮箱: 需要填写授权码（不是登录密码），请到163邮箱设置中开启SMTP服务并获取授权码"
                  />
                  <TextField
                    fullWidth
                    label="发件人邮箱"
                    type="email"
                    value={emailConfig.fromEmail}
                    onChange={(e) => setEmailConfig({ ...emailConfig, fromEmail: e.target.value })}
                    margin="normal"
                    required
                    helperText="用于发送邮件的邮箱地址"
                  />
                  <TextField
                    fullWidth
                    label="发件人名称（可选）"
                    value={emailConfig.fromName}
                    onChange={(e) => setEmailConfig({ ...emailConfig, fromName: e.target.value })}
                    margin="normal"
                    helperText="邮件中显示的发件人名称"
                  />
                  <Box sx={{ mt: 2, mb: 2 }}>
                    <FormControlLabel
                      control={
                        <Switch
                          checked={emailConfig.notifyOnAppLaunch}
                          onChange={(e) => setEmailConfig({ ...emailConfig, notifyOnAppLaunch: e.target.checked })}
                        />
                      }
                      label="应用启动时发送邮件通知"
                    />
                    <Typography variant="caption" color="textSecondary" display="block" sx={{ ml: 4, mt: 0.5 }}>
                      当用户启动任何应用时，向管理员发送邮件通知
                    </Typography>
                  </Box>
                  <Box sx={{ mt: 1, mb: 2 }}>
                    <FormControlLabel
                      control={
                        <Switch
                          checked={emailConfig.notifyOnLimitReached}
                          onChange={(e) => setEmailConfig({ ...emailConfig, notifyOnLimitReached: e.target.checked })}
                        />
                      }
                      label="应用使用限制达到时发送邮件通知"
                    />
                    <Typography variant="caption" color="textSecondary" display="block" sx={{ ml: 4, mt: 0.5 }}>
                      当应用使用时间或次数达到限制时，向管理员发送邮件提醒
                    </Typography>
                  </Box>
                  <Box display="flex" gap={2} mt={2}>
                    <Button
                      variant="outlined"
                      onClick={handleTestConnection}
                      disabled={testingConnection || !emailConfig.smtpHost || !emailConfig.smtpUser}
                      startIcon={testingConnection ? <CircularProgress size={16} /> : <EmailIcon />}
                    >
                      {testingConnection ? '测试中...' : '测试服务器连接'}
                    </Button>
                    <Button
                      variant="outlined"
                      onClick={() => setTestEmailDialogOpen(true)}
                      disabled={!emailConfig.smtpHost || !emailConfig.smtpUser || !emailConfig.fromEmail}
                      startIcon={<SendIcon />}
                    >
                      发送测试邮件
                    </Button>
                    <Button
                      variant="contained"
                      onClick={handleSaveEmailConfig}
                      disabled={!emailConfig.smtpHost || !emailConfig.smtpUser || !emailConfig.fromEmail}
                    >
                      保存配置
                    </Button>
                  </Box>
                </>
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

      {/* 配置帮助对话框 */}
      <Dialog open={helpDialogOpen} onClose={() => setHelpDialogOpen(false)} maxWidth="md" fullWidth>
        <DialogTitle>
          <Box display="flex" alignItems="center" gap={1}>
            <InfoIcon color="primary" />
            <Typography variant="h6">163邮箱配置说明</Typography>
          </Box>
        </DialogTitle>
        <DialogContent>
          <Box sx={{ mt: 2 }}>
            <Typography variant="h6" gutterBottom color="primary">
              163邮箱SMTP配置步骤：
            </Typography>
            <Box component="ol" sx={{ pl: 3, mt: 2 }}>
              <li style={{ marginBottom: '12px' }}>
                <Typography variant="body1" gutterBottom>
                  <strong>开启SMTP服务：</strong>
                </Typography>
                <Typography variant="body2" color="textSecondary" sx={{ ml: 2 }}>
                  1. 登录163邮箱网页版（mail.163.com）<br />
                  2. 点击右上角"设置" → "POP3/SMTP/IMAP"<br />
                  3. 开启"POP3/SMTP服务"和"IMAP/SMTP服务"<br />
                  4. 按照提示发送短信验证，获取授权码
                </Typography>
              </li>
              <li style={{ marginBottom: '12px' }}>
                <Typography variant="body1" gutterBottom>
                  <strong>配置参数：</strong>
                </Typography>
                <Box sx={{ ml: 2, mt: 1, p: 2, bgcolor: 'background.default', borderRadius: 1 }}>
                  <Typography variant="body2" component="div">
                    <strong>SMTP服务器：</strong> smtp.163.com<br />
                    <strong>SMTP端口：</strong> 465<br />
                    <strong>安全连接：</strong> 开启（SSL/TLS）<br />
                    <strong>SMTP用户名：</strong> 您的完整邮箱地址（如：yourname@163.com）<br />
                    <strong>SMTP密码：</strong> 授权码（不是登录密码！）<br />
                    <strong>发件人邮箱：</strong> 您的完整邮箱地址（与SMTP用户名相同）
                  </Typography>
                </Box>
              </li>
              <li style={{ marginBottom: '12px' }}>
                <Typography variant="body1" gutterBottom>
                  <strong>重要提示：</strong>
                </Typography>
                <Alert severity="warning" sx={{ mt: 1, ml: 2 }}>
                  <Typography variant="body2">
                    • 必须使用授权码，不能使用登录密码<br />
                    • 授权码在开启SMTP服务时获取，请妥善保管<br />
                    • 如果忘记授权码，需要重新开启SMTP服务获取新的授权码<br />
                    • 建议先点击"测试服务器连接"验证配置是否正确
                  </Typography>
                </Alert>
              </li>
            </Box>
            <Box sx={{ mt: 3, p: 2, bgcolor: 'info.light', borderRadius: 1 }}>
              <Typography variant="body2" color="info.dark">
                <strong>其他常用邮箱配置：</strong><br />
                • QQ邮箱：smtp.qq.com，端口465，需要开启SMTP服务并获取授权码<br />
                • Gmail：smtp.gmail.com，端口587，需要开启"允许不够安全的应用"或使用应用专用密码
              </Typography>
            </Box>
          </Box>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setHelpDialogOpen(false)} variant="contained">
            我知道了
          </Button>
        </DialogActions>
      </Dialog>

      {/* 发送测试邮件对话框 */}
      <Dialog open={testEmailDialogOpen} onClose={() => setTestEmailDialogOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle>发送测试邮件</DialogTitle>
        <DialogContent>
          <TextField
            fullWidth
            label="收件人邮箱"
            type="email"
            value={testEmailTo}
            onChange={(e) => setTestEmailTo(e.target.value)}
            margin="normal"
            required
            helperText="请输入要接收测试邮件的邮箱地址"
          />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setTestEmailDialogOpen(false)}>取消</Button>
          <Button
            onClick={handleSendTestEmail}
            variant="contained"
            disabled={!testEmailTo || sendingTestEmail}
            startIcon={sendingTestEmail ? <CircularProgress size={16} /> : <SendIcon />}
          >
            {sendingTestEmail ? '发送中...' : '发送'}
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

