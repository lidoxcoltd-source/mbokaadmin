import React, { useState, useEffect, useMemo, useRef } from 'react';
import { db, storage } from './firebaseConfig';
import {
  collection,
  query,
  orderBy,
  onSnapshot,
  addDoc,
  updateDoc,
  deleteDoc,
  doc,
  FieldValue,
  serverTimestamp,
  arrayUnion,
  arrayRemove,
  getDoc,
} from 'firebase/firestore';
import { ref, uploadBytes, getDownloadURL } from 'firebase/storage';
import { useAuthContext } from './auth/AuthContext';
import { FiPlus, FiSearch, FiImage, FiEdit, FiTrash2, FiChevronDown } from 'react-icons/fi';
import './ManageCategories.css';

// Main Component
function ManageCategories() {
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [dialogData, setDialogData] = useState(null); // { mode: 'add'/'edit', type: 'category'/'subcategory', data: {} }

  const { user: currentUser } = useAuthContext();

  // Fetch categories in real-time
  useEffect(() => {
    const q = query(collection(db, 'categories'), orderBy('timestamp', 'desc'));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const fetchedCategories = snapshot.docs.map((d) => ({ id: d.id, ...d.data() }));
      setCategories(fetchedCategories);
      setLoading(false);
    }, (error) => {
      console.error("Error fetching categories:", error);
      setLoading(false);
    });
    return () => unsubscribe();
  }, []);

  // Filter categories based on search term
  const filteredCategories = useMemo(() => {
    if (!searchTerm) return categories;
    return categories.filter(cat =>
      cat.name.toLowerCase().includes(searchTerm.toLowerCase())
    );
  }, [categories, searchTerm]);

  const handleOpenDialog = (mode, type, data = null) => {
    setDialogData({ mode, type, data });
    setIsDialogOpen(true);
  };

  const handleCloseDialog = () => {
    setIsDialogOpen(false);
    setDialogData(null);
  };

  return (
    <div className="manage-categories-page">
      <header className="page-header">
        <h1>Manage Categories</h1>
        <button className="btn-primary" onClick={() => handleOpenDialog('add', 'category')}>
          <FiPlus /> Add New Category
        </button>
      </header>

      <div className="panel">
        <div className="search-bar">
          <FiSearch />
          <input
            type="text"
            placeholder="Search categories..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>
      </div>

      {loading ? (
        <div className="loading-state">Loading...</div>
      ) : (
        <div className="category-list">
          {filteredCategories.map((cat) => (
            <CategoryCard
              key={cat.id}
              category={cat}
              onEditCategory={() => handleOpenDialog('edit', 'category', cat)}
              onAddSubcategory={() => handleOpenDialog('add', 'subcategory', { categoryId: cat.id })}
              onEditSubcategory={(sub) => handleOpenDialog('edit', 'subcategory', { categoryId: cat.id, ...sub })}
            />
          ))}
        </div>
      )}

      {isDialogOpen && (
        <CategoryFormDialog
          isOpen={isDialogOpen}
          onClose={handleCloseDialog}
          currentUser={currentUser}
          {...dialogData}
        />
      )}
    </div>
  );
}

// Category Card Component
const CategoryCard = ({ category, onEditCategory, onAddSubcategory, onEditSubcategory }) => {
  const [isExpanded, setIsExpanded] = useState(false);

  const handleDeleteCategory = async () => {
    if (window.confirm(`Are you sure you want to delete "${category.name}"?`)) {
      await deleteDoc(doc(db, 'categories', category.id));
    }
  };

  const handleDeleteSubcategory = async (subcategory) => {
    if (window.confirm(`Are you sure you want to delete subcategory "${subcategory.name}"?`)) {
      await updateDoc(doc(db, 'categories', category.id), {
        subcategories: arrayRemove(subcategory)
      });
    }
  };

  return (
    <div className="category-card">
      <div className="category-card-header" onClick={() => setIsExpanded(!isExpanded)}>
        <img src={category.image} alt={category.name} className="category-image" />
        <span className="category-name">{category.name}</span>
        <div className="category-actions">
          <button onClick={(e) => { e.stopPropagation(); onEditCategory(); }}><FiEdit /></button>
          <button onClick={(e) => { e.stopPropagation(); handleDeleteCategory(); }}><FiTrash2 /></button>
          <FiChevronDown className={`expand-icon ${isExpanded ? 'expanded' : ''}`} />
        </div>
      </div>
      {isExpanded && (
        <div className="subcategory-section">
          <div className="subcategory-header">
            <h4>Subcategories</h4>
            <button className="btn-secondary" onClick={onAddSubcategory}><FiPlus /> Add</button>
          </div>
          <ul className="subcategory-list">
            {(category.subcategories || []).map((sub, index) => (
              <li key={index} className="subcategory-item">
                <img src={sub.image} alt={sub.name} className="subcategory-image" />
                <span>{sub.name}</span>
                <div className="subcategory-actions">
                  <button onClick={() => onEditSubcategory(sub)}><FiEdit /></button>
                  <button onClick={() => handleDeleteSubcategory(sub)}><FiTrash2 /></button>
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
};

// Form Dialog Component
const CategoryFormDialog = ({ isOpen, onClose, mode, type, data, currentUser }) => {
  const [name, setName] = useState(data?.name || '');
  const [imageFile, setImageFile] = useState(null);
  const [imagePreview, setImagePreview] = useState(data?.image || null);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [dragActive, setDragActive] = useState(false);
  const fileInputRef = useRef(null); // add

  useEffect(() => {
    const handleEsc = (e) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [onClose]);

  const title = `${mode === 'add' ? 'Add' : 'Edit'} ${type === 'category' ? 'Category' : 'Subcategory'}`;

  const handleImagePick = (file) => {
    if (!file) return;
    setImageFile(file);
    setImagePreview(URL.createObjectURL(file));
  };

  const onFileInputChange = (e) => handleImagePick(e.target.files[0]);

  const triggerFileDialog = () => { // add
    if (!isLoading) fileInputRef.current?.click();
  };

  const onKeyDownUpload = (e) => { // add
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      triggerFileDialog();
    }
  };

  const onDragEnter = (e) => { e.preventDefault(); e.stopPropagation(); setDragActive(true); };
  const onDragLeave = (e) => { e.preventDefault(); e.stopPropagation(); setDragActive(false); };
  const onDragOver = (e) => { e.preventDefault(); e.stopPropagation(); };
  const onDrop = (e) => {
    e.preventDefault(); e.stopPropagation();
    setDragActive(false);
    if (e.dataTransfer.files?.[0]) handleImagePick(e.dataTransfer.files[0]);
  };

  const removeImage = () => {
    setImageFile(null);
    setImagePreview(null);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    if (!name || (!imageFile && mode === 'add' && !imagePreview)) {
      setErrorMsg('Name and image are required.');
      return;
    }
    setIsLoading(true);
    try {
      let imageUrl = data?.image;
      if (imageFile) {
        const storageRef = ref(storage, `category_images/${Date.now()}_${imageFile.name}`);
        await uploadBytes(storageRef, imageFile);
        imageUrl = await getDownloadURL(storageRef);
      }
      const payload = { name, image: imageUrl };
      if (type === 'category') {
        if (mode === 'add') {
          await addDoc(collection(db, 'categories'), {
            ...payload,
            timestamp: serverTimestamp(),
            added_by: currentUser.uid,
            subcategories: [],
          });
        } else {
          await updateDoc(doc(db, 'categories', data.id), payload);
        }
      } else {
        const categoryDocRef = doc(db, 'categories', data.categoryId);
        if (mode === 'add') {
          await updateDoc(categoryDocRef, { subcategories: arrayUnion(payload) });
        } else {
          const categoryDoc = await getDoc(categoryDocRef);
          const existingSubcategories = categoryDoc.data().subcategories || [];
          const subIndex = existingSubcategories.findIndex(
            s => s.name === data.name && s.image === data.image
          );
            if (subIndex > -1) {
              existingSubcategories[subIndex] = payload;
              await updateDoc(categoryDocRef, { subcategories: existingSubcategories });
            }
        }
      }
      onClose();
    } catch (error) {
      console.error(error);
      setErrorMsg(`Failed to ${mode} ${type}.`);
    } finally {
      setIsLoading(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="dialog-overlay" onClick={onClose} aria-modal="true" role="dialog">
      <div
        className="dialog-box"
        onClick={(e) => e.stopPropagation()}
        aria-label={title}
      >
        <div className="dialog-header">
          <h3>{title}</h3>
          <button
            type="button"
            className="icon-btn close-btn"
            onClick={onClose}
            aria-label="Close dialog"
          >×</button>
        </div>

        <form onSubmit={handleSubmit} className="dialog-form">
          <div className="form-group">
            <label>Name</label>
            <input
              type="text"
              value={name}
              placeholder="Enter name..."
              onChange={(e) => setName(e.target.value)}
              disabled={isLoading}
              required
            />
          </div>

            <div
              className={`form-group drop-zone ${dragActive ? 'drag-active' : ''}`}
              onDragEnter={onDragEnter}
              onDragOver={onDragOver}
              onDragLeave={onDragLeave}
              onDrop={onDrop}
            >
              <label>Image</label>
              <div className="drop-zone-inner">
                {imagePreview ? (
                  <div className="preview-wrapper">
                    <img src={imagePreview} alt="Preview" className="image-preview" />
                    <div className="preview-actions">
                      <button
                        type="button"
                        onClick={triggerFileDialog}
                        className="icon-btn"
                      >
                        Change
                      </button>
                      <button type="button" onClick={removeImage} className="icon-btn danger">
                        Remove
                      </button>
                    </div>
                  </div>
                ) : (
                  <div
                    className="placeholder"
                    role="button"
                    tabIndex={0}
                    onClick={triggerFileDialog}
                    onKeyDown={onKeyDownUpload}
                  >
                    <FiImage />
                    <p>Drag & drop or click to upload</p>
                  </div>
                )}
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={onFileInputChange}
                  disabled={isLoading}
                />
              </div>
            </div>

          {errorMsg && <div className="form-error" role="alert">{errorMsg}</div>}

          <div className="dialog-actions">
            <button
              type="button"
              className="btn-secondary"
              onClick={onClose}
              disabled={isLoading}
            >Cancel</button>
            <button
              type="submit"
              className="btn-primary"
              disabled={isLoading}
            >
              {isLoading ? 'Saving...' : 'Save'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default ManageCategories;
