import React from 'react';
import { NavLink } from 'react-router-dom';
import './Sidebar.css';

// Central nav configuration for easier future changes
const NAV_ITEMS = [
  { to: '/dashboard', label: 'Dashboard', icon: (
    <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 13h8V3H3v10zm0 8h8v-6H3v6zm10 0h8V11h-8v10zm0-18v6h8V3h-8z" /></svg>
  ) },
  { to: '/products', label: 'Products', icon: (
    <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2 2 7l10 5 10-5-10-5zm0 7.4L4 7v10l8 4 8-4V7l-8 2.4z" /></svg>
  ) },
  { to: '/orders', label: 'Orders', icon: (
    <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 3h10a2 2 0 0 1 2 2v2H5V5a2 2 0 0 1 2-2zm12 6v10a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V9h14zM9 12v6h2v-6H9zm4 0v6h2v-6h-2z" /></svg>
  ) },
  { to: '/customers', label: 'Customers', icon: (
    <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 12c2.7 0 5-2.3 5-5s-2.3-5-5-5-5 2.3-5 5 2.3 5 5 5zm0 2c-3.3 0-10 1.7-10 5v2h20v-2c0-3.3-6.7-5-10-5z" /></svg>
  ) },
  { to: '/reports', label: 'Reports', icon: (
    <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 3v18h18V3H3zm4 14H5v-2h2v2zm0-4H5v-2h2v2zm0-4H5V7h2v2zm12 8H9v-2h10v2zm0-4H9v-2h10v2zm0-4H9V7h10v2z" /></svg>
  ) },
  { to: '/settings', label: 'Settings', icon: (
    <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M19.14 12.94c.04-.3.06-.62.06-.94s-.02-.64-.07-.94l2.03-1.58a.5.5 0 0 0 .12-.64l-1.92-3.32a.5.5 0 0 0-.6-.22l-2.39.96a7.03 7.03 0 0 0-1.63-.94l-.36-2.54A.5.5 0 0 0 13.39 2h-3.78a.5.5 0 0 0-.5.42l-.36 2.54c-.6.24-1.15.56-1.64.94l-2.38-.96a.5.5 0 0 0-.6.22L1.21 8.02a.5.5 0 0 0 .12.64l2.03 1.58c-.05.3-.07.63-.07.96 0 .32.02.63.07.93l-2.03 1.58a.5.5 0 0 0-.12.64l1.92 3.32c.15.26.46.36.74.24l2.39-.96c.49.38 1.04.7 1.63.94l.36 2.54c.04.24.25.42.5.42h3.78c.25 0 .46-.18.5-.42l.36-2.54c.6-.24 1.15-.56 1.64-.94l2.38.96c.28.12.6.02.74-.24l1.92-3.32a.5.5 0 0 0-.12-.64l-2.03-1.58ZM12 15.5A3.5 3.5 0 1 1 12 8a3.5 3.5 0 0 1 0 7.5Z" /></svg>
  ) }
];

function Sidebar({ collapsed, onToggle, onLogout }) {
  return (
    <aside className={`sidebar ${collapsed ? 'collapsed' : ''}`} aria-label="Primary navigation">
      <div className="side-header">
        <button className="collapse-btn" onClick={onToggle} aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}>
          <span className="logo-mark">MB</span>
          {!collapsed && <span className="brand-text">Mboka Admin</span>}
          <span className="chevron" aria-hidden="true">{collapsed ? '›' : '‹'}</span>
        </button>
      </div>
      <nav className="nav" role="navigation">
        {NAV_ITEMS.map(item => (
          <NavLink
            key={item.to}
            to={item.to}
            className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}
            title={collapsed ? item.label : undefined}
            end
          >
            <span className="icon" aria-hidden="true">{item.icon}</span>
            {!collapsed && <span className="label">{item.label}</span>}
          </NavLink>
        ))}
      </nav>
      <div className="side-footer">
        <button onClick={onLogout} className="logout-btn" type="button">Logout</button>
      </div>
    </aside>
  );
}

export default Sidebar;
