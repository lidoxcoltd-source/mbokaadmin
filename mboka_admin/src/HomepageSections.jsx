import React from 'react';
import { FiGrid } from 'react-icons/fi';

export const HomepageSections = ({ sections, compact }) => {
  const listClass = compact ? 'mini-list' : 'list';

  if (sections.length === 0) {
    return <p className="text-muted" style={{padding: compact ? '0' : '16px', textAlign: 'center'}}>No enabled sections.</p>;
  }

  return (
    <ul className={listClass}>
      {sections.map(s => (
        <li key={s.id} className="list-item">
          <FiGrid aria-hidden="true" />
          <strong>{s.title || s.id}</strong>
          {s.tag && <span className="tag">#{s.tag}</span>}
        </li>
      ))}
    </ul>
  );
};