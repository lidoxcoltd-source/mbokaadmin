import React from 'react';
import { FiPackage, FiBarChart2, FiLifeBuoy, FiUsers, FiSpeaker, FiLock, FiExternalLink } from 'react-icons/fi';

export const QuickActions = ({ permissions = {} }) => (
  <div className="panel">
    <header className="panel-header">
      <h3><FiBarChart2 aria-hidden="true" /> Quick Actions</h3>
    </header>
    <div className="panel-body quick-grid">
      {(permissions && permissions.canManageProducts) && (
        <button className="qa inventory"><FiPackage /> Manage Inventory</button>
      )}
      {(permissions && permissions.canViewReports) && (
        <button className="qa reports"><FiBarChart2 /> View Reports</button>
      )}
      {(permissions && permissions.canManageUsers) && (
        <button className="qa users"><FiUsers /> Manage Users</button>
      )}
      {(permissions && permissions.canManageAnnouncements) && (
        <button className="qa announcements"><FiSpeaker /> Announcements</button>
      )}
      {(permissions && permissions.canBlockApp) && (
        <button className="qa block"><FiLock /> App Block</button>
      )}
      <a
        href="/seller-submit"
        target="_blank"
        rel="noopener noreferrer"
        className="qa seller-form"
      >
        <FiExternalLink /> Seller Form
      </a>
      <button className="qa support"><FiLifeBuoy /> Get Support</button>
    </div>
  </div>
);