import { useEffect, useState } from 'react';
import {
  Box,
  Typography,
  TextField,
  Card,
  CardContent,
  Grid,
  Chip,
  Avatar,
  CircularProgress,
  Alert,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Paper,
  IconButton,
  Tooltip,
} from '@mui/material';
import RefreshIcon from '@mui/icons-material/Refresh';
import MemoryIcon from '@mui/icons-material/Memory';
import SpeedIcon from '@mui/icons-material/Speed';

interface Process {
  pid: number;
  name: string;
  cpu: number;
  mem: number;
  path?: string;
}

function ProcessMonitor() {
  const [processes, setProcesses] = useState<Process[]>([]);
  const [loading, setLoading] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    loadProcesses();
    // 每5秒自动刷新一次
    const interval = setInterval(loadProcesses, 5000);
    return () => clearInterval(interval);
  }, []);

  const loadProcesses = async () => {
    try {
      setLoading(true);
      setError(null);
      if (window.electronAPI && window.electronAPI.getProcesses) {
        const processList = await window.electronAPI.getProcesses();
        // 按 CPU 使用率排序
        const sorted = processList.sort((a: Process, b: Process) => (b.cpu || 0) - (a.cpu || 0));
        setProcesses(sorted);
      } else {
        setError('进程监控功能不可用');
      }
    } catch (err) {
      console.error('Error loading processes:', err);
      setError(`加载进程失败: ${err instanceof Error ? err.message : String(err)}`);
    } finally {
      setLoading(false);
    }
  };

  const filteredProcesses = processes.filter((process) =>
    process.name.toLowerCase().includes(searchTerm.toLowerCase())
  );

  // 格式化内存大小
  const formatMemory = (bytes: number): string => {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(2)} KB`;
    if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
    return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
  };

  if (loading && processes.length === 0) {
    return (
      <Box display="flex" justifyContent="center" alignItems="center" minHeight="400px">
        <CircularProgress />
      </Box>
    );
  }

  return (
    <Box>
      <Box display="flex" justifyContent="space-between" alignItems="center" mb={2}>
        <Typography variant="h4" sx={{ color: '#000', fontWeight: 700 }}>进程监控</Typography>
        <Box display="flex" gap={2} alignItems="center">
          <TextField
            label="搜索进程"
            variant="outlined"
            size="small"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            sx={{ width: 300 }}
            placeholder="输入进程名称..."
          />
          <IconButton onClick={loadProcesses} disabled={loading}>
            <RefreshIcon />
          </IconButton>
        </Box>
      </Box>

      {error && (
        <Alert severity="error" sx={{ mb: 3 }} onClose={() => setError(null)}>
          {error}
        </Alert>
      )}

      <Box sx={{ mb: 2 }}>
        <Typography variant="body2" color="textSecondary">
          共 {filteredProcesses.length} 个进程
        </Typography>
      </Box>

      <TableContainer component={Paper}>
        <Table>
          <TableHead>
            <TableRow>
              <TableCell>进程名称</TableCell>
              <TableCell align="right">PID</TableCell>
              <TableCell align="right">CPU 使用率</TableCell>
              <TableCell align="right">内存使用</TableCell>
              <TableCell>路径</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {filteredProcesses.length === 0 ? (
              <TableRow>
                <TableCell colSpan={5} align="center">
                  <Typography variant="body2" color="textSecondary">
                    {searchTerm ? '没有找到匹配的进程' : '没有进程数据'}
                  </Typography>
                </TableCell>
              </TableRow>
            ) : (
              filteredProcesses.map((process) => (
                <TableRow key={process.pid} hover>
                  <TableCell>
                    <Box display="flex" alignItems="center" gap={1}>
                      <Avatar sx={{ width: 32, height: 32, bgcolor: 'primary.main', fontSize: '0.75rem' }}>
                        {process.name.charAt(0).toUpperCase()}
                      </Avatar>
                      <Typography variant="body2" fontWeight="medium">
                        {process.name}
                      </Typography>
                    </Box>
                  </TableCell>
                  <TableCell align="right">
                    <Chip label={process.pid} size="small" variant="outlined" />
                  </TableCell>
                  <TableCell align="right">
                    <Box display="flex" alignItems="center" justifyContent="flex-end" gap={1}>
                      <SpeedIcon fontSize="small" color={process.cpu > 50 ? 'error' : process.cpu > 20 ? 'warning' : 'action'} />
                      <Typography variant="body2" color={process.cpu > 50 ? 'error.main' : process.cpu > 20 ? 'warning.main' : 'text.primary'}>
                        {process.cpu.toFixed(2)}%
                      </Typography>
                    </Box>
                  </TableCell>
                  <TableCell align="right">
                    <Box display="flex" alignItems="center" justifyContent="flex-end" gap={1}>
                      <MemoryIcon fontSize="small" />
                      <Typography variant="body2">{formatMemory(process.mem)}</Typography>
                    </Box>
                  </TableCell>
                  <TableCell>
                    <Tooltip title={process.path || '未知路径'}>
                      <Typography variant="body2" color="textSecondary" sx={{ maxWidth: 400, overflow: 'hidden', textOverflow: 'ellipsis' }}>
                        {process.path || '-'}
                      </Typography>
                    </Tooltip>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </TableContainer>
    </Box>
  );
}

export default ProcessMonitor;

