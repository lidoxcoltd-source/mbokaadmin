import React from 'react';
import { FiBox } from 'react-icons/fi';

export const RecentProducts = ({ products, priceFmt }) => (
  <div className="panel">
    <header className="panel-header">
      <h3><FiBox aria-hidden="true" /> Recent Products</h3>
    </header>
    <div className="panel-body scroll-x">
      <table className="table">
        <thead>
          <tr>
            <th>Name</th><th>Tag</th><th>Category</th><th>Price</th><th>Stock</th>
          </tr>
        </thead>
        <tbody>
          {products.length === 0 ? (
            <tr><td colSpan="5" className="empty">No products found.</td></tr>
          ) : products.map(p => (
            <tr key={p.id}>
              <td className="bold">{p.name || '—'}</td>
              <td>{p.tag || '—'}</td>
              <td>{p.category || '—'}</td>
              <td>{typeof p.price === 'number' ? priceFmt.format(p.price) : '—'}</td>
              <td>{p.stock ?? '—'}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  </div>
);