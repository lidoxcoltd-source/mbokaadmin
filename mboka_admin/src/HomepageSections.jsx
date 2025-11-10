import React from 'react';
import { FiGrid } from 'react-icons/fi';

export const HomepageSections = ({ sections }) => (
  <div className="panel">
    <header className="panel-header">
      <h3><FiGrid aria-hidden="true" /> Homepage Sections</h3>
    </header>
    <div className="panel-body">
      {sections.length === 0 ? (
        <p className="text-muted">No enabled sections.</p>
      ) : (
        <ul className="list">
          {sections.map(s => (
            <li key={s.id} className="list-item">
              <FiGrid aria-hidden="true" />
              <strong>{s.title || s.id}</strong>
              {s.tag && <span className="tag">#{s.tag}</span>}
            </li>
          ))}
        </ul>
      )}
    </div>
  </div>
);