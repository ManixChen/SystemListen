import { Routes, Route } from 'react-router-dom';
import Layout from '../components/Layout/Layout';
import Dashboard from '../pages/Dashboard/Dashboard';
import AppList from '../pages/AppList/AppList';
import ProcessMonitor from '../pages/ProcessMonitor/ProcessMonitor';
import Statistics from '../pages/Statistics/Statistics';
import Categories from '../pages/Categories/Categories';
import Restrictions from '../pages/Restrictions/Restrictions';
import Settings from '../pages/Settings/Settings';
import UserManagement from '../pages/UserManagement/UserManagement';

function AppRouter() {
  return (
    <Layout>
      <Routes>
        <Route path="/" element={<Dashboard />} />
        <Route path="/apps" element={<AppList />} />
        <Route path="/processes" element={<ProcessMonitor />} />
        <Route path="/statistics" element={<Statistics />} />
        <Route path="/categories" element={<Categories />} />
        <Route path="/restrictions" element={<Restrictions />} />
        <Route path="/settings" element={<Settings />} />
        <Route path="/users" element={<UserManagement />} />
      </Routes>
    </Layout>
  );
}

export default AppRouter;

