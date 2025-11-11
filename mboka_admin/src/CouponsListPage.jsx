import React, { useEffect, useState, useCallback } from 'react';
import { collection, query, orderBy, onSnapshot, updateDoc, deleteDoc, doc } from 'firebase/firestore';
import { db } from './firebaseConfig';
import { FiPlus, FiEdit, FiTrash2, FiEye } from 'react-icons/fi';
import './CouponsListPage.css';
import { serverTimestamp } from 'firebase/firestore';
import { useNavigate } from 'react-router-dom';

// Timestamp formatter similar to Flutter version
function fmtTimestamp(ts) {
  if (!ts) return '-';
  try {
    if (ts.toDate) {
      return ts.toDate().toISOString().split('T')[0];
    }
    const d = new Date(ts);
    if (!isNaN(d)) return d.toISOString().split('T')[0];
    return ts.toString();
  } catch (e) {
    return '-';
  }
}

// Simple modal for details
function Modal({ open, onClose, title, children }) {
  if (!open) return null;
  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-box" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h3>{title}</h3>
          <button className="btn-icon" onClick={onClose} aria-label="Close">×</button>
        </div>
        <div className="modal-body">{children}</div>
        <div className="modal-actions">
          <button className="btn-secondary" onClick={onClose}>Close</button>
        </div>
      </div>
    </div>
  );
}

function CouponsListPage() {
  const [coupons, setCoupons] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [detail, setDetail] = useState(null); // coupon doc for modal
  const navigate = useNavigate();

  useEffect(() => {
    const q = query(collection(db, 'coupons'), orderBy('createdAt', 'desc'));
    const unsub = onSnapshot(q, (snap) => {
      setCoupons(snap.docs.map(d => ({ id: d.id, ...d.data() })));
      setLoading(false);
    }, (err) => {
      console.error('Error loading coupons:', err);
      setError(err.message || 'Failed to load');
      setLoading(false);
    });
    return () => unsub();
  }, []);

  const toggleActive = useCallback(async (id, current) => {
    try {
      await updateDoc(doc(db, 'coupons', id), { active: !current, updatedAt: serverTimestamp() });
    } catch (e) {
      alert('Failed to toggle: ' + e.message);
    }
  }, []);

  const deleteCoupon = useCallback(async (id) => {
    if (!window.confirm('Delete this coupon?')) return;
    try {
      await deleteDoc(doc(db, 'coupons', id));
      alert('Coupon deleted');
    } catch (e) {
      alert('Failed to delete: ' + e.message);
    }
  }, []);

  const openDetail = useCallback((coupon) => {
    setDetail(coupon);
  }, []);

  if (loading) {
    return <div className="loading-state">Loading coupons...</div>;
  }
  if (error) {
    return <div className="error-state">Error: {error}</div>;
  }

  return (
    <div className="coupons-page">
      <header className="page-header">
        <h1>Coupons</h1>
        <div className="header-actions">
          <button className="btn-primary" onClick={() => navigate('/coupons/new')}>
            <FiPlus /> New Coupon
          </button>
        </div>
      </header>
      {coupons.length === 0 ? (
        <div className="empty-state">No coupons found.</div>
      ) : (
        <ul className="coupon-list">
          {coupons.map((c) => {
            const type = c.type || 'unknown';
            const active = !!c.active;
            const uses = c.uses ?? 0;
            const maxUses = c.maxUses ?? 0;
            const amount = c.amount;
            const percent = c.percent;
            const createdAt = fmtTimestamp(c.createdAt);
            const updatedAt = fmtTimestamp(c.updatedAt);
            const expiresAt = fmtTimestamp(c.expiresAt);
            const discountLabel =
              type === 'amount' ? `${amount ?? 0} TZS` : type === 'percent' ? `${percent ?? 0}%` : 'Free Shipping';
            return (
              <li key={c.id} className={`coupon-card ${active ? 'active' : 'inactive'}`}>                
                <div className="coupon-main" onClick={() => openDetail(c)} role="button" tabIndex={0}
                  onKeyDown={(e) => { if (e.key === 'Enter') openDetail(c); }}>
                  <div className="coupon-id">{c.id}</div>
                  <div className="coupon-meta">
                    <div><strong>Type:</strong> {type} • <strong>Discount:</strong> {discountLabel}</div>
                    <div><strong>Uses:</strong> {uses} • <strong>Max:</strong> {maxUses === 0 ? '∞' : maxUses}</div>
                    <div><strong>Expires:</strong> {expiresAt}</div>
                    <div><strong>Created:</strong> {createdAt} • <strong>Updated:</strong> {updatedAt}</div>
                  </div>
                </div>
                <div className="coupon-actions">
                  <label className="switch small">
                    <input
                      type="checkbox"
                      checked={active}
                      onChange={() => toggleActive(c.id, active)}
                    />
                    <span className="slider round"></span>
                  </label>
                  <button className="btn-icon" aria-label="View" onClick={() => openDetail(c)}><FiEye /></button>
                  <button className="btn-icon" aria-label="Edit" onClick={() => navigate(`/coupons/edit/${c.id}`)}><FiEdit /></button>
                  <button className="btn-icon danger" aria-label="Delete" onClick={() => deleteCoupon(c.id)}><FiTrash2 /></button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
      <Modal
        open={!!detail}
        onClose={() => setDetail(null)}
        title={detail ? `Coupon: ${detail.id}` : ''}
      >
        <pre className="raw-data">{detail ? JSON.stringify(detail, null, 2) : ''}</pre>
      </Modal>
    </div>
  );
}

export default CouponsListPage;