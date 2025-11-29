import { useEffect, useState } from 'react';
import {
  Box,
  Typography,
  Card,
  CardContent,
  Button,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  TextField,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  Switch,
  FormControlLabel,
  CircularProgress,
} from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import { useAppStore } from '../../stores/appStore';

function Restrictions() {
  const { apps } = useAppStore();
  const [rules, setRules] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [formData, setFormData] = useState({
    ruleType: 'app' as 'app' | 'category',
    appId: '',
    category: '',
    maxDailyDuration: '',
    maxSingleDuration: '',
    maxDailyCount: '',
    allowedTimeStart: '',
    allowedTimeEnd: '',
    isEnabled: true,
  });

  useEffect(() => {
    loadRules();
  }, []);

  const loadRules = async () => {
    try {
      if (window.electronAPI) {
        const ruleList = await window.electronAPI.getRestrictionRules();
        setRules(ruleList);
      }
    } catch (error) {
      console.error('Error loading rules:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleSave = async () => {
    try {
      if (window.electronAPI) {
        const rule = {
          ...formData,
          maxDailyDuration: formData.maxDailyDuration ? parseInt(formData.maxDailyDuration) * 60 : undefined,
          maxSingleDuration: formData.maxSingleDuration ? parseInt(formData.maxSingleDuration) * 60 : undefined,
          maxDailyCount: formData.maxDailyCount ? parseInt(formData.maxDailyCount) : undefined,
          isEnabled: formData.isEnabled ? 1 : 0,
        };
        const success = await window.electronAPI.setRestrictionRule(rule);
        if (success) {
          loadRules();
          setDialogOpen(false);
          resetForm();
        }
      }
    } catch (error) {
      console.error('Error saving rule:', error);
    }
  };

  const resetForm = () => {
    setFormData({
      ruleType: 'app',
      appId: '',
      category: '',
      maxDailyDuration: '',
      maxSingleDuration: '',
      maxDailyCount: '',
      allowedTimeStart: '',
      allowedTimeEnd: '',
      isEnabled: true,
    });
  };

  const categories = Array.from(new Set(apps.map((app) => app.category)));

  if (loading) {
    return (
      <Box display="flex" justifyContent="center" alignItems="center" minHeight="400px">
        <CircularProgress />
      </Box>
    );
  }

  return (
    <Box>
      <Box display="flex" justifyContent="space-between" alignItems="center" mb={3}>
        <Typography variant="h4">限制设置</Typography>
        <Button
          variant="contained"
          startIcon={<AddIcon />}
          onClick={() => setDialogOpen(true)}
        >
          添加规则
        </Button>
      </Box>

      {rules.length === 0 ? (
        <Card>
          <CardContent>
            <Typography color="textSecondary" align="center">
              暂无限制规则，点击"添加规则"创建
            </Typography>
          </CardContent>
        </Card>
      ) : (
        <Box>
          {rules.map((rule) => (
            <Card key={rule.id} sx={{ mb: 2 }}>
              <CardContent>
                <Typography variant="h6">
                  {rule.ruleType === 'app'
                    ? apps.find((a) => a.id === rule.appId)?.name || '未知应用'
                    : rule.category}
                </Typography>
                <Typography variant="body2" color="textSecondary">
                  类型: {rule.ruleType === 'app' ? '应用' : '分类'}
                </Typography>
                {rule.maxDailyDuration && (
                  <Typography variant="body2">
                    每日最大时长: {Math.floor(rule.maxDailyDuration / 60)} 分钟
                  </Typography>
                )}
                {rule.maxSingleDuration && (
                  <Typography variant="body2">
                    单次最大时长: {Math.floor(rule.maxSingleDuration / 60)} 分钟
                  </Typography>
                )}
                {rule.maxDailyCount && (
                  <Typography variant="body2">每日最大次数: {rule.maxDailyCount}</Typography>
                )}
              </CardContent>
            </Card>
          ))}
        </Box>
      )}

      <Dialog open={dialogOpen} onClose={() => setDialogOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle>添加限制规则</DialogTitle>
        <DialogContent>
          <FormControl fullWidth sx={{ mt: 2 }}>
            <InputLabel>规则类型</InputLabel>
            <Select
              value={formData.ruleType}
              onChange={(e) =>
                setFormData({ ...formData, ruleType: e.target.value as 'app' | 'category' })
              }
              label="规则类型"
            >
              <MenuItem value="app">应用</MenuItem>
              <MenuItem value="category">分类</MenuItem>
            </Select>
          </FormControl>

          {formData.ruleType === 'app' ? (
            <FormControl fullWidth sx={{ mt: 2 }}>
              <InputLabel>应用</InputLabel>
              <Select
                value={formData.appId}
                onChange={(e) => setFormData({ ...formData, appId: e.target.value })}
                label="应用"
              >
                {apps.map((app) => (
                  <MenuItem key={app.id} value={app.id}>
                    {app.name}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>
          ) : (
            <FormControl fullWidth sx={{ mt: 2 }}>
              <InputLabel>分类</InputLabel>
              <Select
                value={formData.category}
                onChange={(e) => setFormData({ ...formData, category: e.target.value })}
                label="分类"
              >
                {categories.map((cat) => (
                  <MenuItem key={cat} value={cat}>
                    {cat}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>
          )}

          <TextField
            fullWidth
            label="每日最大时长（分钟）"
            type="number"
            value={formData.maxDailyDuration}
            onChange={(e) => setFormData({ ...formData, maxDailyDuration: e.target.value })}
            sx={{ mt: 2 }}
          />

          <TextField
            fullWidth
            label="单次最大时长（分钟）"
            type="number"
            value={formData.maxSingleDuration}
            onChange={(e) => setFormData({ ...formData, maxSingleDuration: e.target.value })}
            sx={{ mt: 2 }}
          />

          <TextField
            fullWidth
            label="每日最大次数"
            type="number"
            value={formData.maxDailyCount}
            onChange={(e) => setFormData({ ...formData, maxDailyCount: e.target.value })}
            sx={{ mt: 2 }}
          />

          <FormControlLabel
            control={
              <Switch
                checked={formData.isEnabled}
                onChange={(e) => setFormData({ ...formData, isEnabled: e.target.checked })}
              />
            }
            label="启用规则"
            sx={{ mt: 2 }}
          />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDialogOpen(false)}>取消</Button>
          <Button onClick={handleSave} variant="contained">
            保存
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}

export default Restrictions;

