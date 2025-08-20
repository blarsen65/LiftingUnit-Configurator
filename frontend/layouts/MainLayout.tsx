import React from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';

// Dummy user object - in a real app, this would come from context or props
interface User {
    name: string;
    role: string;
}

interface MainLayoutProps {
    user: User | null;
    onLogout: () => void;
}

const MainLayout: React.FC<MainLayoutProps> = ({ user, onLogout }) => {
    const navigate = useNavigate();

    const handleLogout = () => {
        onLogout();
        navigate('/login');
    };

    return (
        <div style={{ display: 'flex' }}>
            <nav style={{ width: '200px', borderRight: '1px solid #ccc', padding: '1rem' }}>
                <h2>Main Menu</h2>
                <ul style={{ listStyle: 'none', padding: 0 }}>
                    <li>
                        <NavLink to="/">Configurator Overview</NavLink>
                    </li>
                    <li>
                        <NavLink to="/configurator">Pump Configurator</NavLink>
                    </li>
                    {user?.role === 'admin' && (
                        <li>
                            <NavLink to="/admin/users">User Management</NavLink>
                        </li>
                    )}
                    {/* Add other navigation links here */}
                </ul>
                <div style={{ marginTop: '2rem' }}>
                    {user && <p>Welcome, {user.name}</p>}
                    <button onClick={handleLogout}>Logout</button>
                </div>
            </nav>
            <main style={{ flex: 1, padding: '1rem' }}>
                <Outlet /> {/* This is where the nested route components will be rendered */}
            </main>
        </div>
    );
};

export default MainLayout;
