import React, { useState, useEffect } from 'react';
import { db, storage } from './firebaseConfig';
import { doc, updateDoc, addDoc, collection, getDocs, serverTimestamp, deleteDoc } from 'firebase/firestore';
import { ref, uploadBytesResumable, getDownloadURL } from 'firebase/storage';
import imageCompression from 'browser-image-compression';
import {
  FiCheckCircle,
  FiAlertCircle,
  FiImage,
  FiClock,
  FiToggleLeft,
  FiToggleRight,
  FiCalendar,
  FiTrendingUp,
  FiLink,
  FiType,
  FiFileText,
  FiTrash2,
  FiLoader
} from 'react-icons/fi';
import { useAuthContext } from './auth/AuthContext';
import './AnnouncementsPage.css';

const ANNOUNCEMENTS_COLL = 'announcements';

function AnnouncementsPage() {
  const { user } = useAuthContext();
  const [announcement, setAnnouncement] = useState({
    id: '',
    imageUrl: '',
    isActive: false,
    timeoutSeconds: 5,
    startDate: '',
    endDate: '',
    priority: 0,
    link: '',
    title: '',
    description: ''
  });
  const [announcements, setAnnouncements] = useState([]);
  const [selectedId, setSelectedId] = useState(null);
  const [selectedIds, setSelectedIds] = useState([]); // For bulk selection
  const [selectAll, setSelectAll] = useState(false); // For select all checkbox
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saveStatus, setSaveStatus] = useState(null); // 'success', 'error', or null
  const [deleting, setDeleting] = useState(false);
  const [deletingId, setDeletingId] = useState(null);
  const [deleteStatus, setDeleteStatus] = useState(null); // 'success', 'error', or null
  const [togglingId, setTogglingId] = useState(null); // For toggle loading state

  useEffect(() => {
    fetchAnnouncements();
  }, []);

  const fetchAnnouncements = async () => {
    try {
      const querySnapshot = await getDocs(collection(db, ANNOUNCEMENTS_COLL));
      const announcementsData = querySnapshot.docs.map(doc => {
        const data = doc.data();
        // Ignore any id field in the document data and use only the Firestore document ID
        const { id: _, ...docData } = data;
        return {
          id: doc.id, // Always use Firestore document ID
          imageUrl: docData.imageUrl || '',
          isActive: docData.isActive || false,
          timeoutSeconds: docData.timeoutSeconds || 5,
          startDate: docData.startDate || '',
          endDate: docData.endDate || '',
          priority: docData.priority || 0,
          link: docData.link || '',
          title: docData.title || '',
          description: docData.description || '',
          createdAt: docData.createdAt,
          updatedAt: docData.updatedAt
        };
      }).filter(ann => ann.id && ann.id.trim() !== ''); // Filter out invalid IDs
      
      // Remove duplicates based on ID
      const uniqueAnnouncements = announcementsData.filter((ann, index, self) => 
        index === self.findIndex(a => a.id === ann.id)
      );
      
      console.log('Fetched announcements:', uniqueAnnouncements.length);
      console.log('Announcement IDs:', uniqueAnnouncements.map(ann => ann.id));
      setAnnouncements(uniqueAnnouncements);
      
      // Clear selections when data is refreshed
      setSelectedIds([]);
      setSelectAll(false);
      
      setLoading(false);
    } catch (error) {
      console.error('Error fetching announcements:', error);
      setLoading(false);
    }
  };

  const handleImageSelect = async (e) => {
    const file = e.target.files[0];
    if (!file) return;

    // Compress image to under 200KB
    const options = {
      maxSizeMB: 0.2,
      maxWidthOrHeight: 1920,
      useWebWorker: true,
    };

    try {
      const compressedFile = await imageCompression(file, options);

      // Upload to Firebase Storage
      const storageRef = ref(storage, `announcements/${Date.now()}.jpg`);
      const uploadTask = uploadBytesResumable(storageRef, compressedFile);

      uploadTask.on('state_changed',
        () => {
          // Progress tracking if needed
        },
        (error) => {
          console.error('Upload error:', error);
          alert('Upload failed. Please try again.');
        },
        async () => {
          const downloadURL = await getDownloadURL(uploadTask.snapshot.ref);
          setAnnouncement(prev => ({ ...prev, imageUrl: downloadURL }));
        }
      );
    } catch (error) {
      console.error('Error processing image:', error);
      alert('Error processing image. Please try again.');
    }
  };

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    setAnnouncement(prev => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : value
    }));
  };

  const handleEdit = (announcementData) => {
    console.log('handleEdit called with data:', announcementData);
    console.log('announcementData.id:', announcementData.id);
    
    setAnnouncement(announcementData);
    setSelectedId(announcementData.id);
    
    // Scroll to the form section
    setTimeout(() => {
      const formSection = document.querySelector('.announcement-content');
      if (formSection) {
        formSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    }, 100);
  };

  const handleDelete = async (announcementId) => {
    console.log('handleDelete called with ID:', announcementId);
    
    if (!announcementId || announcementId.trim() === '') {
      console.error('No announcement ID provided for deletion');
      setDeleteStatus('error');
      setTimeout(() => setDeleteStatus(null), 5000);
      return;
    }

    // Check if user is authenticated
    if (!user) {
      console.error('User not authenticated');
      alert('You must be logged in to delete announcements.');
      return;
    }

    // Show confirmation dialog
    const confirmed = window.confirm('Are you sure you want to delete this announcement? This action cannot be undone.');
    if (!confirmed) {
      return;
    }

    setDeleting(true);
    setDeletingId(announcementId);

    try {
      console.log('Attempting to delete announcement with ID:', announcementId);
      await deleteDoc(doc(db, ANNOUNCEMENTS_COLL, announcementId));
      console.log('Successfully deleted announcement');
      
      // Show success alert
      alert('Announcement deleted successfully!');
      
      setDeleteStatus('success');
      setTimeout(() => setDeleteStatus(null), 3000);
      fetchAnnouncements(); // Refresh list
      
      // Clear form if the deleted announcement was selected
      if (selectedId === announcementId) {
        handleCreateNew();
      }
    } catch (error) {
      console.error('Error deleting announcement:', error);
      console.error('Error details:', error.code, error.message);
      
      // Provide more specific error messages
      let errorMessage = 'Failed to delete announcement. Please try again.';
      if (error.code === 'permission-denied') {
        errorMessage = 'You do not have permission to delete this announcement.';
      } else if (error.code === 'not-found') {
        errorMessage = 'Announcement not found. It may have already been deleted.';
      } else if (error.code === 'unauthenticated') {
        errorMessage = 'You must be logged in to delete announcements.';
      }
      
      alert(errorMessage);
      setDeleteStatus('error');
      setTimeout(() => setDeleteStatus(null), 5000);
    } finally {
      setDeleting(false);
      setDeletingId(null);
    }
  };

  // Multi-selection functions
  const handleSelectAnnouncement = (announcementId) => {
    setSelectedIds(prev => {
      const newSelected = prev.includes(announcementId)
        ? prev.filter(id => id !== announcementId)
        : [...prev, announcementId];
      return newSelected;
    });
  };

  const handleSelectAll = () => {
    const validAnnouncements = announcements.filter(ann => ann.id && ann.id.trim() !== '');
    if (selectAll) {
      setSelectedIds([]);
      setSelectAll(false);
    } else {
      setSelectedIds(validAnnouncements.map(ann => ann.id));
      setSelectAll(true);
    }
  };

  const handleBulkDelete = async () => {
    if (selectedIds.length === 0) return;

    const confirmed = window.confirm(`Are you sure you want to delete ${selectedIds.length} announcement(s)? This action cannot be undone.`);
    if (!confirmed) return;

    if (!user) {
      alert('You must be logged in to delete announcements.');
      return;
    }

    setDeleting(true);
    setDeleteStatus(null);

    try {
      console.log('Bulk deleting announcements:', selectedIds);
      
      // Delete all selected announcements
      const deletePromises = selectedIds.map(id => deleteDoc(doc(db, ANNOUNCEMENTS_COLL, id)));
      await Promise.all(deletePromises);
      
      console.log('Successfully deleted all selected announcements');
      alert(`${selectedIds.length} announcement(s) deleted successfully!`);
      
      setDeleteStatus('success');
      setTimeout(() => setDeleteStatus(null), 3000);
      
      // Clear selections
      setSelectedIds([]);
      setSelectAll(false);
      
      fetchAnnouncements(); // Refresh list
      
      // Clear form if the selected announcement was being edited
      if (selectedId && selectedIds.includes(selectedId)) {
        handleCreateNew();
      }
    } catch (error) {
      console.error('Error bulk deleting announcements:', error);
      console.error('Error details:', error.code, error.message);
      
      let errorMessage = 'Failed to delete announcements. Please try again.';
      if (error.code === 'permission-denied') {
        errorMessage = 'You do not have permission to delete these announcements.';
      } else if (error.code === 'unauthenticated') {
        errorMessage = 'You must be logged in to delete announcements.';
      }
      
      alert(errorMessage);
      setDeleteStatus('error');
      setTimeout(() => setDeleteStatus(null), 5000);
    } finally {
      setDeleting(false);
    }
  };

  // Toggle active status function
  const handleToggleActive = async (announcementId, currentStatus) => {
    if (!user) {
      alert('You must be logged in to modify announcements.');
      return;
    }

    if (togglingId) return; // Prevent multiple clicks

    setTogglingId(announcementId);

    // Optimistic update - immediately update UI
    const newStatus = !currentStatus;
    setAnnouncements(prev => prev.map(ann =>
      ann.id === announcementId ? { ...ann, isActive: newStatus } : ann
    ));

    try {
      const docRef = doc(db, ANNOUNCEMENTS_COLL, announcementId);
      await updateDoc(docRef, {
        isActive: newStatus,
        updatedAt: serverTimestamp()
      });

      console.log('Successfully toggled announcement status');
      // No need to fetch again since we already updated optimistically
    } catch (error) {
      console.error('Error toggling announcement status:', error);
      console.error('Error details:', error.code, error.message);

      // Revert optimistic update on error
      setAnnouncements(prev => prev.map(ann =>
        ann.id === announcementId ? { ...ann, isActive: currentStatus } : ann
      ));

      let errorMessage = 'Failed to update announcement status. Please try again.';
      if (error.code === 'permission-denied') {
        errorMessage = 'You do not have permission to modify this announcement.';
      } else if (error.code === 'unauthenticated') {
        errorMessage = 'You must be logged in to modify announcements.';
      }

      alert(errorMessage);
    } finally {
      setTogglingId(null);
    }
  };  const handleCreateNew = () => {
    setAnnouncement({
      id: '',
      imageUrl: '',
      isActive: false,
      timeoutSeconds: 5,
      startDate: '',
      endDate: '',
      priority: 0,
      link: '',
      title: '',
      description: ''
    });
    setSelectedId(null);
    
    // Scroll to the form section
    setTimeout(() => {
      const formSection = document.querySelector('.announcement-content');
      if (formSection) {
        formSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    }, 100);
  };

  const handleSave = async () => {
    console.log('handleSave called, announcement:', announcement);
    console.log('announcement.id:', announcement.id, 'selectedId:', selectedId);
    
    setSaving(true);
    setSaveStatus(null);
    try {
      if (announcement.id) {
        console.log('Updating existing announcement with ID:', announcement.id);
        // Update existing
        const docRef = doc(db, ANNOUNCEMENTS_COLL, announcement.id);
        const { id: _, ...updateData } = announcement; // Exclude id from update
        await updateDoc(docRef, {
          ...updateData,
          updatedAt: serverTimestamp()
        });
        console.log('Update successful');
      } else {
        console.log('Creating new announcement');
        // Create new
        const { id: _, ...createData } = announcement; // Exclude id from creation
        const docRef = await addDoc(collection(db, ANNOUNCEMENTS_COLL), {
          ...createData,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp()
        });
        setAnnouncement(prev => ({ ...prev, id: docRef.id }));
        console.log('Create successful, new ID:', docRef.id);
      }
      setSaveStatus('success');
      setTimeout(() => setSaveStatus(null), 3000);
      fetchAnnouncements(); // Refresh list
    } catch (error) {
      console.error('Error saving announcement:', error);
      setSaveStatus('error');
      setTimeout(() => setSaveStatus(null), 5000);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="announcements-page">
      <header className="page-header">
        <div className="header-content">
          <h1>App Announcement Management</h1>
          <p className="header-subtitle">Configure the announcement that appears when users open the app</p>
        </div>
        <div className="header-actions">
          <button className="create-btn" onClick={handleCreateNew}>
            +
            Create New Announcement
          </button>
          {saveStatus && (
            <div className={`status-message ${saveStatus}`}>
              {saveStatus === 'success' ? (
                <>
                  <FiCheckCircle />
                  <span>Announcement saved successfully!</span>
                </>
              ) : (
                <>
                  <FiAlertCircle />
                  <span>Failed to save announcement. Please try again.</span>
                </>
              )}
            </div>
          )}
          {deleteStatus && (
            <div className={`status-message ${deleteStatus}`}>
              {deleteStatus === 'success' ? (
                <>
                  <FiCheckCircle />
                  <span>Announcement deleted successfully!</span>
                </>
              ) : (
                <>
                  <FiAlertCircle />
                  <span>Failed to delete announcement. Please try again.</span>
                </>
              )}
            </div>
          )}
        </div>
      </header>

      {loading ? (
        <div className="loading-screen">
          <div className="spinner"></div>
          <span>Loading announcements...</span>
        </div>
      ) : (
        <div className="page-content">
          {/* Announcements List */}
          <div className="announcements-list">
            <div className="list-header">
              <div className="header-left">
                <h2>Announcements</h2>
                {selectedIds.length > 0 && (
                  <span className="selection-count">
                    {selectedIds.length} selected
                  </span>
                )}
              </div>
              <div className="header-actions">
                {selectedIds.length > 0 && (
                  <button 
                    className={`bulk-delete-btn ${deleting ? 'deleting' : ''}`}
                    onClick={handleBulkDelete}
                    disabled={deleting}
                  >
                    {deleting ? (
                      <>
                        <FiLoader className="spinning" />
                        Deleting...
                      </>
                    ) : (
                      <>
                        <FiTrash2 />
                        Delete Selected ({selectedIds.length})
                      </>
                    )}
                  </button>
                )}
                <button className="create-btn" onClick={handleCreateNew}>
                  +
                  Create New Announcement
                </button>
              </div>
            </div>
            <div className="list-container">
              {(() => {
                const validAnnouncements = announcements.filter(ann => ann.id && ann.id.trim() !== '');
                return validAnnouncements.length === 0 ? (
                  <p>No announcements found. Create your first announcement.</p>
                ) : (
                  <>
                    {/* Select All Row */}
                    <div className="select-all-row">
                      <label className="checkbox-container">
                        <input
                          type="checkbox"
                          checked={selectAll}
                          onChange={handleSelectAll}
                        />
                        <span className="checkmark"></span>
                        Select All
                      </label>
                    </div>
                    
                    {/* Announcements List */}
                    {validAnnouncements.map((ann) => (
                      <div key={ann.id} className={`announcement-item ${selectedId === ann.id ? 'selected' : ''} ${selectedIds.includes(ann.id) ? 'bulk-selected' : ''}`}>
                        <div className="announcement-checkbox">
                          <label className="checkbox-container">
                            <input
                              type="checkbox"
                              checked={selectedIds.includes(ann.id)}
                              onChange={() => handleSelectAnnouncement(ann.id)}
                            />
                            <span className="checkmark"></span>
                          </label>
                        </div>
                        <div className="announcement-info">
                          <h3>{ann.title || 'Untitled'}</h3>
                          <p>{ann.description || 'No description'}</p>
                        </div>
                        <div className="announcement-status">
                          <span className={`status ${ann.isActive ? 'active' : 'inactive'}`}>
                            {ann.isActive ? 'Active' : 'Inactive'}
                          </span>
                          <label className={`modern-toggle ${togglingId === ann.id ? 'toggling' : ''}`}>
                            <input
                              type="checkbox"
                              checked={ann.isActive}
                              onChange={() => handleToggleActive(ann.id, ann.isActive)}
                              disabled={togglingId === ann.id}
                            />
                            <span className="toggle-slider"></span>
                            {togglingId === ann.id && (
                              <div className="toggle-loading">
                                <FiLoader className="loading-spinner" />
                              </div>
                            )}
                          </label>
                        </div>
                        <div className="announcement-actions">
                          <button className="edit-btn" onClick={() => handleEdit(ann)}>
                            Edit
                          </button>
                          <button 
                            className={`delete-btn ${deleting && deletingId === ann.id ? 'deleting' : ''}`} 
                            onClick={() => {
                              console.log('Delete button clicked, ann:', ann);
                              console.log('ann.id:', ann.id);
                              handleDelete(ann.id);
                            }}
                            disabled={deleting}
                          >
                            {deleting && deletingId === ann.id ? (
                              <>
                                <FiLoader className="spinning" />
                                Deleting...
                              </>
                            ) : (
                              <>
                                <FiTrash2 />
                                Delete
                              </>
                            )}
                          </button>
                        </div>
                      </div>
                    ))}
                  </>
                );
              })()}
            </div>
          </div>

          <div className="announcement-content">
            <div className="settings-grid">
            <div className="settings-card">
              <div className="card-header">
                <span>Icon</span>
                <h3>Basic Settings</h3>
              </div>

              <div className="form-group">
                <label className="form-label">
                  <FiImage />
                  Announcement Image
                </label>
                <div className="image-upload-section">
                  <label className="btn-secondary upload-btn">
                    Upload Image
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleImageSelect}
                      style={{ display: 'none' }}
                    />
                  </label>

                  <small className="form-help">
                    Upload an image (max 200KB, will be compressed automatically)
                  </small>
                </div>
              </div>

              <div className="form-group">
                <label className="form-label">
                  <FiClock />
                  Auto-dismiss Timeout
                </label>
                <div className="input-with-unit">
                  <input
                    type="number"
                    name="timeoutSeconds"
                    value={announcement.timeoutSeconds}
                    onChange={handleChange}
                    className="form-input"
                    min="1"
                    max="60"
                  />
                  <span className="unit">seconds</span>
                </div>
                <small className="form-help">How long the announcement stays visible (1-60 seconds)</small>
              </div>

              <div className="form-group">
                <div className="toggle-container">
                  <div className="toggle-header">
                    <div className="toggle-icon">
                      <FiToggleRight className={`toggle-visual ${announcement.isActive ? 'active' : 'inactive'}`} />
                    </div>
                    <div className="toggle-content">
                      <span className="toggle-title">Enable Announcement</span>
                      <small className="toggle-subtitle">When enabled, users will see this announcement on app launch</small>
                    </div>
                  </div>
                  <label className="modern-toggle">
                    <input
                      type="checkbox"
                      name="isActive"
                      checked={announcement.isActive}
                      onChange={handleChange}
                      id="isActive"
                    />
                    <span className="toggle-slider"></span>
                  </label>
                </div>
              </div>
            </div>

            {/* Scheduling Card */}
            <div className="settings-card">
              <div className="card-header">
                <FiCalendar className="card-icon" />
                <h3>Scheduling</h3>
              </div>

              <div className="form-group">
                <label className="form-label">
                  <FiCalendar />
                  Start Date & Time
                </label>
                <input
                  type="datetime-local"
                  name="startDate"
                  value={announcement.startDate}
                  onChange={handleChange}
                  className="form-input"
                />
                <small className="form-help">When the announcement should start showing (optional)</small>
              </div>

              <div className="form-group">
                <label className="form-label">
                  <FiCalendar />
                  End Date & Time
                </label>
                <input
                  type="datetime-local"
                  name="endDate"
                  value={announcement.endDate}
                  onChange={handleChange}
                  className="form-input"
                />
                <small className="form-help">When the announcement should stop showing (optional)</small>
              </div>

              <div className="form-group">
                <label className="form-label">
                  <FiTrendingUp />
                  Priority Level
                </label>
                <input
                  type="number"
                  name="priority"
                  value={announcement.priority}
                  onChange={handleChange}
                  className="form-input"
                  min="0"
                  max="100"
                />
                <small className="form-help">Higher numbers = higher priority (0-100)</small>
              </div>
            </div>

            {/* Content Card */}
            <div className="settings-card">
              <div className="card-header">
                <FiFileText className="card-icon" />
                <h3>Content (Optional)</h3>
              </div>

              <div className="form-group">
                <label className="form-label">
                  <FiType />
                  Title
                </label>
                <input
                  type="text"
                  name="title"
                  value={announcement.title}
                  onChange={handleChange}
                  className="form-input"
                  placeholder="Announcement title..."
                />
              </div>

              <div className="form-group">
                <label className="form-label">
                  <FiFileText />
                  Description
                </label>
                <textarea
                  name="description"
                  value={announcement.description}
                  onChange={handleChange}
                  className="form-textarea"
                  rows="3"
                  placeholder="Announcement description..."
                />
              </div>

              <div className="form-group">
                <label className="form-label">
                  <FiLink />
                  Link URL
                </label>
                <input
                  type="url"
                  name="link"
                  value={announcement.link}
                  onChange={handleChange}
                  className="form-input"
                  placeholder="https://example.com"
                />
                <small className="form-help">Optional link for users to tap on the announcement</small>
              </div>
            </div>
          </div>

          {/* Preview Section */}
          {announcement.imageUrl && (
            <div className="preview-section">
              <div className="preview-header">
                <h3>Live Preview</h3>
                <small>How users will see the announcement</small>
              </div>
              <div className="announcement-preview">
                <div className="preview-image-container">
                  <img
                    src={announcement.imageUrl}
                    alt="Announcement preview"
                    className="preview-image"
                    onError={(e) => {
                      e.target.style.display = 'none';
                      e.target.nextSibling.style.display = 'flex';
                    }}
                  />
                  <div className="preview-error" style={{ display: 'none' }}>
                    <FiAlertCircle />
                    <span>Failed to load image</span>
                  </div>
                </div>
                <div className="preview-info">
                  <div className="preview-status">
                    <span className={`status-badge ${announcement.isActive ? 'active' : 'inactive'}`}>
                      {announcement.isActive ? 'Active' : 'Inactive'}
                    </span>
                    <span className="timeout-info">
                      <FiClock />
                      {announcement.timeoutSeconds}s auto-dismiss
                    </span>
                  </div>
                  {announcement.title && (
                    <div className="preview-title">{announcement.title}</div>
                  )}
                  {announcement.description && (
                    <div className="preview-description">{announcement.description}</div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Save Button */}
          <div className="save-section">
            <button
              type="button"
              onClick={handleSave}
              disabled={saving}
              className={`save-btn ${saving ? 'saving' : ''}`}
            >
              {saving ? (
                <div className="save-progress">
                  <div className="progress-spinner"></div>
                  <div className="progress-text">
                    <span className="progress-main">Saving Announcement</span>
                    <span className="progress-sub">Please wait...</span>
                  </div>
                  <div className="progress-bar">
                    <div className="progress-fill"></div>
                  </div>
                </div>
              ) : (
                <div className="save-content">
                  <FiCheckCircle className="save-icon" />
                  <div className="save-text">
                    <span className="save-main">Save Announcement</span>
                    <span className="save-sub">Publish changes</span>
                  </div>
                </div>
              )}
            </button>
          </div>
          </div>
        </div>
      )}

    </div>
  );
}

export default AnnouncementsPage;