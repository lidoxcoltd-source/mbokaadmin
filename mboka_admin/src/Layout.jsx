import React, { useState } from 'react';
import { Outlet, useNavigate } from 'react-router-dom';
import Sidebar from './components/Sidebar.jsx';
import { signOut } from 'firebase/auth';
import { auth } from './firebaseConfig';
import { FiMenu } from 'react-icons/fi';
import './Layout.css'; // We will create this file for layout-specific styles

function Layout() {
  const [isSidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [isSidebarOpenMobile, setSidebarOpenMobile] = useState(false);
  const navigate = useNavigate();

  const handleLogout = async () => {
    await signOut(auth);
    navigate('/login', { replace: true });
  };

  const toggleSidebar = () => setSidebarCollapsed(c => !c);
  const toggleSidebarMobile = () => setSidebarOpenMobile(o => !o);

  return (
    <div className={`app-shell ${isSidebarCollapsed ? 'collapsed' : ''} ${isSidebarOpenMobile ? 'sidebar-mobile-open' : ''}`}>
      <Sidebar
        collapsed={isSidebarCollapsed}
        onToggle={toggleSidebar}
        onLogout={handleLogout}
      />
      <div className="main-area">
        <header className="main-header">
          <button className="mobile-menu-btn" onClick={toggleSidebarMobile}>
            <FiMenu />
          </button>
        </header>
        <main className="content-outlet">
          <Outlet />
        </main>
      </div>
      {isSidebarOpenMobile && <div className="mobile-overlay" onClick={toggleSidebarMobile}></div>}
    </div>
  );
}

export default Layout;
