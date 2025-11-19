import React, { useState, useEffect } from 'react';
import { db } from './firebaseConfig';
import { doc, getDoc, setDoc, serverTimestamp } from 'firebase/firestore';
import { toast, ToastContainer } from 'react-toastify';
import 'react-toastify/dist/ReactToastify.css';
import { FiSave, FiLoader } from 'react-icons/fi';
import { useAuthContext } from './auth/AuthContext';
import './AppBlockSettings.css';

const SETTINGS_COLL = 'settings';
const APP_BLOCK_DOC = 'app_block';

function AppBlockSettings() {
  const { user } = useAuthContext();
  const [settings, setSettings] = useState({
    isBlocked: false,
    message: 'App is currently blocked by admin.',
    url: ''
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    fetchSettings();
  }, []);

  const fetchSettings = async () => {
    try {
      const docRef = doc(db, SETTINGS_COLL, APP_BLOCK_DOC);
      const docSnap = await getDoc(docRef);

      if (docSnap.exists()) {
        const data = docSnap.data();
        setSettings({
          isBlocked: data.isBlocked || false,
          message: data.message || 'App is currently blocked by admin.',
          url: data.url || ''
        });
      } else {
        // Default settings if document doesn't exist
        setSettings({
          isBlocked: false,
          message: 'App is currently blocked by admin.',
          url: ''
        });
      }
    } catch (error) {
      console.error('Error fetching app block settings:', error);
      toast.error('Failed to load settings. Please refresh the page.');
    } finally {
      setLoading(false);
    }
  };

  const validateUrl = (url) => {
    if (!url) return true; // Optional field
    try {
      new URL(url);
      return true;
    } catch {
      return false;
    }
  };

  const handleSave = async () => {
    if (!user) {
      toast.error('You must be logged in to save settings.');
      return;
    }

    // Validation
    if (settings.isBlocked && !settings.message.trim()) {
      toast.error('Block message is required when app is blocked.');
      return;
    }

    if (settings.url && !validateUrl(settings.url)) {
      toast.error('Please enter a valid URL.');
      return;
    }

    setSaving(true);

    try {
      const docRef = doc(db, SETTINGS_COLL, APP_BLOCK_DOC);
      await setDoc(docRef, {
        ...settings,
        updatedAt: serverTimestamp(),
        updatedBy: user.uid
      });

      toast.success('App block settings saved successfully!');
    } catch (error) {
      console.error('Error saving app block settings:', error);
      toast.error('Failed to save settings. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  const handleChange = (field, value) => {
    setSettings(prev => ({
      ...prev,
      [field]: value
    }));
  };

  if (loading) {
    return (
      <div className="app-block-settings">
        <div className="loading-state">
          <FiLoader className="loading-spinner" />
          <p>Loading settings...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="app-block-settings">
      <header className="page-header">
        <div className="header-content">
          <h1>App Block Settings</h1>
          <p>Control access to the entire Flutter app with custom messages</p>
        </div>
      </header>

      <div className="settings-content">
        <div className="settings-card">
          <div className="form-section">
            <div className="form-group">
              <label className="form-label">
                <input
                  type="checkbox"
                  checked={settings.isBlocked}
                  onChange={(e) => handleChange('isBlocked', e.target.checked)}
                  className="hidden-checkbox"
                />
                <span className="custom-checkbox"></span>
                Block Entire App
              </label>
              <p className="form-help">When enabled, users will see the block message instead of the app</p>
            </div>

            <div className="form-group">
              <label className="form-label">Block Message *</label>
              <textarea
                value={settings.message}
                onChange={(e) => handleChange('message', e.target.value)}
                placeholder="Enter message to show users when app is blocked..."
                className="form-textarea"
                rows={4}
                disabled={!settings.isBlocked}
              />
              <p className="form-help">This message will be displayed to users when the app is blocked</p>
            </div>

            <div className="form-group">
              <label className="form-label">Website URL (Optional)</label>
              <input
                type="url"
                value={settings.url}
                onChange={(e) => handleChange('url', e.target.value)}
                placeholder="https://example.com"
                className="form-input"
                disabled={!settings.isBlocked}
              />
              <p className="form-help">Optional website URL for users to visit when app is blocked</p>
            </div>

            <div className="form-actions">
              <button
                onClick={handleSave}
                disabled={saving}
                className="save-btn"
              >
                {saving ? (
                  <>
                    <FiLoader className="loading-spinner" />
                    Saving...
                  </>
                ) : (
                  <>
                    <FiSave />
                    Save Settings
                  </>
                )}
              </button>
            </div>
          </div>

          {settings.isBlocked && (
            <div className="preview-section">
              <h3>Preview</h3>
              <div className="block-preview">
                <div className="preview-header">
                  <h4>App Blocked</h4>
                </div>
                <div className="preview-message">
                  <p>{settings.message || 'App is currently blocked by administrator.'}</p>
                  {settings.url && (
                    <a href={settings.url} target="_blank" rel="noopener noreferrer">
                      Visit Website
                    </a>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      <ToastContainer
        position="top-right"
        autoClose={5000}
        hideProgressBar={false}
        newestOnTop
        closeOnClick
        rtl={false}
        pauseOnFocusLoss
        draggable
        pauseOnHover
      />
    </div>
  );
}

export default AppBlockSettings;