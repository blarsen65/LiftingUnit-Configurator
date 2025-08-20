import React, { useState, useEffect } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate, Outlet } from 'react-router-dom';
import LoginPage from './pages/LoginPage';
import RegisterPage from './pages/RegisterPage';
import DashboardPage from './pages/DashboardPage'; // Keep import for now, might be used elsewhere
import UserAdminPage from './pages/UserAdminPage';
import PumpConfiguratorPage from './pages/PumpConfiguratorPage';
import MainConfiguratorOverviewPage from './pages/MainConfiguratorOverviewPage';
import MainLayout from './layouts/MainLayout';

interface User {
  id: number;
  name: string;
  role: string;
}

// A component to protect routes that require authentication
const ProtectedRoute: React.FC<{ user: User | null }> = ({ user }) => {
  if (!user) {
    return <Navigate to="/login" replace />;
  }
  // Out-commented for now, will be used later
  // return <Outlet />;
};

const App: React.FC = () => {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  // Check for active session on component mount
  useEffect(() => {
    const checkSession = async () => {
      try {
        const response = await fetch('/api/me', {credentials: 'include'});
        if (response.ok) {
          const data = await response.json();
          setUser(data.user);
        } else {
          setUser(null);
        }c
      } catch (error) {
        console.error('Session check failed:', error);
        setUser(null);
      } finally {
        setLoading(false);
      }
    };
    checkSession();
  }, []);

  const handleLogin = (loggedInUser: User) => {
    setUser(loggedInUser);
    // Redirect to configurator after login
    // This is handled by LoginPage.tsx now, but keeping this for clarity if logic moves here
  };

  const handleLogout = async () => {
    try {
        await fetch('/api/logout', { method: 'POST', credentials: 'include' });
    } catch (error) {
        console.error('Logout failed:', error);
    }
    setUser(null);
  };

  if (loading) {
    return <div>Loading...</div>;
  }

  return (
    <Router>
      <Routes>
        {/* Public routes */}
        <Route path="/login" element={!user ? <LoginPage onLogin={handleLogin} /> : <Navigate to="/" />} />
        <Route path="/register" element={!user ? <RegisterPage /> : <Navigate to="/" />} />
        <Route path="/configurator" element={<PumpConfiguratorPage />} />

        {/* Routes for logged-in users, wrapped in MainLayout */}
        <Route 
          path="/" 
          element={user ? <MainLayout user={user} onLogout={handleLogout} /> : <Navigate to="/login" />}
        >
          <Route index element={<MainConfiguratorOverviewPage />} />
          {user?.role === 'admin' && (
            <Route path="admin/users" element={<UserAdminPage />} />
          )}
          {/* Add other protected routes here */}
        </Route>

        {/* Fallback for any other path */}
        <Route path="*" element={<Navigate to={user ? "/" : "/login"} />} />
      </Routes>
    </Router>
  );
};

export default App;