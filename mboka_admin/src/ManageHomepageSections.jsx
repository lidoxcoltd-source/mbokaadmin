import React, { useState, useEffect, useMemo } from 'react';
import { db } from './firebaseConfig';
import {
  collection,
  query,
  orderBy,
  onSnapshot,
  addDoc,
  updateDoc,
  deleteDoc,
  doc,
  writeBatch,
  serverTimestamp,
  getDoc,
  getDocs,
} from 'firebase/firestore';
import { useAuthContext } from './auth/AuthContext';
import { FiPlus, FiSearch, FiEdit, FiTrash2, FiLayout, FiGrid } from 'react-icons/fi';
import { DragDropContext, Droppable, Draggable } from '@hello-pangea/dnd';
import ConfirmDialog from './components/ConfirmDialog'; // Assuming this component exists
import './ManageHomepageSections.css';


// Main Component
function ManageHomepageSections() {
  const [sections, setSections] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [dialogData, setDialogData] = useState(null); // { mode: 'add'/'edit', data: {} }
  const [isConfirmOpen, setIsConfirmOpen] = useState(false);
  const [deleteId, setDeleteId] = useState(null);

  // Fetch sections in real-time
  useEffect(() => {
    const q = query(collection(db, 'sections'), orderBy('order'));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const fetchedSections = snapshot.docs.map((d) => ({ id: d.id, ...d.data() }));
      setSections(fetchedSections);
      setLoading(false);
    }, (error) => {
      console.error("Error fetching sections:", error);
      setLoading(false);
    });
    return () => unsubscribe();
  }, []);

  // Filter sections based on search term
  const filteredSections = useMemo(() => {
    if (!searchTerm) return sections;
    const term = searchTerm.toLowerCase();
    return sections.filter((sec) => (sec?.title ?? '').toString().toLowerCase().includes(term));
  }, [sections, searchTerm]);

  const handleOpenDialog = (mode, data = null) => {
    setDialogData({ mode, data });
    setIsDialogOpen(true);
  };

  const handleCloseDialog = () => {
    setIsDialogOpen(false);
    setDialogData(null);
  };

  const handleDelete = (id) => {
    setDeleteId(id);
    setIsConfirmOpen(true);
  };

  const confirmDelete = async () => {
    if (deleteId) {
      try {
        await deleteDoc(doc(db, 'sections', deleteId));
        // Normalize order after deletion so indexes are contiguous
        try {
          const q = query(collection(db, 'sections'), orderBy('order'));
          const snap = await getDocs(q);
          const batch = writeBatch(db);
          snap.docs.forEach((d, index) => {
            batch.update(doc(db, 'sections', d.id), { order: index });
          });
          await batch.commit();
        } catch (normErr) {
          console.error('Failed to normalize order after delete:', normErr);
        }
        alert('Section deleted successfully.');
      } catch (error) {
        console.error("Error deleting section: ", error);
        alert('Failed to delete section.');
      }
    }
    setDeleteId(null);
    setIsConfirmOpen(false);
  };

  const onDragEnd = async (result) => {
    const { destination, source } = result;
    if (!destination) return;
    if (destination.droppableId === source.droppableId && destination.index === source.index) {
      return;
    }

    // Disable reordering while search is active to avoid mismatched indices
    if (searchTerm) {
      alert('Clear the search to reorder sections.');
      return;
    }

    const prevSections = sections;
    const reorderedSections = Array.from(sections);
    const [removed] = reorderedSections.splice(source.index, 1);
    reorderedSections.splice(destination.index, 0, removed);

    setSections(reorderedSections); // Optimistic update

    try {
      const batch = writeBatch(db);
      reorderedSections.forEach((section, index) => {
        const docRef = doc(db, 'sections', section.id);
        batch.update(docRef, { order: index });
      });
      await batch.commit();
    } catch (error) {
      console.error("Failed to reorder sections: ", error);
      alert("Failed to save new order. Please refresh.");
      // Revert optimistic update on error
      setSections(prevSections);
    }
  };

  return (
    <div className="manage-sections-page">
      <header className="page-header">
        <h1>Manage Homepage Sections</h1>
        <button className="btn-primary" onClick={() => handleOpenDialog('add')}>
          <FiPlus /> Add New Section
        </button>
      </header>

      <div className="panel">
        <div className="search-bar">
          <FiSearch />
          <input
            type="text"
            placeholder="Search by title..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>
      </div>

      {loading ? (
        <div className="loading-state">Loading...</div>
      ) : (
        <DragDropContext onDragEnd={onDragEnd}>
          <Droppable droppableId="sections">
            {(provided) => (
              <div {...provided.droppableProps} ref={provided.innerRef} className="section-list">
                {filteredSections.map((sec, index) => (
                  <Draggable key={sec.id} draggableId={sec.id} index={index}>
                    {(provided) => (
                      <div
                        ref={provided.innerRef}
                        {...provided.draggableProps}
                        {...provided.dragHandleProps}
                        className="section-card"
                      >
                        <div className="drag-handle"><FiGrid /></div>
                        <div className="section-details">
                          <span className="section-title">{sec?.title ?? 'Untitled'}</span>
                          <span className="section-tag">Tag: {sec?.tag ?? '-'}</span>
                        </div>
                        <div className="section-actions">
                          <Switch
                            checked={!!sec.enabled}
                            onChange={async (e) => {
                              const checked = e.target.checked;
                              try {
                                await updateDoc(doc(db, 'sections', sec.id), { enabled: checked, updatedAt: serverTimestamp() });
                              } catch (err) {
                                console.error('Failed to update enabled state:', err);
                                alert('Failed to update section state.');
                              }
                            }}
                          />
                          <button onClick={() => handleOpenDialog('edit', sec)}><FiEdit /></button>
                          <button onClick={() => handleDelete(sec.id)}><FiTrash2 /></button>
                        </div>
                      </div>
                    )}
                  </Draggable>
                ))}
                {provided.placeholder}
              </div>
            )}
          </Droppable>
        </DragDropContext>
      )}

      {isDialogOpen && (
        <SectionFormDialog
          isOpen={isDialogOpen}
          onClose={handleCloseDialog}
          {...dialogData}
          itemCount={sections.length}
        />
      )}

      <ConfirmDialog
        isOpen={isConfirmOpen}
        onClose={() => setIsConfirmOpen(false)}
        onConfirm={confirmDelete}
        title="Confirm Delete"
        message="Are you sure you want to delete this section?"
      />
    </div>
  );
}

// Switch Component (simple toggle)
const Switch = ({ checked, onChange }) => (
  <label className="switch">
    <input type="checkbox" checked={checked} onChange={onChange} />
    <span className="slider round"></span>
  </label>
);

// Form Dialog Component
const SectionFormDialog = ({ isOpen, onClose, mode, data, itemCount }) => {
  const [title, setTitle] = useState(data?.title || '');
  const [tag, setTag] = useState(data?.tag || '');
  const [enabled, setEnabled] = useState(data?.enabled ?? true);
  const [dropdownTitles, setDropdownTitles] = useState([]);
  const [isLoading, setIsLoading] = useState(false);

  const dialogTitle = `${mode === 'add' ? 'Add' : 'Edit'} Section`;

  useEffect(() => {
    const fetchDropdownTitles = async () => {
      try {
        const docRef = doc(db, 'settings', 'dropdown_titles');
        const docSnap = await getDoc(docRef);
        if (docSnap.exists()) {
          setDropdownTitles(docSnap.data().titles || []);
        }
      } catch (error) {
        console.error("Error fetching dropdown titles:", error);
      }
    };
    fetchDropdownTitles();
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!title || !tag) {
      alert('Title and Tag are required.');
      return;
    }
    setIsLoading(true);

    const sectionData = {
      title,
      tag,
      enabled,
      updatedAt: serverTimestamp(),
    };

    try {
      if (mode === 'add') {
        await addDoc(collection(db, 'sections'), {
          ...sectionData,
          order: itemCount,
          createdAt: serverTimestamp(),
        });
      } else {
        await updateDoc(doc(db, 'sections', data.id), sectionData);
      }
      onClose();
    } catch (error) {
      console.error(`Failed to ${mode} section:`, error);
      alert(`Failed to ${mode} section.`);
    } finally {
      setIsLoading(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="dialog-overlay" onClick={onClose}>
      <div className="dialog-box" onClick={(e) => e.stopPropagation()}>
        <h3>{dialogTitle}</h3>
        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label>Section Title</label>
            <input type="text" value={title} onChange={(e) => setTitle(e.target.value)} required />
          </div>
          <div className="form-group">
            <label>{dropdownTitles.length ? 'Select Tag' : 'Tag'}</label>
            {dropdownTitles.length ? (
              <select value={tag} onChange={(e) => setTag(e.target.value)} required>
                <option value="" disabled>Select a tag</option>
                {dropdownTitles.map((t) => (
                  <option key={t} value={t}>{t}</option>
                ))}
              </select>
            ) : (
              <input
                type="text"
                value={tag}
                onChange={(e) => setTag(e.target.value)}
                placeholder="Enter tag"
                required
              />
            )}
          </div>
          <div className="form-group form-group-inline">
            <label>Enable Section</label>
            <Switch checked={enabled} onChange={(e) => setEnabled(e.target.checked)} />
          </div>
          <div className="dialog-actions">
            <button type="button" className="btn-secondary" onClick={onClose} disabled={isLoading}>Cancel</button>
            <button type="submit" className="btn-primary" disabled={isLoading}>
              {isLoading ? 'Saving...' : 'Save'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default ManageHomepageSections;