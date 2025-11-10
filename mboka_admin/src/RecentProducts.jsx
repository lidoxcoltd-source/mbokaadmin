import React, { useMemo } from 'react';
import { FiPackage, FiImage } from 'react-icons/fi';

const currencyFormatter = new Intl.NumberFormat(undefined, {
  style: 'currency',
  currency: 'USD',
  minimumFractionDigits: 2,
});

const dateFormatter = new Intl.DateTimeFormat(undefined, {
  year: 'numeric',
  month: 'short',
  day: '2-digit',
});

function safeGet(doc) {
  // Supports: plain object, Firestore DocumentSnapshot, or custom wrapper
  if (!doc) return {};
  if (typeof doc.data === 'function') {
    const data = doc.data();
    return { id: doc.id, ...data };
  }
  return doc;
}

export function RecentProducts({ products = [], compact = false }) {
  const display = products.slice(0, 6).map(safeGet);

  return (
    <div className={`recent-products ${compact ? 'compact' : ''}`}>
      <div className="section-header">
        <h3><FiPackage /> Recent Products</h3>
      </div>
      {display.length === 0 && (
        <div className="empty-inline">
          <FiPackage /> None yet.
        </div>
      )}
      {display.length > 0 && (
        <table className="mini-table">
          <thead>
            <tr>
              <th style={{ width: 42 }}>Img</th>
              <th>Name</th>
              <th style={{ width: 80 }}>Price</th>
              <th style={{ width: 70 }}>Stock</th>
              <th style={{ width: 100 }}>Added</th>
            </tr>
          </thead>
          <tbody>
            {display.map(p => {
              const price = typeof p.price === 'number'
                ? currencyFormatter.format(p.price)
                : '—';
              const stock = (p.stock ?? '—');
              const ts = p.timestamp?._seconds
                ? dateFormatter.format(new Date(p.timestamp._seconds * 1000))
                : p.timestamp instanceof Date
                  ? dateFormatter.format(p.timestamp)
                  : '—';
              const img = Array.isArray(p.images) && p.images[0] ? p.images[0] : null;
              return (
                <tr key={p.id || p.name}>
                  <td>
                    {img ? (
                      <img
                        src={img}
                        alt={p.name || 'Product'}
                        style={{ width: 36, height: 36, objectFit: 'cover', borderRadius: 6 }}
                      />
                    ) : (
                      <div
                        style={{
                          width: 36,
                          height: 36,
                          display: 'grid',
                          placeItems: 'center',
                          background: 'var(--surface-color)',
                          border: '1px solid var(--border-color)',
                          borderRadius: 6,
                          fontSize: 14,
                          color: 'var(--muted-text-color)',
                        }}
                      >
                        <FiImage />
                      </div>
                    )}
                  </td>
                  <td style={{ maxWidth: 160 }}>
                    <span title={p.name}>{p.name || '—'}</span>
                  </td>
                  <td>{price}</td>
                  <td>{stock}</td>
                  <td>{ts}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}
    </div>
  );
}

export default RecentProducts;