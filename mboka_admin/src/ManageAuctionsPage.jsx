import React, { useEffect, useState, useMemo, useCallback } from 'react';
import {
  collection,
  onSnapshot,
  query,
  orderBy,
  where,
  writeBatch,
  doc,
  getDocs,
  Timestamp,
  serverTimestamp,
} from 'firebase/firestore';
import { db } from './firebaseConfig';
import { FiPlus, FiMoreVertical, FiPause, FiPlay, FiEdit, FiTrash2, FiRefreshCw, FiCalendar, FiX } from 'react-icons/fi';
import './ManageAuctionsPage.css';
import { useNavigate } from 'react-router-dom';

function formatDate(dt) {
  if (!dt) return '-';
  try {
    return dt.toLocaleString(undefined, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
  } catch {
    return '-';
  }
}

export default function ManageAuctionsPage() {
  const navigate = useNavigate();
  const [auctions, setAuctions] = useState([]); // raw docs
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [menuGroup, setMenuGroup] = useState(null); // group name for inline actions popover
  const [editingGroup, setEditingGroup] = useState(null); // {name, isActive, endTime}
  const [updating, setUpdating] = useState(false);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    const q = query(collection(db, 'auctions'), orderBy('createdAt', 'desc'));
    const unsub = onSnapshot(q, (snap) => {
      setAuctions(snap.docs.map(d => ({ id: d.id, ...d.data() })));
      setLoading(false);
    }, (err) => {
      console.error(err);
      setError(err.message || 'Failed to load auctions');
      setLoading(false);
    });
    return () => unsub();
  }, []);

  const groups = useMemo(() => {
    const map = new Map();
    for (const a of auctions) {
      const name = (a.auctionName || 'Auction').trim() || 'Auction';
      if (!map.has(name)) map.set(name, []);
      map.get(name).push(a);
    }
    return Array.from(map.entries()).sort((a, b) => a[0].localeCompare(b[0]));
  }, [auctions]);

  const refresh = useCallback(() => {
    setLoading(true);
    // Force snapshot to re-run by just toggling loading; data will refresh automatically from real-time
    setTimeout(() => setLoading(false), 300);
  }, []);

  const toggleGroupActive = async (groupName, currentActive) => {
    setUpdating(true);
    try {
      const snap = await getDocs(query(collection(db, 'auctions'), where('auctionName', '==', groupName)));
      const batch = writeBatch(db);
      for (const d of snap.docs) {
        batch.update(d.ref || d.ref, { // compatibility for Firestore compat layer
          isActive: !currentActive,
          status: !currentActive ? 'active' : 'paused',
          updatedAt: serverTimestamp(),
        });
      }
      await batch.commit();
      setMenuGroup(null);
    } catch (e) {
      alert('Failed to update group: ' + (e.message || e));
    } finally {
      setUpdating(false);
    }
  };

  const openEditGroup = async (groupName) => {
    // Pre-fill data: isActive if any active; earliest end time
    const snap = await getDocs(query(collection(db, 'auctions'), where('auctionName', '==', groupName)));
    let activeCount = 0; let earliest = null;
    for (const d of snap.docs) {
      const data = d.data();
      if (data.isActive !== false) activeCount++;
      const ts = data.endTime;
      let endDate = null;
      if (ts instanceof Timestamp) endDate = ts.toDate();
      else if (ts && ts.toDate) endDate = ts.toDate();
      else if (typeof ts === 'string') { const dd = new Date(ts); if (!isNaN(dd)) endDate = dd; }
      if (endDate && (!earliest || endDate < earliest)) earliest = endDate;
    }
    setEditingGroup({ name: groupName, isActive: activeCount > 0, endTime: earliest });
    setMenuGroup(null);
  };

  const applyGroupEdit = async () => {
    if (!editingGroup) return;
    setUpdating(true);
    try {
      const snap = await getDocs(query(collection(db, 'auctions'), where('auctionName', '==', editingGroup.name)));
      const batch = writeBatch(db);
      for (const d of snap.docs) {
        const update = {
          isActive: editingGroup.isActive,
          status: editingGroup.isActive ? 'active' : 'paused',
          updatedAt: serverTimestamp(),
        };
        if (editingGroup.endTime) {
          update.endTime = Timestamp.fromDate(editingGroup.endTime);
        }
        batch.update(d.ref || d.ref, update);
      }
      await batch.commit();
      setEditingGroup(null);
    } catch (e) {
      alert('Failed to save group: ' + (e.message || e));
    } finally {
      setUpdating(false);
    }
  };

  const deleteGroup = async (groupName) => {
    if (!window.confirm(`Delete ALL auction items under "${groupName}"? This cannot be undone.`)) return;
    setDeleting(true);
    try {
      const chunk = 450; let total = 0;
      while (true) {
        const snap = await getDocs(query(collection(db, 'auctions'), where('auctionName', '==', groupName), orderBy('createdAt', 'desc')));
        if (snap.docs.length === 0) break;
        const batch = writeBatch(db);
        let count = 0;
        for (const d of snap.docs) {
          batch.delete(d.ref || d.ref);
          count++; total++;
          if (count >= chunk) break;
        }
        await batch.commit();
        if (count < chunk) break; // last chunk
      }
      alert(`Deleted ${total} item(s) from "${groupName}"`);
      setMenuGroup(null);
    } catch (e) {
      alert('Failed to delete group: ' + (e.message || e));
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="manage-auctions-page">
      <header className="page-header">
        <h1>Manage Auctions</h1>
        <div className="header-actions">
          <button className="btn-ghost" type="button" onClick={refresh}><FiRefreshCw /> Refresh</button>
          <button className="btn-primary" type="button" onClick={() => navigate('/auctions/new')}><FiPlus /> Create Auction</button>
        </div>
      </header>
      {loading && <div className="loading-state">Loading...</div>}
      {error && !loading && <div className="error-state">Error: {error}</div>}
      {!loading && !error && groups.length === 0 && <div className="empty-state">No auctions yet</div>}
      {!loading && !error && groups.length > 0 && (
        <ul className="auction-group-list">
          {groups.map(([name, list]) => {
            let activeCount = 0; let earliest = null; let firstImg = null;
            for (const a of list) {
              if (a.isActive !== false) activeCount++;
              const ts = a.endTime;
              let endDate = null;
              if (ts instanceof Timestamp) endDate = ts.toDate();
              else if (ts && ts.toDate) endDate = ts.toDate();
              else if (typeof ts === 'string') { const dd = new Date(ts); if (!isNaN(dd)) endDate = dd; }
              if (endDate && (!earliest || endDate < earliest)) earliest = endDate;
              if (!firstImg && a.productImage) firstImg = a.productImage;
            }
            const isActiveGroup = activeCount > 0;
            const subtitleParts = [
              `Products: ${list.length}`,
              `Active: ${activeCount}`,
            ];
            if (earliest) subtitleParts.push(`Ends soon: ${formatDate(earliest)}`);
            const subtitle = subtitleParts.join(' • ');
            return (
              <li key={name} className={`auction-group-card ${isActiveGroup ? 'active' : 'inactive'}`}>
                <div className="group-main" onClick={() => navigate(`/auctions/group/${encodeURIComponent(name)}`)} role="button" tabIndex={0} onKeyDown={(e)=>{if(e.key==='Enter')navigate(`/auctions/group/${encodeURIComponent(name)}`)}}>
                  <div className="group-thumb">
                    {firstImg ? (
                      <img src={firstImg} alt="" onError={(e)=>{e.currentTarget.style.visibility='hidden';}} />
                    ) : (
                      <div className="fallback-icon">🔨</div>
                    )}
                  </div>
                  <div className="group-info">
                    <div className="group-title">{name}</div>
                    <div className="group-sub">{subtitle}</div>
                  </div>
                </div>
                <div className="group-actions">
                  <button className="btn-icon" aria-label="More" onClick={()=> setMenuGroup(menuGroup===name?null:name)}><FiMoreVertical /></button>
                  {menuGroup === name && (
                    <div className="popover">
                      <button className="popover-item" onClick={()=> openEditGroup(name)}><FiEdit /> Edit group</button>
                      <button className="popover-item" onClick={()=> toggleGroupActive(name, isActiveGroup)} disabled={updating}>{isActiveGroup ? <FiPause /> : <FiPlay />} {isActiveGroup? 'Pause group':'Resume group'}</button>
                      <button className="popover-item danger" onClick={()=> deleteGroup(name)} disabled={deleting}><FiTrash2 /> Delete group</button>
                    </div>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {editingGroup && (
        <div className="modal-overlay" onClick={()=> setEditingGroup(null)}>
          <div className="modal-box edit-group" onClick={(e)=> e.stopPropagation()}>
            <div className="modal-header">
              <h3>Edit Group</h3>
              <button className="btn-icon" onClick={()=> setEditingGroup(null)}><FiX /></button>
            </div>
            <div className="modal-body">
              <div className="form-group">
                <label>Name</label>
                <input value={editingGroup.name} readOnly />
              </div>
              <div className="form-group form-group-inline">
                <label>Active</label>
                <label className="switch"><input type="checkbox" checked={editingGroup.isActive} onChange={(e)=> setEditingGroup(g=>({...g, isActive: e.target.checked}))} /><span className="slider round"></span></label>
                <span className="muted">{editingGroup.isActive ? 'Visible & bidding' : 'Hidden / paused'}</span>
              </div>
              <div className="form-group">
                <label>End time for all products</label>
                <input
                  type="datetime-local"
                  value={editingGroup.endTime ? new Date(editingGroup.endTime.getTime() - editingGroup.endTime.getTimezoneOffset()*60000).toISOString().slice(0,16) : ''}
                  min={new Date(Date.now()+60*60*1000).toISOString().slice(0,16)}
                  onChange={(e)=> {
                    const val = e.target.value; if(!val) return setEditingGroup(g=>({...g, endTime: null}));
                    const dt = new Date(val);
                    setEditingGroup(g=>({...g, endTime: dt}));
                  }}
                />
                <p className="tip-text">{editingGroup.endTime ? 'Current: '+ formatDate(editingGroup.endTime) : 'Not set'}</p>
              </div>
            </div>
            <div className="dialog-actions">
              <button className="btn-secondary" onClick={()=> setEditingGroup(null)}>Cancel</button>
              <button className="btn-primary" disabled={updating} onClick={applyGroupEdit}>{updating? 'Saving...' : 'Apply to group'}</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
