import React from 'react';

export const StatCard = ({ icon: Icon, label, value, color }) => (
  <article className="stat-card" style={{ '--stat-color': color }}>
    <div className="stat-icon" style={{ color, backgroundColor: `${color}1a` }}>
      <Icon size={22} aria-hidden="true" />
    </div>
    <div className="stat-info">
      <p className="stat-label">{label}</p>
      <p className="stat-value">{value}</p>
    </div>
  </article>
);