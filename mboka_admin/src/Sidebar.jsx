import React from 'react';
import { NavLink } from 'react-router-dom';
import { FiGrid, FiPackage, FiUsers, FiBell } from 'react-icons/fi';
import './Sidebar.css';

function Sidebar() {
  return (
    <nav className="sidebar">
      <div className="sidebar-header">
        <h3>Mboka Admin</h3>
      </div>
      <ul className="sidebar-menu">
        <li>
          <NavLink to="/" end>
            <FiGrid />
            <span>Dashboard</span>
          </NavLink>
        </li>
        <li>
          <NavLink to="/orders">
            <FiPackage />
            <span>Manage Orders</span>
          </NavLink>
        </li>
        <li>
          <NavLink to="/customers">
            <FiUsers />
            <span>Customers</span>
          </NavLink>
        </li>
        <li>
          <NavLink to="/notifications">
            <FiBell />
            <span>Notifications</span>
          </NavLink>
        </li>
      </ul>
    </nav>
  );
}

export default Sidebar;