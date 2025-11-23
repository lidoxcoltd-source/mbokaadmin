import React, { useState, useEffect } from 'react';
import { db } from './firebaseConfig';
import { doc, getDoc, setDoc, serverTimestamp } from 'firebase/firestore';
import { toast, ToastContainer } from 'react-toastify';
import 'react-toastify/dist/ReactToastify.css';
import { FiSave, FiLoader } from 'react-icons/fi';
import { useAuthContext } from './auth/AuthContext';
import './AppBlockSettings.css';
import { getFirestore } from 'firebase/firestore';
import { collection } from 'firebase/firestore';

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

  // Payment enable/disable state
  const [paymentEnabled, setPaymentEnabledState] = useState(null);
  const [paymentLoading, setPaymentLoading] = useState(true);
  const [paymentSaving, setPaymentSaving] = useState(false);

  useEffect(() => {
    fetchSettings();
    fetchPaymentEnabled();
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

  // Payment enable/disable logic
  const fetchPaymentEnabled = async () => {
    setPaymentLoading(true);
    try {
      const ref = doc(getFirestore(), 'settings', 'contact_info');
      const snap = await getDoc(ref);
      if (snap.exists()) {
        setPaymentEnabledState(!!snap.data().paymentEnabled);
      } else {
        setPaymentEnabledState(false);
      }
    } catch (e) {
      setPaymentEnabledState(false);
    } finally {
      setPaymentLoading(false);
    }
  };

  const handleSetPaymentEnabled = async (enabled) => {
    setPaymentSaving(true);
    try {
      const ref = doc(getFirestore(), 'settings', 'contact_info');
      await setDoc(ref, { paymentEnabled: enabled }, { merge: true });
      setPaymentEnabledState(enabled);
      toast.success(`Payment ${enabled ? 'enabled' : 'disabled'} successfully!`);
    } catch (e) {
      toast.error('Failed to update payment status.');
    } finally {
      setPaymentSaving(false);
    }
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
          <h1>App Settings</h1>
          <p>Manage global app access and payment features for your users.</p>
        </div>
      </header>

      <div className="settings-content pro-layout">
        {/* App Block Section */}
        <section className="settings-card block-section">
          <h2 className="section-title">App Block</h2>
          <p className="section-desc">Control access to the entire Flutter app with a custom message and optional redirect URL.</p>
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
                    Save Block Settings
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
        </section>

        {/* Payment Section */}
        <section className="settings-card payment-section">
          <h2 className="section-title">Payment Settings</h2>
          <p className="section-desc">Enable or disable payment functionality for the app.</p>
          {paymentLoading ? (
            <div style={{ margin: '1rem 0' }}><FiLoader className="loading-spinner" /> Loading payment status...</div>
          ) : (
            <div style={{ margin: '1rem 0' }}>
              <span style={{ fontWeight: 600, marginRight: 12 }}>
                Payment is currently: {paymentEnabled ? <span style={{ color: '#4CAF50' }}>ENABLED</span> : <span style={{ color: '#F44336' }}>DISABLED</span>}
              </span>
              <button
                style={{ marginRight: 8, padding: '0.5rem 1rem', background: '#4CAF50', color: '#fff', border: 'none', borderRadius: 4, cursor: 'pointer', opacity: paymentSaving ? 0.7 : 1 }}
                onClick={() => handleSetPaymentEnabled(true)}
                disabled={paymentSaving || paymentEnabled}
              >
                Enable Payment
              </button>
              <button
                style={{ padding: '0.5rem 1rem', background: '#F44336', color: '#fff', border: 'none', borderRadius: 4, cursor: 'pointer', opacity: paymentSaving ? 0.7 : 1 }}
                onClick={() => handleSetPaymentEnabled(false)}
                disabled={paymentSaving || paymentEnabled === false}
              >
                Disable Payment
              </button>
            </div>
          )}
        </section>

        {/* Update / Version Settings */}
        <section className="settings-card update-section">
          <h2 className="section-title">Update Settings</h2>
          <p className="section-desc">Configure required web app versions and force updates for users.</p>
          <UpdateSettingsCard />
        </section>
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

function UpdateSettingsCard() {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [webMinVersion, setWebMinVersion] = useState('');
  const [webLatestVersion, setWebLatestVersion] = useState('');
  const [webForce, setWebForce] = useState(false);
  const [webUrl, setWebUrl] = useState('');
  const [webMessage, setWebMessage] = useState('');

  useEffect(() => {
    fetchUpdateSettings();
  }, []);

  const fetchUpdateSettings = async () => {
    setLoading(true);
    try {
      const ref = doc(getFirestore(), 'settings', 'app_update');
      const snap = await getDoc(ref);
      if (snap.exists()) {
        const data = snap.data();
        // Support nested 'web' map or flat keys
        if (data.web && typeof data.web === 'object') {
          const w = data.web;
          setWebMinVersion(w.minVersion ?? w.minimumVersion ?? '');
          setWebLatestVersion(w.latestVersion ?? w.latest ?? '');
          setWebForce(w.forceUpdate ?? w.force ?? false);
          setWebUrl(w.url ?? w.updateUrl ?? '');
          setWebMessage(w.message ?? '');
        } else {
          setWebMinVersion(data.web_minVersion ?? '');
          setWebLatestVersion(data.web_latestVersion ?? '');
          setWebForce(data.web_force ?? false);
          setWebUrl(data.web_url ?? '');
          setWebMessage(data.web_message ?? '');
        }
      }
    } catch (e) {
      console.error('Failed to load update settings', e);
    } finally {
      setLoading(false);
    }
  };

  const validateUrl = (u) => {
    if (!u) return true;
    try {
      new URL(u);
      return true;
    } catch {
      return false;
    }
  };

  const handleSaveUpdate = async () => {
    if (webForce && (!webMinVersion || webMinVersion.trim() === '')) {
      toast.error('Minimum web version is required when forcing an update.');
      return;
    }
    if (webUrl && !validateUrl(webUrl)) {
      toast.error('Please enter a valid update URL.');
      return;
    }
    setSaving(true);
    try {
      const ref = doc(getFirestore(), 'settings', 'app_update');
      const payload = {
        web: {
          minVersion: webMinVersion || '',
          latestVersion: webLatestVersion || '',
          forceUpdate: !!webForce,
          url: webUrl || '',
          message: webMessage || ''
        },
        updatedAt: serverTimestamp()
      };
      await setDoc(ref, payload, { merge: true });
      toast.success('Update settings saved');
    } catch (e) {
      console.error('Failed to save update settings', e);
      toast.error('Failed to save update settings');
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <div><FiLoader className="loading-spinner" /> Loading update settings...</div>;

  return (
    <div className="form-section">
      <div className="form-group">
        <label className="form-label">Minimum Web Version (force)</label>
        <input type="text" className="form-input" value={webMinVersion} onChange={(e) => setWebMinVersion(e.target.value)} placeholder="e.g. 1.2.3" />
        <p className="form-help">If this is set and forceUpdate is enabled, older versions will be blocked.</p>
      </div>

      <div className="form-group">
        <label className="form-label">Latest Web Version</label>
        <input type="text" className="form-input" value={webLatestVersion} onChange={(e) => setWebLatestVersion(e.target.value)} placeholder="e.g. 1.2.5" />
      </div>

      <div className="form-group">
        <label className="form-label">
          <input type="checkbox" checked={webForce} onChange={(e) => setWebForce(e.target.checked)} className="hidden-checkbox" />
          <span className="custom-checkbox"></span>
          Force Update
        </label>
        <p className="form-help">When enabled, users below the Minimum Web Version will see the Update Required page.</p>
      </div>

      <div className="form-group">
        <label className="form-label">Update URL</label>
        <input type="url" className="form-input" value={webUrl} onChange={(e) => setWebUrl(e.target.value)} placeholder="https://example.com/update" />
      </div>

      <div className="form-group">
        <label className="form-label">Update Message</label>
        <textarea className="form-textarea" rows={3} value={webMessage} onChange={(e) => setWebMessage(e.target.value)} placeholder="Optional message to show on update page" />
      </div>

      <div className="form-actions">
        <button onClick={handleSaveUpdate} disabled={saving} className="save-btn">
          {saving ? (<><FiLoader className="loading-spinner" /> Saving...</>) : (<><FiSave /> Save Update Settings</>) }
        </button>
      </div>
    </div>
  );
}