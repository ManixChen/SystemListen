import React, { useState, useEffect } from 'react';
import {
  Box,
  Typography,
  Button,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Paper,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  TextField,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  IconButton,
  Alert,
  Snackbar,
  Chip,
} from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import EditIcon from '@mui/icons-material/Edit';
import DeleteIcon from '@mui/icons-material/Delete';
import LockIcon from '@mui/icons-material/Lock';
import { useAuthStore } from '../../stores/authStore';

interface User {
  id: number;
  username: string;
  role: 'super_admin' | 'operator';
  email?: string;
  createdAt: number;
  updatedAt: number;
}

function UserManagement() {
  const { user: currentUser, hasPermission } = useAuthStore();
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(false);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [passwordDialogOpen, setPasswordDialogOpen] = useState(false);
  const [selectedUser, setSelectedUser] = useState<User | null>(null);
  const [formData, setFormData] = useState({
    username: '',
    password: '',
    role: 'operator' as 'super_admin' | 'operator',
    email: '',
  });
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

  useEffect(() => {
    loadUsers();
  }, []);

  const loadUsers = async () => {
    setLoading(true);
    try {
      if (window.electronAPI && window.electronAPI.getUsers) {
        const usersList = await window.electronAPI.getUsers();
        setUsers(usersList);
      }
    } catch (error) {
      console.error('Error loading users:', error);
      showSnackbar('加载用户列表失败', 'error');
    } finally {
      setLoading(false);
    }
  };

  const showSnackbar = (message: string, severity: 'success' | 'error') => {
    setSnackbar({ open: true, message, severity });
  };

  const handleOpenDialog = (user?: User) => {
    if (user) {
      setSelectedUser(user);
      setFormData({
        username: user.username,
        password: '',
        role: user.role,
        email: user.email || '',
      });
    } else {
      setSelectedUser(null);
      setFormData({
        username: '',
        password: '',
        role: 'operator',
        email: '',
      });
    }
    setDialogOpen(true);
  };

  const handleCloseDialog = () => {
    setDialogOpen(false);
    setSelectedUser(null);
    setFormData({
      username: '',
      password: '',
      role: 'operator',
      email: '',
    });
  };

  const handleSave = async () => {
    if (!formData.username || (!selectedUser && !formData.password)) {
      showSnackbar('请填写所有必填字段', 'error');
      return;
    }

    try {
      if (selectedUser) {
        // 更新用户角色和邮箱
        if (window.electronAPI && window.electronAPI.updateUserRole && currentUser) {
          const result = await window.electronAPI.updateUserRole(selectedUser.id, formData.role, currentUser.id);
          if (result.success) {
            // 更新邮箱
            if (window.electronAPI && window.electronAPI.updateUserEmail) {
              await window.electronAPI.updateUserEmail(selectedUser.id, formData.email);
            }
            showSnackbar('用户信息更新成功', 'success');
            loadUsers();
            handleCloseDialog();
          } else {
            showSnackbar(result.message || '更新失败', 'error');
          }
        }
      } else {
        // 创建新用户
        if (window.electronAPI && window.electronAPI.createUser && currentUser) {
          const result = await window.electronAPI.createUser(
            formData.username,
            formData.password,
            formData.role,
            currentUser.id,
            formData.email
          );
          if (result.success) {
            showSnackbar('用户创建成功', 'success');
            loadUsers();
            handleCloseDialog();
          } else {
            showSnackbar(result.message || '创建失败', 'error');
          }
        }
      }
    } catch (error) {
      showSnackbar('操作失败', 'error');
    }
  };

  const handleDelete = async (userId: number, username: string) => {
    if (username === 'root') {
      showSnackbar('不能删除 root 用户', 'error');
      return;
    }

    if (!window.confirm(`确定要删除用户 "${username}" 吗？`)) {
      return;
    }

    try {
      if (window.electronAPI && window.electronAPI.deleteUser && currentUser) {
        const result = await window.electronAPI.deleteUser(userId, currentUser.id);
        if (result.success) {
          showSnackbar('用户删除成功', 'success');
          loadUsers();
        } else {
          showSnackbar(result.message || '删除失败', 'error');
        }
      }
    } catch (error) {
      showSnackbar('删除失败', 'error');
    }
  };

  const handleOpenPasswordDialog = (user: User) => {
    setSelectedUser(user);
    setPasswordData({
      currentPassword: '',
      newPassword: '',
      confirmPassword: '',
    });
    setPasswordDialogOpen(true);
  };

  const handleClosePasswordDialog = () => {
    setPasswordDialogOpen(false);
    setSelectedUser(null);
    setPasswordData({
      currentPassword: '',
      newPassword: '',
      confirmPassword: '',
    });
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

    // 如果是修改自己的密码，需要验证当前密码
    if (selectedUser && selectedUser.id === currentUser?.id) {
      if (!passwordData.currentPassword) {
        showSnackbar('请输入当前密码', 'error');
        return;
      }

      // 验证当前密码
      if (window.electronAPI && window.electronAPI.userLogin) {
        const result = await window.electronAPI.userLogin(selectedUser.username, passwordData.currentPassword);
        if (!result.success) {
          showSnackbar('当前密码错误', 'error');
          return;
        }
      }
    }

    try {
      if (selectedUser && window.electronAPI && window.electronAPI.updateUserPassword && currentUser) {
        const result = await window.electronAPI.updateUserPassword(selectedUser.id, passwordData.newPassword, currentUser.id);
        if (result.success) {
          showSnackbar('密码修改成功', 'success');
          handleClosePasswordDialog();
        } else {
          showSnackbar(result.message || '密码修改失败', 'error');
        }
      }
    } catch (error: any) {
      showSnackbar(error.message || '密码修改失败', 'error');
    }
  };

  if (!hasPermission('admin')) {
    return (
      <Box p={3}>
        <Alert severity="warning">您没有权限访问此页面</Alert>
      </Box>
    );
  }

  return (
    <Box p={3}>
      <Box display="flex" justifyContent="space-between" alignItems="center" mb={3}>
        <Typography variant="h5" component="h1">
          用户管理
        </Typography>
        <Button
          variant="contained"
          startIcon={<AddIcon />}
          onClick={() => handleOpenDialog()}
        >
          添加用户
        </Button>
      </Box>

      <TableContainer component={Paper}>
        <Table>
          <TableHead>
            <TableRow>
              <TableCell>用户名</TableCell>
              <TableCell>角色</TableCell>
              <TableCell>邮箱</TableCell>
              <TableCell>创建时间</TableCell>
              <TableCell align="right">操作</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {users.map((user) => (
              <TableRow key={user.id}>
                <TableCell>{user.username}</TableCell>
                <TableCell>
                  <Chip
                    label={user.role === 'super_admin' ? '超管' : '操作员'}
                    color={user.role === 'super_admin' ? 'primary' : 'default'}
                    size="small"
                  />
                </TableCell>
                <TableCell>
                  {user.email || (
                    <Typography variant="body2" color="textSecondary" component="span">
                      未设置
                    </Typography>
                  )}
                </TableCell>
                <TableCell>
                  {new Date(user.createdAt).toLocaleString('zh-CN')}
                </TableCell>
                <TableCell align="right">
                  <IconButton
                    size="small"
                    onClick={() => handleOpenPasswordDialog(user)}
                    title="修改密码"
                  >
                    <LockIcon />
                  </IconButton>
                  <IconButton
                    size="small"
                    onClick={() => handleOpenDialog(user)}
                    title="编辑角色"
                  >
                    <EditIcon />
                  </IconButton>
                  {user.username !== 'root' && (
                    <IconButton
                      size="small"
                      onClick={() => handleDelete(user.id, user.username)}
                      title="删除用户"
                      color="error"
                    >
                      <DeleteIcon />
                    </IconButton>
                  )}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </TableContainer>

      {/* 添加/编辑用户对话框 */}
      <Dialog open={dialogOpen} onClose={handleCloseDialog} maxWidth="sm" fullWidth>
        <DialogTitle>{selectedUser ? '编辑用户' : '添加用户'}</DialogTitle>
        <DialogContent>
          <TextField
            fullWidth
            label="用户名"
            value={formData.username}
            onChange={(e) => setFormData({ ...formData, username: e.target.value })}
            disabled={!!selectedUser}
            margin="normal"
            required
          />
          {!selectedUser && (
            <TextField
              fullWidth
              label="密码"
              type="password"
              value={formData.password}
              onChange={(e) => setFormData({ ...formData, password: e.target.value })}
              margin="normal"
              required
            />
          )}
          <FormControl fullWidth margin="normal">
            <InputLabel>角色</InputLabel>
            <Select
              value={formData.role}
              onChange={(e) => setFormData({ ...formData, role: e.target.value as 'super_admin' | 'operator' })}
              label="角色"
            >
              <MenuItem value="super_admin">超管</MenuItem>
              <MenuItem value="operator">操作员</MenuItem>
            </Select>
          </FormControl>
          <TextField
            fullWidth
            label="邮箱（可选）"
            type="email"
            value={formData.email}
            onChange={(e) => setFormData({ ...formData, email: e.target.value })}
            margin="normal"
            helperText="管理员邮箱用于接收应用使用限制通知邮件"
          />
        </DialogContent>
        <DialogActions>
          <Button onClick={handleCloseDialog}>取消</Button>
          <Button onClick={handleSave} variant="contained">
            保存
          </Button>
        </DialogActions>
      </Dialog>

      {/* 修改密码对话框 */}
      <Dialog open={passwordDialogOpen} onClose={handleClosePasswordDialog} maxWidth="sm" fullWidth>
        <DialogTitle>修改密码</DialogTitle>
        <DialogContent>
          {selectedUser && selectedUser.id === currentUser?.id && (
            <TextField
              fullWidth
              label="当前密码"
              type="password"
              value={passwordData.currentPassword}
              onChange={(e) => setPasswordData({ ...passwordData, currentPassword: e.target.value })}
              margin="normal"
              required
            />
          )}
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
          <Button onClick={handleClosePasswordDialog}>取消</Button>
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

export default UserManagement;

