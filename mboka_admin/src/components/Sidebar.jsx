import React from 'react';
import { NavLink } from 'react-router-dom';
import { FiGrid, FiPackage, FiShoppingCart, FiUsers, FiBarChart2, FiSettings, FiLogOut, FiChevronLeft, FiChevronRight, FiImage, FiLayout, FiStar, FiSpeaker, FiLock, FiShield, FiFileText, FiFile, FiPhone, FiUserCheck, FiShoppingBag, FiLink, FiBell } from 'react-icons/fi';
import { usePermissions } from '../hooks/usePermissions';
import { useAuthContext } from '../auth/AuthContext';
import './Sidebar.css';

const NAV_ITEMS = [
  { to: '/dashboard', label: 'Dashboard', icon: <FiGrid />, permission: null }, // Everyone can see dashboard
  { to: '/products', label: 'Products', icon: <FiPackage />, permission: 'canManageProducts' },
  { to: '/seller-submissions', label: 'Seller Submissions', icon: <FiShoppingBag />, permission: 'canManageProducts' },
  { to: '/manage-sellers', label: 'Manage Sellers', icon: <FiUsers />, permission: 'manage_sellers' },
  { to: '/seller-accounts', label: 'Seller Accounts', icon: <FiUsers />, permission: 'canManageProducts' },
  { to: '/categories', label: 'Categories', icon: <FiGrid />, permission: 'canManageCategories' },
  { to: '/sections', label: ' Sections', icon: <FiLayout />, permission: 'canManageSections' },
  { to: '/coupons', label: 'Coupons', icon: <FiGrid />, permission: 'canManageCoupons' },
  { to: '/orders', label: 'Orders', icon: <FiShoppingCart />, permission: 'canManageOrders' },
  { to: '/auctions', label: 'Manage Auctions', icon: <FiGrid />, permission: 'canManageAuctions' },
  { to: '/auctions/new', label: 'Create Auction', icon: <FiGrid />, permission: 'canManageAuctions' },
  { to: '/media', label: 'Media', icon: <FiImage />, permission: 'canManageMedia' },
  { to: '/customers', label: 'Customers', icon: <FiUsers />, permission: 'canManageUsers' },
  { to: '/rewards', label: 'Rewards', icon: <FiStar />, permission: 'canManageRewards' },
  { to: '/reports', label: 'Reports', icon: <FiBarChart2 />, permission: 'canViewReports' },
  { to: '/announcements', label: 'Announcements', icon: <FiSpeaker />, permission: 'canManageAnnouncements' },
  { to: '/notifications', label: 'Notifications', icon: <FiBell />, permission: 'canManageNotifications' },
  { to: '/settings/app-block', label: 'App Block', icon: <FiLock />, permission: 'canBlockApp' },
  { to: '/settings/admin-permissions', label: 'Admin Permissions', icon: <FiShield />, permission: 'canManagePermissions' },
  { to: '/settings/dropdown-titles', label: 'Dropdown Titles', icon: <FiSettings />, permission: 'canManageDropdownTitles' },
  { to: '/settings/privacy-policy', label: 'Privacy Policy', icon: <FiFileText />, permission: 'canManagePermissions' },
  { to: '/settings/terms-of-service', label: 'Terms of Service', icon: <FiFile />, permission: 'canManagePermissions' },
  { to: '/settings/contact-info', label: 'Contact Info', icon: <FiPhone />, permission: 'canManagePermissions' },
  { to: '/settings/beta-testers', label: 'Beta Testers', icon: <FiUserCheck />, permission: 'canManagePermissions' },
  { to: '/settings/url-manager', label: 'URL Manager', icon: <FiLink />, permission: 'canManagePermissions' },
  { to: '/settings/prioritized-categories', label: 'Prioritized Categories', icon: <FiStar />, permission: 'canManagePermissions' }
];

function Sidebar({ collapsed, onToggle, onLogout }) {
  const { hasPermission } = usePermissions();
  const { user } = useAuthContext();

  // Filter navigation items based on permissions
  const filteredNavItems = NAV_ITEMS.filter(item =>
    item.permission === null || hasPermission(item.permission)
  );

  return (
    <aside className={`sidebar ${collapsed ? 'collapsed' : ''}`}>
      <div className="sidebar-header">
        <span className="logo">MB</span>
        {!collapsed && <span className="brand-name">Mboka Admin</span>}
        {!collapsed && user && (
          <div className="user-role" style={{ fontSize: '0.8rem', color: '#666', marginTop: '5px' }}>
            Role: {user.role || 'No role set'}
          </div>
        )}
      </div>

      <button className="collapse-btn" onClick={onToggle}>
        {collapsed ? <FiChevronRight /> : <FiChevronLeft />}
      </button>

      <nav className="sidebar-nav">
        {filteredNavItems.map(item => (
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
        <button onClick={onLogout} className="logout-btn nav-item" type="button">
          <span className="icon"><FiLogOut /></span>
          {!collapsed && <span className="label">Logout</span>}
        </button>
      </div>
    </aside>
  );
}

export default Sidebar;