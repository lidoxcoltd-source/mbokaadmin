import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  collection,
  onSnapshot,
  query,
  where,
  orderBy,
  doc,
  updateDoc,
  writeBatch,
  getDocs,
  serverTimestamp,
  Timestamp,
} from 'firebase/firestore';
import { db } from './firebaseConfig';
import { FiArrowLeft, FiPlus, FiEdit, FiTrash2, FiPause, FiPlay, FiX } from 'react-icons/fi';
import './AuctionGroupDetailPage.css';

function formatDate(dt) {
  if (!dt) return '–';
  try {
    return dt.toLocaleString(undefined, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
  } catch {
    return '–';
  }
}

export default function AuctionGroupDetailPage() {
  const { groupName } = useParams();
  const navigate = useNavigate();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Edit modal state
  const [editing, setEditing] = useState(null); // {id, productName, isActive, endTime, price}
  const [saving, setSaving] = useState(false);

  // Add products modal
  const [showAdd, setShowAdd] = useState(false);
  const [addState, setAddState] = useState({ search: '', products: [], filtered: [], selected: new Map(), endTime: new Date(Date.now()+6*60*60*1000), isActive: true, defaultPrice: '' });
  const [loadingProducts, setLoadingProducts] = useState(false);

  useEffect(() => {
    const q = query(
      collection(db, 'auctions'),
      where('auctionName', '==', decodeURIComponent(groupName)),
      orderBy('createdAt', 'desc')
    );
    const unsub = onSnapshot(q, (snap) => {
      setItems(snap.docs.map(d => ({ id: d.id, ...d.data() })));
      setLoading(false);
    }, (err) => {
      console.error(err);
      setError(err.message || 'Failed to load group');
      setLoading(false);
    });
    return () => unsub();
  }, [groupName]);

  const toggleItem = async (item) => {
    try {
      const ref = doc(db, 'auctions', item.id);
      const newActive = !(item.isActive === false ? false : true);
      await updateDoc(ref, { isActive: newActive, status: newActive ? 'active' : 'paused', updatedAt: serverTimestamp() });
    } catch (e) {
      alert('Failed to toggle: ' + (e.message || e));
    }
  };

  const openEditItem = (item) => {
    // price: prefer currentBid -> startingPrice
    const price = (typeof item.currentBid === 'number' ? item.currentBid : (typeof item.startingPrice === 'number' ? item.startingPrice : Number.parseFloat(item.currentBid || item.startingPrice))) || '';
    // endTime: Timestamp or string
    let endDate = null;
    const ts = item.endTime;
    if (ts instanceof Timestamp) endDate = ts.toDate();
    else if (ts && ts.toDate) endDate = ts.toDate();
    else if (typeof ts === 'string') { const d = new Date(ts); if (!isNaN(d)) endDate = d; }
    setEditing({ id: item.id, productName: item.productName || 'Auction item', isActive: item.isActive !== false, endTime: endDate, price: price === '' ? '' : Number(price) });
  };

  const saveEditItem = async () => {
    if (!editing) return;
    setSaving(true);
    try {
      const ref = doc(db, 'auctions', editing.id);
      const update = {
        isActive: !!editing.isActive,
        status: editing.isActive ? 'active' : 'paused',
        updatedAt: serverTimestamp(),
      };
      if (editing.endTime) update.endTime = Timestamp.fromDate(editing.endTime);
      if (editing.price !== '' && !Number.isNaN(Number(editing.price))) {
        const pr = Number(editing.price);
        update.startingPrice = pr;
        update.currentBid = pr;
      }
      await updateDoc(ref, update);
      setEditing(null);
    } catch (e) {
      alert('Failed to save: ' + (e.message || e));
    } finally {
      setSaving(false);
    }
  };

  const deleteItem = async (item) => {
    if (!window.confirm('Delete this auction item? This cannot be undone.')) return;
    try {
      const ref = doc(db, 'auctions', item.id);
      const batch = writeBatch(db);
      batch.delete(ref);
      await batch.commit();
    } catch (e) {
      alert('Failed to delete: ' + (e.message || e));
    }
  };

  const loadAddProducts = useCallback(async () => {
    setLoadingProducts(true);
    try {
      // existing product ids in the group
      const existing = await getDocs(query(collection(db, 'auctions'), where('auctionName', '==', decodeURIComponent(groupName))));
      const existingIds = new Set(existing.docs.map(d => (d.data().productId || '').toString()).filter(Boolean));

      // all products
      const prods = await getDocs(collection(db, 'products'));
      const list = prods.docs.map(d => {
        const data = d.data();
        const images = Array.isArray(data.images) ? data.images : [];
        const image = (data.image || images[0] || '').toString();
        return { id: d.id, name: (data.name || '').toString(), image, price: data.price };
      }).filter(p => !existingIds.has(p.id));

      setAddState(s => ({ ...s, products: list, filtered: list, selected: new Map() }));
      setShowAdd(true);
    } catch (e) {
      alert('Failed to load products: ' + (e.message || e));
    } finally {
      setLoadingProducts(false);
    }
  }, [groupName]);

  const filterAddProducts = (q) => {
    setAddState(s => {
      const queryStr = q.trim().toLowerCase();
      const filtered = !queryStr ? s.products : s.products.filter(p => p.name.toLowerCase().includes(queryStr) || p.id.toLowerCase().includes(queryStr));
      return { ...s, search: q, filtered };
    });
  };

  const toggleSelectProduct = (p) => {
    setAddState(s => {
      const selected = new Map(s.selected);
      if (selected.has(p.id)) selected.delete(p.id); else selected.set(p.id, p);
      return { ...s, selected };
    });
  };

  const commitAddProducts = async () => {
    if (addState.selected.size === 0) return;
    try {
      const batch = writeBatch(db);
      const defaultPrice = addState.defaultPrice ? Number(addState.defaultPrice.toString().replace(/,/g, '')) : NaN;
      for (const p of addState.selected.values()) {
        const fallback = typeof p.price === 'number' ? p.price : Number(p.price) || 0;
        const start = Number.isNaN(defaultPrice) ? fallback : defaultPrice;
        const newRef = doc(collection(db, 'auctions'));
        batch.set(newRef, {
          auctionName: decodeURIComponent(groupName),
          productId: p.id,
          productName: p.name,
          productImage: p.image || '',
          startingPrice: start,
          currentBid: start,
          bidCount: 0,
          endTime: Timestamp.fromDate(addState.endTime),
          isActive: addState.isActive,
          status: addState.isActive ? 'active' : 'paused',
          createdAt: serverTimestamp(),
        });
      }
      await batch.commit();
      setShowAdd(false);
    } catch (e) {
      alert('Failed to add products: ' + (e.message || e));
    }
  };

  return (
    <div className="auction-group-detail-page">
      <header className="page-header">
        <div className="left">
          <button className="btn-icon" onClick={() => navigate(-1)} aria-label="Back"><FiArrowLeft /></button>
          <h1 title={decodeURIComponent(groupName)}>{decodeURIComponent(groupName)}</h1>
        </div>
        <div className="right">
          <button className="btn-primary" onClick={loadAddProducts} disabled={loadingProducts}><FiPlus /> Add products</button>
        </div>
      </header>

      {loading && <div className="loading-state">Loading...</div>}
      {error && !loading && <div className="error-state">Error: {error}</div>}
      {!loading && !error && items.length === 0 && <div className="empty-state">No items in this auction</div>}

      {!loading && !error && items.length > 0 && (
        <ul className="auction-items">
          {items.map(item => {
            let endDate = null; const ts = item.endTime;
            if (ts instanceof Timestamp) endDate = ts.toDate();
            else if (ts && ts.toDate) endDate = ts.toDate();
            else if (typeof ts === 'string') { const d = new Date(ts); if (!isNaN(d)) endDate = d; }
            const price = item.currentBid ?? item.startingPrice ?? 0;
            const isActive = item.isActive !== false;
            return (
              <li key={item.id} className={`auction-item ${isActive? 'active':'inactive'}`}>
                <div className="main">
                  <div className="thumb">{item.productImage ? <img src={item.productImage} alt="" onError={(e)=>{e.currentTarget.style.visibility='hidden';}}/> : <div className="placeholder">📦</div>}</div>
                  <div className="info">
                    <div className="title">{item.productName || 'Auction item'}</div>
                    <div className="sub">Bid: {price} • Ends: {endDate? formatDate(endDate) : '–'}</div>
                  </div>
                </div>
                <div className="actions">
                  <button className="btn-ghost" onClick={() => openEditItem(item)}><FiEdit /> Edit</button>
                  <button className="btn-ghost" onClick={() => toggleItem(item)}>{isActive ? <FiPause /> : <FiPlay />} {isActive ? 'Pause' : 'Resume'}</button>
                  <button className="btn-ghost danger" onClick={() => deleteItem(item)}><FiTrash2 /> Delete</button>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {editing && (
        <div className="modal-overlay" onClick={() => setEditing(null)}>
          <div className="modal-box" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>Edit {editing.productName}</h3>
              <button className="btn-icon" onClick={() => setEditing(null)}><FiX /></button>
            </div>
            <div className="modal-body">
              <div className="form-group form-group-inline">
                <label>Active</label>
                <label className="switch"><input type="checkbox" checked={!!editing.isActive} onChange={(e)=> setEditing(s=>({...s, isActive: e.target.checked}))} /><span className="slider round"></span></label>
                <span className="muted">{editing.isActive ? 'Visible & bidding' : 'Hidden / paused'}</span>
              </div>
              <div className="form-group">
                <label>Price</label>
                <input type="number" inputMode="decimal" placeholder="Set current/starting price" value={editing.price === '' ? '' : editing.price} onChange={(e)=> {
                  const v = e.target.value; const n = v === '' ? '' : Number(v);
                  setEditing(s=> ({...s, price: n}));
                }} />
                <p className="tip-text">Sets both currentBid and startingPrice</p>
              </div>
              <div className="form-group">
                <label>End time</label>
                <input type="datetime-local"
                  value={editing.endTime ? new Date(editing.endTime.getTime() - editing.endTime.getTimezoneOffset()*60000).toISOString().slice(0,16) : ''}
                  min={new Date(Date.now()+60*60*1000).toISOString().slice(0,16)}
                  onChange={(e)=> {
                    const val = e.target.value; if(!val) return setEditing(s=>({...s, endTime: null}));
                    const dt = new Date(val); setEditing(s=> ({...s, endTime: dt}));
                  }}
                />
              </div>
            </div>
            <div className="dialog-actions">
              <button className="btn-secondary" onClick={()=> setEditing(null)}>Cancel</button>
              <button className="btn-primary" disabled={saving} onClick={saveEditItem}>{saving? 'Saving...' : 'Save'}</button>
            </div>
          </div>
        </div>
      )}

      {showAdd && (
        <div className="modal-overlay" onClick={() => setShowAdd(false)}>
          <div className="modal-box add-products" onClick={(e)=> e.stopPropagation()}>
            <div className="modal-header">
              <h3>Add products to "{decodeURIComponent(groupName)}"</h3>
              <button className="btn-icon" onClick={()=> setShowAdd(false)}><FiX /></button>
            </div>
            <div className="modal-body">
              <div className="form-group">
                <input placeholder="Search products" value={addState.search} onChange={(e)=> filterAddProducts(e.target.value)} />
              </div>
              <div className="product-list">
                {addState.filtered.length === 0 ? (
                  <div className="empty-state small">No products found</div>
                ) : (
                  <ul>
                    {addState.filtered.map(p => {
                      const selected = addState.selected.has(p.id);
                      return (
                        <li key={p.id} className={`product-row ${selected? 'selected':''}`} onClick={()=> toggleSelectProduct(p)}>
                          <div className="pr-left">
                            <div className="pr-thumb">{p.image ? <img src={p.image} alt="" onError={(e)=>{e.currentTarget.style.visibility='hidden';}}/> : <div className="placeholder">📦</div>}</div>
                            <div className="pr-info">
                              <div className="pr-title" title={p.name}>{p.name}</div>
                              <div className="pr-sub">ID: {p.id}</div>
                            </div>
                          </div>
                          <input type="checkbox" checked={selected} readOnly />
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>
              <div className="row">
                <div className="col">
                  <label>Default starting price (optional)</label>
                  <input type="number" inputMode="decimal" placeholder="e.g. 10000" value={addState.defaultPrice} onChange={(e)=> setAddState(s=> ({...s, defaultPrice: e.target.value}))} />
                </div>
                <div className="col">
                  <label>End time</label>
                  <input type="datetime-local" value={new Date(addState.endTime.getTime() - addState.endTime.getTimezoneOffset()*60000).toISOString().slice(0,16)} min={new Date(Date.now()+60*60*1000).toISOString().slice(0,16)} onChange={(e)=> {
                    const dt = new Date(e.target.value); setAddState(s=> ({...s, endTime: dt}));
                  }} />
                </div>
              </div>
              <div className="form-group form-group-inline">
                <label>Active</label>
                <label className="switch"><input type="checkbox" checked={addState.isActive} onChange={(e)=> setAddState(s=> ({...s, isActive: e.target.checked}))} /><span className="slider round"></span></label>
                <span className="muted">{addState.isActive ? 'Visible, live' : 'Paused'}</span>
              </div>
            </div>
            <div className="dialog-actions">
              <button className="btn-secondary" onClick={()=> setShowAdd(false)}>Cancel</button>
              <button className="btn-primary" disabled={addState.selected.size===0} onClick={commitAddProducts}>Add {addState.selected.size ? `(${addState.selected.size})` : ''}</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
