import React from 'react';
import { NavLink } from 'react-router-dom';
import { FiGrid, FiPackage, FiShoppingCart, FiUsers, FiBarChart2, FiSettings, FiLogOut, FiChevronLeft, FiChevronRight, FiImage, FiLayout, FiStar, FiSpeaker } from 'react-icons/fi';
import './Sidebar.css';

const NAV_ITEMS = [
  { to: '/dashboard', label: 'Dashboard', icon: <FiGrid /> },
  { to: '/products', label: 'Products', icon: <FiPackage /> },
  { to: '/categories', label: 'Categories', icon: <FiGrid /> },
  { to: '/sections', label: ' Sections', icon: <FiLayout /> },
  { to: '/coupons', label: 'Coupons', icon: <FiGrid /> },
  { to: '/orders', label: 'Orders', icon: <FiShoppingCart /> },
  { to: '/auctions', label: 'Manage Auctions', icon: <FiGrid /> },
  { to: '/auctions/new', label: 'Create Auction', icon: <FiGrid /> },
  { to: '/media', label: 'Media', icon: <FiImage /> }, // added
  { to: '/customers', label: 'Customers', icon: <FiUsers /> },
  { to: '/rewards', label: 'Rewards', icon: <FiStar /> },
  { to: '/reports', label: 'Reports', icon: <FiBarChart2 /> },
  { to: '/announcements', label: 'Announcements', icon: <FiSpeaker /> },
  { to: '/settings', label: 'Settings', icon: <FiSettings /> },
  { to: '/settings/dropdown-titles', label: 'Dropdown Titles', icon: <FiSettings /> }
];

function Sidebar({ collapsed, onToggle, onLogout }) {
  return (
    <aside className={`sidebar ${collapsed ? 'collapsed' : ''}`}>
      <div className="sidebar-header">
        <span className="logo">MB</span>
        {!collapsed && <span className="brand-name">Mboka Admin</span>}
      </div>
      
      <button className="collapse-btn" onClick={onToggle}>
        {collapsed ? <FiChevronRight /> : <FiChevronLeft />}
      </button>

      <nav className="sidebar-nav">
        {NAV_ITEMS.map(item => (
          <NavLink
            key={item.to}
            to={item.to}
            className="nav-item"
            title={collapsed ? item.label : undefined}
            end
          >
            <span className="icon">{item.icon}</span>
            {!collapsed && <span className="label">{item.label}</span>}
          </NavLink>
        ))}
      </nav>

      <div className="sidebar-footer">
        <button onClick={onLogout} className="nav-item logout-btn" type="button">
          <span className="icon"><FiLogOut /></span>
          {!collapsed && <span className="label">Logout</span>}
        </button>
      </div>
    </aside>
  );
}

export default Sidebar;