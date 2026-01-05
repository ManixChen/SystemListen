import { useEffect, useState } from 'react';
import { Box, Typography, Card, CardContent, Grid, Chip, CircularProgress } from '@mui/material';
import { useAppStore } from '../../stores/appStore';

function Categories() {
  const { apps } = useAppStore();
  const [categories, setCategories] = useState<Array<{ category: string; count: number }>>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadCategories();
  }, [apps]);

  const loadCategories = async () => {
    try {
      if (window.electronAPI) {
        const cats = await window.electronAPI.getCategories();
        setCategories(cats);
      }
    } catch (error) {
      console.error('Error loading categories:', error);
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <Box display="flex" justifyContent="center" alignItems="center" minHeight="400px">
        <CircularProgress />
      </Box>
    );
  }

  return (
    <Box>
      <Typography variant="h4" gutterBottom sx={{ color: '#000', fontWeight: 700 }}>
        分类管理
      </Typography>
      <Grid container spacing={3} sx={{ mt: 2 }}>
        {categories.map((cat) => (
          <Grid item xs={12} sm={6} md={4} key={cat.category}>
            <Card>
              <CardContent>
                <Box display="flex" justifyContent="space-between" alignItems="center">
                  <Typography variant="h6">{cat.category}</Typography>
                  <Chip label={`${cat.count} 个应用`} color="primary" />
                </Box>
              </CardContent>
            </Card>
          </Grid>
        ))}
      </Grid>
    </Box>
  );
}

export default Categories;

