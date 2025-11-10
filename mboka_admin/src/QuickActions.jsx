import React from 'react';
import { FiPackage, FiBarChart2, FiLifeBuoy } from 'react-icons/fi';

export const QuickActions = () => (
  <div className="panel">
    <header className="panel-header">
      <h3><FiBarChart2 aria-hidden="true" /> Quick Actions</h3>
    </header>
    <div className="panel-body quick-grid">
      <button className="qa inventory"><FiPackage /> Manage Inventory</button>
      <button className="qa reports"><FiBarChart2 /> View Reports</button>
      <button className="qa support"><FiLifeBuoy /> Get Support</button>
    </div>
  </div>
);