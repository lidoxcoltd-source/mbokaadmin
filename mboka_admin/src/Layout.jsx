import React, { useState } from 'react';
import { Outlet, useLocation, useNavigate } from 'react-router-dom';
import Sidebar from './components/Sidebar.jsx';
import { signOut } from 'firebase/auth';
import { auth } from './firebaseConfig';
import { FiPlus } from 'react-icons/fi';

const PageHeader = () => {
  const location = useLocation();
  const navigate = useNavigate();

  // Determine what to show based on the current path
  const isDashboard = location.pathname.startsWith('/dashboard');

  return (
    <header className="page-header">
      <h1>{isDashboard ? 'Dashboard' : 'Manage Products'}</h1>
      <p>{isDashboard ? "Welcome back, here's a summary of your store." : 'View, search, and manage all products.'}</p>
      <button className="btn-primary" onClick={() => navigate('/products/new')}><FiPlus /> Add New Product</button>
    </header>
  );
};

function Layout() {
  const [collapsed, setCollapsed] = useState(false);
  const navigate = useNavigate();

  const handleLogout = async () => {
    await signOut(auth);
    navigate('/login', { replace: true });
  };

  return (
    <div className={`app-shell full-screen ${collapsed ? 'collapsed' : ''}`}>
      <Sidebar
        collapsed={collapsed}
        onToggle={() => setCollapsed(c => !c)}
        onLogout={handleLogout}
      />
      <div className="main-area">
        <PageHeader />
        <Outlet context={{ collapsed }} />
      </div>
    </div>
  );
}

export default Layout;