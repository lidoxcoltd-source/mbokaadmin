import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams, useLocation } from 'react-router-dom';
import { db } from './firebaseConfig';
import { doc, getDoc, setDoc, updateDoc, serverTimestamp } from 'firebase/firestore';
import './CreateCouponPage.css';

function CreateCouponPage() {
  const navigate = useNavigate();
  const { couponId } = useParams();
  const isEdit = !!couponId;
  const [loading, setLoading] = useState(isEdit);
  const [saving, setSaving] = useState(false);

  // Fields
  const [code, setCode] = useState('');
  const [type, setType] = useState('amount'); // amount | percent | free_shipping
  const [amount, setAmount] = useState(0);
  const [percent, setPercent] = useState(0);
  const [active, setActive] = useState(true);
  const [maxUses, setMaxUses] = useState(0);
  const [expiresAt, setExpiresAt] = useState(''); // yyyy-mm-dd

  useEffect(() => {
    (async () => {
      if (!isEdit) return;
      try {
        const snap = await getDoc(doc(db, 'coupons', couponId));
        if (!snap.exists()) {
          alert('Coupon not found');
          navigate('/coupons');
          return;
        }
        const d = snap.data();
        setCode(couponId);
        setType(d.type || 'amount');
        setAmount(Number(d.amount || 0));
        setPercent(Number(d.percent || 0));
        setActive(!!d.active);
        setMaxUses(Number(d.maxUses || 0));
        if (d.expiresAt && d.expiresAt.toDate) {
          const dt = d.expiresAt.toDate();
          setExpiresAt(dt.toISOString().split('T')[0]);
        }
      } catch (e) {
        console.error(e);
        alert('Failed to load coupon');
      } finally {
        setLoading(false);
      }
    })();
  }, [isEdit, couponId, navigate]);

  const canSubmit = useMemo(() => {
    if (!isEdit && !code.trim()) return false;
    if (type === 'amount') return amount > 0;
    if (type === 'percent') return percent > 0 && percent <= 100;
    return true;
  }, [code, isEdit, type, amount, percent]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!canSubmit) return;
    setSaving(true);
    try {
      const payload = {
        type,
        amount: type === 'amount' ? Number(amount) : null,
        percent: type === 'percent' ? Number(percent) : null,
        active,
        maxUses: Number(maxUses || 0),
        updatedAt: serverTimestamp(),
      };
      if (expiresAt) {
        // store as ISO date string for simplicity; can switch to Timestamp with new Date(expiresAt)
        payload.expiresAt = new Date(expiresAt);
      } else {
        payload.expiresAt = null;
      }
      if (isEdit) {
        await updateDoc(doc(db, 'coupons', couponId), payload);
      } else {
        const id = code.trim();
        await setDoc(doc(db, 'coupons', id), {
          ...payload,
          uses: 0,
          createdAt: serverTimestamp(),
        });
      }
      alert('Saved');
      navigate('/coupons');
    } catch (e) {
      console.error(e);
      alert('Failed to save: ' + e.message);
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <div className="loading-state">Loading...</div>;

  return (
    <div className="create-coupon-page">
      <header className="page-header">
        <h1>{isEdit ? 'Edit Coupon' : 'Create Coupon'}</h1>
      </header>
      <form className="coupon-form" onSubmit={handleSubmit}>
        {!isEdit && (
          <div className="form-group">
            <label>Coupon Code</label>
            <input value={code} onChange={(e) => setCode(e.target.value)} required placeholder="e.g. SUMMER25" />
          </div>
        )}
        <div className="form-group">
          <label>Type</label>
          <select value={type} onChange={(e) => setType(e.target.value)}>
            <option value="amount">Fixed amount</option>
            <option value="percent">Percent</option>
            <option value="free_shipping">Free Shipping</option>
          </select>
        </div>
        {type === 'amount' && (
          <div className="form-group">
            <label>Amount (TZS)</label>
            <input type="number" min="0" value={amount} onChange={(e) => setAmount(e.target.value)} required />
          </div>
        )}
        {type === 'percent' && (
          <div className="form-group">
            <label>Percent (%)</label>
            <input type="number" min="1" max="100" value={percent} onChange={(e) => setPercent(e.target.value)} required />
          </div>
        )}
        <div className="form-row">
          <div className="form-group">
            <label>Max Uses (0 = unlimited)</label>
            <input type="number" min="0" value={maxUses} onChange={(e) => setMaxUses(e.target.value)} />
          </div>
          <div className="form-group">
            <label>Expires On</label>
            <input type="date" value={expiresAt} onChange={(e) => setExpiresAt(e.target.value)} />
          </div>
        </div>
        <div className="form-group form-group-inline">
          <label>Active</label>
          <label className="switch"><input type="checkbox" checked={active} onChange={(e) => setActive(e.target.checked)} /><span className="slider round"></span></label>
        </div>
        <div className="form-actions">
          <button type="button" className="btn-secondary" onClick={() => navigate('/coupons')}>Cancel</button>
          <button type="submit" className="btn-primary" disabled={!canSubmit || saving}>{saving ? 'Saving...' : 'Save'}</button>
        </div>
      </form>
    </div>
  );
}

export default CreateCouponPage;