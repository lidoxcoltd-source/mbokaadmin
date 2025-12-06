import React, { useEffect, useMemo, useState, useCallback } from 'react';
import { formatNumber } from './utils/formatters';
import {
  collection,
  getDocs,
  query,
  where,
  writeBatch,
  doc,
  serverTimestamp,
  Timestamp,
} from 'firebase/firestore';
import { db } from './firebaseConfig';
import { FiPlus, FiRefreshCw, FiX, FiSearch } from 'react-icons/fi';
import './CreateAuctionPage.css';
import { useNavigate } from 'react-router-dom';

function ProductChip({ product, onRemove }) {
  return (
    <span className="chip">
      {product.image ? (
        <img src={product.image} alt="" className="chip-avatar" onError={(e) => { e.currentTarget.style.display='none'; }} />
      ) : (
        <span className="chip-avatar placeholder">🛍️</span>
      )}
      <span className="chip-label">{product.name}</span>
      <button className="chip-remove" onClick={() => onRemove(product)} aria-label="Remove">
        <FiX />
      </button>
    </span>
  );
}

function Modal({ open, onClose, children, title }) {
  if (!open) return null;
  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-box" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h3>{title}</h3>
          <button className="btn-icon" onClick={onClose} aria-label="Close"><FiX /></button>
        </div>
        <div className="modal-body">{children}</div>
      </div>
    </div>
  );
}

export default function CreateAuctionPage() {
  const navigate = useNavigate();

  // Form state
  const [auctionName, setAuctionName] = useState('');
  const [startingPrice, setStartingPrice] = useState(''); // optional
  const [endTime, setEndTime] = useState(''); // datetime-local string
  const [isActive, setIsActive] = useState(true);

  // Products
  const [availableProducts, setAvailableProducts] = useState([]);
  const [selectedProducts, setSelectedProducts] = useState([]); // {id,name,image,price,auctionPrice?}
  const [loading, setLoading] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [search, setSearch] = useState('');

  const loadProducts = useCallback(async () => {
    setLoading(true);
    try {
      const q = query(collection(db, 'products'), where('isActive', '==', true));
      const snap = await getDocs(q);
      const list = snap.docs.map((d) => {
        const data = d.data();
        const images = Array.isArray(data.images) ? data.images : [];
        return {
          id: d.id,
          name: String(data.name ?? 'Unnamed Product'),
          image: images.length > 0 ? String(images[0]) : (data.image ? String(data.image) : null),
          price: String(data.price ?? '0'),
        };
      });
      setAvailableProducts(list);
    } catch (e) {
      console.error('Failed to load products', e);
      alert('Failed to load products');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { loadProducts(); }, [loadProducts]);

  const filteredProducts = useMemo(() => {
    const q = search.toLowerCase().trim();
    if (!q) return availableProducts;
    return availableProducts.filter((p) => p.name.toLowerCase().includes(q));
  }, [search, availableProducts]);

  const isSelected = useCallback((id) => selectedProducts.some((p) => p.id === id), [selectedProducts]);

  const togglePick = (p) => {
    setSelectedProducts((prev) => {
      const exists = prev.find((x) => x.id === p.id);
      if (exists) return prev.filter((x) => x.id !== p.id);
      // Preserve auctionPrice if product already present before
      const saved = prev.find((x) => x.id === p.id)?.auctionPrice;
      return [...prev, { ...p, ...(saved != null ? { auctionPrice: saved } : {}) }];
    });
  };

  const removeSelected = (p) => setSelectedProducts((prev) => prev.filter((x) => x.id !== p.id));

  const handleCreate = async (e) => {
    e.preventDefault();
    // Validation similar to Flutter controller
    if (!auctionName.trim()) {
      alert('Enter an auction name');
      return;
    }
    if (selectedProducts.length === 0) {
      alert('Please select at least one product');
      return;
    }
    if (!endTime) {
      alert('Please select an end time');
      return;
    }
    const endDate = new Date(endTime);
    if (!(endDate instanceof Date) || isNaN(endDate.getTime()) || endDate <= new Date()) {
      alert('End time must be in the future');
      return;
    }
    const defaultPriceText = startingPrice.trim() || null;
    const defaultPrice = defaultPriceText ? parseFloat(defaultPriceText.replace(/,/g, '')) : null;
    const missingCustom = selectedProducts.some((p) => p.auctionPrice == null || p.auctionPrice === '');
    if (defaultPrice == null && missingCustom) {
      alert('Set auction price for each product or provide a default starting price');
      return;
    }

    setLoading(true);
    try {
      const batch = writeBatch(db);
      for (const p of selectedProducts) {
        const price = p.auctionPrice != null && p.auctionPrice !== ''
          ? Number(p.auctionPrice)
          : Number(defaultPrice);
        const ref = doc(collection(db, 'auctions'));
        batch.set(ref, {
          auctionName: auctionName.trim(),
          productId: p.id,
          productName: p.name,
          productImage: p.image || '',
          startingPrice: price,
          currentBid: price,
          endTime: Timestamp.fromDate(endDate),
          isActive,
          status: isActive ? 'active' : 'draft',
          createdAt: serverTimestamp(),
          bidCount: 0,
          auctionOnlyProduct: true,
        });
      }
      await batch.commit();
      alert(`Created ${selectedProducts.length} auction(s)`);
      // Reset
      setAuctionName('');
      setStartingPrice('');
      setEndTime('');
      setIsActive(true);
      setSelectedProducts([]);
      // Navigate somewhere if desired
      // navigate('/dashboard');
    } catch (e) {
      console.error('Failed to create auctions', e);
      alert('Failed to create auctions: ' + (e?.message || e));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="create-auction-page">
      <header className="page-header">
        <h1>Create New Auction</h1>
        <div className="header-actions">
          <button type="button" className="btn-ghost" onClick={loadProducts}><FiRefreshCw /> Refresh Products</button>
          <button type="button" className="btn-primary" onClick={() => navigate('/products/new')}><FiPlus /> Add New Product</button>
        </div>
      </header>

      <form className="auction-form" onSubmit={handleCreate}>
        <div className="form-group">
          <label>Auction Name</label>
          <input
            value={auctionName}
            onChange={(e) => setAuctionName(e.target.value)}
            placeholder="Auction title"
            required
          />
        </div>

        <div className="form-group">
          <label>Select Product(s)</label>
          <div className={`picker-surface ${selectedProducts.length ? 'has-selection' : ''}`} onClick={() => setPickerOpen(true)}>
            {selectedProducts.length === 0 ? (
              <div className="picker-empty">Tap to select products</div>
            ) : (
              <div className="chips-wrap">
                {selectedProducts.map((p) => (
                  <ProductChip key={p.id} product={p} onRemove={removeSelected} />
                ))}
              </div>
            )}
          </div>
        </div>

        {selectedProducts.length > 0 && (
          <div className="panel">
            <h3 className="panel-title">Auction Prices (per product)</h3>
            <div className="prices-list">
              {selectedProducts.map((p, idx) => {
                const fallback = p.price ?? '0';
                return (
                  <div key={p.id} className="price-row">
                    <div className="price-name">{p.name}</div>
                    <input
                      className="price-input"
                      type="number"
                      min="0"
                      step="0.01"
                      placeholder={fallback}
                      value={p.auctionPrice ?? ''}
                      onChange={(e) => {
                        const val = e.target.value;
                        setSelectedProducts((prev) => {
                          const clone = [...prev];
                          clone[idx] = { ...clone[idx], auctionPrice: val };
                          return clone;
                        });
                      }}
                    />
                  </div>
                );
              })}
            </div>
            <p className="tip-text">Tip: leave blank to use the “Default Starting Price” below.</p>
          </div>
        )}

        <div className="form-group">
          <label>Default Starting Price (optional)</label>
          <input
            type="number"
            min="0"
            step="0.01"
            value={startingPrice}
            onChange={(e) => setStartingPrice(e.target.value)}
            placeholder="e.g. 10000"
          />
        </div>

        <div className="form-group">
          <label>Auction End Time</label>
          <input
            type="datetime-local"
            value={endTime}
            onChange={(e) => setEndTime(e.target.value)}
            min={new Date(Date.now() + 60 * 60 * 1000).toISOString().slice(0,16)}
            required
          />
        </div>

        <div className="form-group form-group-inline">
          <label>Auction Status</label>
          <label className="switch">
            <input type="checkbox" checked={isActive} onChange={(e) => setIsActive(e.target.checked)} />
            <span className="slider round"></span>
          </label>
          <span className="muted">{isActive ? 'Will go live now' : 'Saved as draft'}</span>
        </div>

        <div className="form-actions">
          <button type="button" className="btn-secondary" onClick={() => navigate('/dashboard')}>Cancel</button>
          <button type="submit" className="btn-primary" disabled={loading}>{loading ? 'Creating...' : 'Create Auction'}</button>
        </div>
      </form>

      <Modal open={pickerOpen} onClose={() => setPickerOpen(false)} title="Select Product(s)">
        <div className="picker">
          <div className="search-bar">
            <FiSearch />
            <input
              placeholder="Search products..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              autoFocus
            />
          </div>
          <div className="picker-list">
            {loading && <div className="loading-state">Loading...</div>}
            {!loading && filteredProducts.length === 0 && (
              <div className="empty-state">{search ? 'No match found' : 'No products available'}</div>
            )}
            {!loading && filteredProducts.map((p) => {
              const checked = isSelected(p.id);
              const displayPrice = (() => {
                const n = Number(p.price);
                return isNaN(n) ? p.price : formatNumber(n);
              })();
              return (
                <label key={p.id} className={`picker-item ${checked ? 'active' : ''}`}>
                  {p.image ? (
                    <img src={p.image} alt="" className="picker-thumb" onError={(e)=>{e.currentTarget.style.visibility='hidden';}} />
                  ) : (
                    <div className="picker-thumb placeholder">🛒</div>
                  )}
                  <div className="picker-info">
                    <div className="picker-title">{p.name}</div>
                    <div className="picker-sub">TZS {displayPrice}</div>
                  </div>
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => togglePick(p)}
                    onClick={(e) => e.stopPropagation()}
                  />
                </label>
              );
            })}
          </div>
          <div className="dialog-actions">
            <button className="btn-secondary" onClick={() => setPickerOpen(false)}>Cancel</button>
            <button className="btn-primary" onClick={() => setPickerOpen(false)}>Done ({selectedProducts.length})</button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
