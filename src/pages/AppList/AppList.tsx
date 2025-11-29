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
  IconButton,
  Menu,
  MenuItem,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Button,
  FormControl,
  InputLabel,
  Select,
  CircularProgress,
} from '@mui/material';
import MoreVertIcon from '@mui/icons-material/MoreVert';
import { useAppStore, App } from '../../stores/appStore';

function AppList() {
  const { apps, setApps, loading, setLoading } = useAppStore();
  const [searchTerm, setSearchTerm] = useState('');
  const [anchorEl, setAnchorEl] = useState<null | HTMLElement>(null);
  const [selectedApp, setSelectedApp] = useState<App | null>(null);
  const [editDialogOpen, setEditDialogOpen] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState('');

  useEffect(() => {
    loadApps();
  }, []);

  const loadApps = async () => {
    try {
      setLoading(true);
      if (window.electronAPI) {
        const appList = await window.electronAPI.getApps();
        setApps(appList);
      }
    } catch (error) {
      console.error('Error loading apps:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleMenuOpen = (event: React.MouseEvent<HTMLElement>, app: App) => {
    setAnchorEl(event.currentTarget);
    setSelectedApp(app);
  };

  const handleMenuClose = () => {
    setAnchorEl(null);
  };

  const handleEditCategory = () => {
    if (selectedApp) {
      setSelectedCategory(selectedApp.category);
      setEditDialogOpen(true);
    }
    handleMenuClose();
  };

  const handleSaveCategory = async () => {
    if (selectedApp && window.electronAPI) {
      const success = await window.electronAPI.updateAppCategory(
        selectedApp.id,
        selectedCategory
      );
      if (success) {
        loadApps();
        setEditDialogOpen(false);
      }
    }
  };

  const filteredApps = apps.filter(
    (app) =>
      app.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      app.processName.toLowerCase().includes(searchTerm.toLowerCase())
  );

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
      <Typography variant="h4" gutterBottom>
        应用列表
      </Typography>
      <Box sx={{ mb: 3, mt: 2 }}>
        <TextField
          fullWidth
          label="搜索应用"
          variant="outlined"
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          sx={{ maxWidth: 400 }}
        />
      </Box>
      <Grid container spacing={2}>
        {filteredApps.map((app) => (
          <Grid item xs={12} sm={6} md={4} key={app.id}>
            <Card>
              <CardContent>
                <Box display="flex" alignItems="center" justifyContent="space-between">
                  <Box display="flex" alignItems="center" flex={1}>
                    <Avatar sx={{ mr: 2, bgcolor: 'primary.main' }}>
                      {app.name.charAt(0).toUpperCase()}
                    </Avatar>
                    <Box flex={1}>
                      <Typography variant="h6">{app.name}</Typography>
                      <Typography variant="body2" color="textSecondary">
                        {app.processName}
                      </Typography>
                      <Chip
                        label={app.category}
                        size="small"
                        sx={{ mt: 1 }}
                        color={app.category === 'Games' ? 'error' : 'default'}
                      />
                    </Box>
                  </Box>
                  <IconButton onClick={(e) => handleMenuOpen(e, app)}>
                    <MoreVertIcon />
                  </IconButton>
                </Box>
              </CardContent>
            </Card>
          </Grid>
        ))}
      </Grid>

      <Menu anchorEl={anchorEl} open={Boolean(anchorEl)} onClose={handleMenuClose}>
        <MenuItem onClick={handleEditCategory}>编辑分类</MenuItem>
      </Menu>

      <Dialog open={editDialogOpen} onClose={() => setEditDialogOpen(false)}>
        <DialogTitle>编辑应用分类</DialogTitle>
        <DialogContent>
          <FormControl fullWidth sx={{ mt: 2 }}>
            <InputLabel>分类</InputLabel>
            <Select
              value={selectedCategory}
              onChange={(e) => setSelectedCategory(e.target.value)}
              label="分类"
            >
              {categories.map((cat) => (
                <MenuItem key={cat} value={cat}>
                  {cat}
                </MenuItem>
              ))}
            </Select>
          </FormControl>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setEditDialogOpen(false)}>取消</Button>
          <Button onClick={handleSaveCategory} variant="contained">
            保存
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}

export default AppList;

