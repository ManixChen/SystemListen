import { ThemeProvider, CssBaseline } from '@mui/material';
import { BrowserRouter } from 'react-router-dom';
import { lightTheme, darkTheme } from './themes/theme';
import AppRouter from './routes/AppRouter';
import { useSettingsStore } from './stores/settingsStore';

function App() {
  const { themeMode } = useSettingsStore();
  const theme = themeMode === 'dark' ? darkTheme : lightTheme;

  return (
    <ThemeProvider theme={theme}>
      <CssBaseline />
      <BrowserRouter>
        <AppRouter />
      </BrowserRouter>
    </ThemeProvider>
  );
}

export default App;

