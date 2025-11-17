import React, { useState, useEffect } from 'react';
import { db, storage } from './firebaseConfig';
import { doc, updateDoc, addDoc, collection, getDocs, serverTimestamp, deleteDoc } from 'firebase/firestore';
import { ref, uploadBytesResumable, getDownloadURL } from 'firebase/storage';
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
  FiFileText
} from 'react-icons/fi';
import imageCompression from 'browser-image-compression';
import './AnnouncementsPage.css';

const ANNOUNCEMENTS_COLL = 'announcements';

function AnnouncementsPage() {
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
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saveStatus, setSaveStatus] = useState(null); // 'success', 'error', or null

  useEffect(() => {
    fetchAnnouncements();
  }, []);

  const fetchAnnouncements = async () => {
    try {
      const querySnapshot = await getDocs(collection(db, ANNOUNCEMENTS_COLL));
      const announcementsData = querySnapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      }));
      setAnnouncements(announcementsData);
      setLoading(false);
    } catch {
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
    if (!window.confirm('Are you sure you want to delete this announcement? This action cannot be undone.')) {
      return;
    }

    try {
      await deleteDoc(doc(db, ANNOUNCEMENTS_COLL, announcementId));
      setSaveStatus('success');
      setTimeout(() => setSaveStatus(null), 3000);
      fetchAnnouncements(); // Refresh list
      
      // Clear form if the deleted announcement was selected
      if (selectedId === announcementId) {
        handleCreateNew();
      }
    } catch (error) {
      console.error('Error deleting announcement:', error);
      setSaveStatus('error');
      setTimeout(() => setSaveStatus(null), 5000);
    }
  };

  const handleCreateNew = () => {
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
    setSaving(true);
    setSaveStatus(null);
    try {
      if (announcement.id) {
        // Update existing
        const docRef = doc(db, ANNOUNCEMENTS_COLL, announcement.id);
        await updateDoc(docRef, {
          ...announcement,
          updatedAt: serverTimestamp()
        });
      } else {
        // Create new
        const docRef = await addDoc(collection(db, ANNOUNCEMENTS_COLL), {
          ...announcement,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp()
        });
        setAnnouncement(prev => ({ ...prev, id: docRef.id }));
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
                  <span>Announcement updated successfully!</span>
                </>
              ) : (
                <>
                  <FiAlertCircle />
                  <span>Failed to save announcement. Please try again.</span>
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
              <h2>Announcements</h2>
            </div>
            <div className="list-container">
              {announcements.length === 0 ? (
                <p>No announcements found. Create your first announcement.</p>
              ) : (
                announcements.map((ann) => (
                  <div key={ann.id} className={`announcement-item ${selectedId === ann.id ? 'selected' : ''}`}>
                    <div className="announcement-info">
                      <h3>{ann.title || 'Untitled'}</h3>
                      <p>{ann.description || 'No description'}</p>
                      <span className={`status ${ann.isActive ? 'active' : 'inactive'}`}>
                        {ann.isActive ? 'Active' : 'Inactive'}
                      </span>
                    </div>
                    <div className="announcement-actions">
                      <button className="edit-btn" onClick={() => handleEdit(ann)}>
                        Edit
                      </button>
                      <button className="delete-btn" onClick={() => handleDelete(ann.id)}>
                        Delete
                      </button>
                    </div>
                  </div>
                ))
              )}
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
                <label className="checkbox-label">
                  <input
                    type="checkbox"
                    name="isActive"
                    checked={announcement.isActive}
                    onChange={handleChange}
                    id="isActive"
                  />
                  <span className="checkmark"></span>
                  <div className="checkbox-content">
                    <span className="checkbox-title">Enable Announcement</span>
                    <small className="checkbox-subtitle">When enabled, users will see this announcement on app launch</small>
                  </div>
                  {announcement.isActive ? (
                    <FiToggleRight className="toggle-icon active" />
                  ) : (
                    <FiToggleLeft className="toggle-icon inactive" />
                  )}
                </label>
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
              className="btn-primary save-btn"
            >
              {saving ? (
                <div className="saving">
                  <div className="spinner"></div>
                  <span>Saving...</span>
                </div>
              ) : (
                <div className="normal">
                  <span>Save</span>
                  <span>Save Announcement</span>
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