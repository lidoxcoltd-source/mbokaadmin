import { useState, useEffect, useRef } from 'react';
import { db, storage } from '../firebaseConfig';
import { doc, getDoc, addDoc, updateDoc, collection, serverTimestamp, arrayUnion } from 'firebase/firestore';
import { ref, uploadBytes, getDownloadURL } from 'firebase/storage';
import { FiImage } from 'react-icons/fi';

// Category Form Dialog Component (copied from ManageCategories.jsx)
const CategoryFormDialog = ({ isOpen, onClose, mode, type, data, currentUser, onCategoryCreated }) => {
    const [name, setName] = useState(data?.name || '');
    const [imageFile, setImageFile] = useState(null);
    const [imagePreview, setImagePreview] = useState(data?.image || null);
    const [isLoading, setIsLoading] = useState(false);
    const [errorMsg, setErrorMsg] = useState('');
    const [dragActive, setDragActive] = useState(false);
    const fileInputRef = useRef(null);
  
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
  
    const triggerFileDialog = () => {
      if (!isLoading) fileInputRef.current?.click();
    };
  
    const onKeyDownUpload = (e) => {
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
            const docRef = await addDoc(collection(db, 'categories'), {
              ...payload,
              timestamp: serverTimestamp(),
              added_by: currentUser.uid,
              subcategories: [],
            });
            // Call the callback with the new category
            if (onCategoryCreated) {
              onCategoryCreated({ id: docRef.id, ...payload, subcategories: [] });
            }
          } else {
            await updateDoc(doc(db, 'categories', data.id), payload);
          }
        } else {
          // Handle subcategory creation/editing
          const categoryDocRef = doc(db, 'categories', data.categoryId);
          if (mode === 'add') {
            await updateDoc(categoryDocRef, { subcategories: arrayUnion(payload) });
          } else {
            // For editing subcategory, we need to replace the old one with the new one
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
          // Refresh subcategories after creation/editing
          if (data.categoryId) {
            const updatedCategoryDoc = await getDoc(categoryDocRef);
            const updatedCategory = { id: data.categoryId, ...updatedCategoryDoc.data() };
            if (onCategoryCreated) {
              onCategoryCreated(updatedCategory);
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

  export default CategoryFormDialog;