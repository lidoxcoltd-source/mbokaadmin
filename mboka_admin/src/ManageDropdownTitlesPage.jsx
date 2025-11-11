import React, { useEffect, useMemo, useState } from 'react';
import { doc, getDoc, setDoc, serverTimestamp } from 'firebase/firestore';
import { db } from './firebaseConfig';
import { FiEdit, FiTrash2, FiPlus } from 'react-icons/fi';
import './ManageDropdownTitlesPage.css';

export default function ManageDropdownTitlesPage() {
  const [titles, setTitles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [input, setInput] = useState('');
  const [editingIdx, setEditingIdx] = useState(null);
  const [editingVal, setEditingVal] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);

  const docRef = useMemo(() => doc(db, 'settings', 'dropdown_titles'), []);

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      try {
        const snap = await getDoc(docRef);
        if (snap.exists()) {
          const arr = Array.isArray(snap.data().titles) ? snap.data().titles : [];
          setTitles(arr.map(t => (typeof t === 'string' ? t : String(t))));
        } else {
          setTitles([]);
        }
      } catch (e) {
        console.error(e);
        setError(e.message || 'Failed to load titles');
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [docRef]);

  const persist = async (next) => {
    setSaving(true);
    try {
      await setDoc(docRef, { titles: next, updatedAt: serverTimestamp() }, { merge: true });
      setTitles(next);
    } catch (e) {
      alert('Failed to save: ' + (e.message || e));
    } finally {
      setSaving(false);
    }
  };

  const addTitle = async () => {
    const v = input.trim();
    if (!v) return alert('Please enter a title.');
    if (titles.some(t => t.toLowerCase() === v.toLowerCase())) return alert('This title already exists.');
    await persist([...titles, v]);
    setInput('');
  };

  const startEdit = (idx) => {
    setEditingIdx(idx);
    setEditingVal(titles[idx]);
  };

  const applyEdit = async () => {
    if (editingIdx === null) return;
    const v = editingVal.trim();
    if (!v) return alert('Please enter a title.');
    const existsElsewhere = titles.some((t, i) => i !== editingIdx && t.toLowerCase() === v.toLowerCase());
    if (existsElsewhere) return alert('This title already exists.');
    const next = titles.slice();
    next[editingIdx] = v;
    await persist(next);
    setEditingIdx(null);
    setEditingVal('');
  };

  const deleteTitle = async (idx) => {
    if (!window.confirm('Delete this title?')) return;
    const next = titles.filter((_, i) => i !== idx);
    await persist(next);
  };

  return (
    <div className="dropdown-titles-page">
      <header className="page-header">
        <h1>Manage Dropdown Titles</h1>
      </header>
      {loading && <div className="loading-state">Loading...</div>}
      {error && !loading && <div className="error-state">Error: {error}</div>}
      {!loading && !error && (
        <div className="content">
          <div className="add-row">
            <input
              value={input}
              onChange={(e)=> setInput(e.target.value)}
              placeholder="Add New Title"
              onKeyDown={(e)=> { if (e.key === 'Enter') addTitle(); }}
            />
            <button className="btn-primary" onClick={addTitle} disabled={saving}><FiPlus /> Add</button>
          </div>
          {titles.length === 0 ? (
            <div className="empty-state">No titles yet</div>
          ) : (
            <ul className="title-list">
              {titles.map((t, idx) => (
                <li key={idx} className="title-row">
                  {editingIdx === idx ? (
                    <div className="edit-inline">
                      <input value={editingVal} onChange={(e)=> setEditingVal(e.target.value)} />
                      <div className="edit-actions">
                        <button className="btn-primary" disabled={saving} onClick={applyEdit}>Save</button>
                        <button className="btn-secondary" onClick={()=> { setEditingIdx(null); setEditingVal(''); }}>Cancel</button>
                      </div>
                    </div>
                  ) : (
                    <>
                      <span className="title-text">{t}</span>
                      <div className="row-actions">
                        <button className="btn-ghost" title="Edit" onClick={()=> startEdit(idx)}><FiEdit /></button>
                        <button className="btn-ghost danger" title="Delete" onClick={()=> deleteTitle(idx)}><FiTrash2 /></button>
                      </div>
                    </>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
