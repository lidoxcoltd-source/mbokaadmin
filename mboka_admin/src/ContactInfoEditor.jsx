import React, { useState, useEffect } from 'react';
import { db } from './firebaseConfig';
import { doc, getDoc, setDoc, serverTimestamp } from 'firebase/firestore';
import { FiSave, FiLoader, FiCheckCircle, FiAlertCircle, FiMail, FiPhone, FiLink } from 'react-icons/fi';
import './ContactInfoEditor.css';

const CONTACT_INFO_DOC = 'contact_info';

function ContactInfoEditor() {
  const [contactInfo, setContactInfo] = useState({
    supportEmail: 'support@example.com',
    companyEmail: 'lidoxcoltd@gmail.com',
    supportPhone: '+255655900595',
    supportPhoneName: 'Mboka Huduma Kwa Wateja',
    companyPhonePlaceholder: '+XXX XXX XXXX',
    productShareBaseUrl: 'https://mbokashopping.online/product'
  });

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saveStatus, setSaveStatus] = useState(null);

  useEffect(() => {
    loadContactInfo();
  }, []);

  const loadContactInfo = async () => {
    try {
      const docRef = doc(db, 'settings', CONTACT_INFO_DOC);
      const docSnap = await getDoc(docRef);

      if (docSnap.exists()) {
        const data = docSnap.data();
        setContactInfo(prev => ({ ...prev, ...data }));
      }
    } catch (error) {
      console.error('Error loading contact info:', error);
    } finally {
      setLoading(false);
    }
  };

  const saveContactInfo = async () => {
    setSaving(true);
    setSaveStatus(null);

    try {
      const docRef = doc(db, 'settings', CONTACT_INFO_DOC);
      await setDoc(docRef, {
        ...contactInfo,
        lastUpdated: serverTimestamp()
      }, { merge: true });

      setSaveStatus('success');
      setTimeout(() => setSaveStatus(null), 3000);
    } catch (error) {
      console.error('Error saving contact info:', error);
      setSaveStatus('error');
      setTimeout(() => setSaveStatus(null), 3000);
    } finally {
      setSaving(false);
    }
  };

  const updateField = (field, value) => {
    setContactInfo(prev => ({ ...prev, [field]: value }));
  };

  if (loading) {
    return (
      <div className="contact-editor-loading">
        <FiLoader className="spin" />
        <p>Loading Contact Information...</p>
      </div>
    );
  }

  return (
    <div style={{ background: 'var(--bg-color)', minHeight: '100vh' }}>
      <div className="contact-info-editor">
        <header className="page-header">
          <h1>Contact Information Settings</h1>
          <div className="header-actions">
            <button
              className="btn-primary"
              onClick={saveContactInfo}
              disabled={saving}
            >
              {saving ? <FiLoader className="spin" /> : <FiSave />}
              {saving ? 'Saving...' : 'Save Changes'}
            </button>
            {saveStatus === 'success' && (
              <div className="status-message success">
                <FiCheckCircle /> Contact information saved successfully!
              </div>
            )}
            {saveStatus === 'error' && (
              <div className="status-message error">
                <FiAlertCircle /> Error saving contact information. Please try again.
              </div>
            )}
          </div>
        </header>

        <div className="editor-content">
          <div className="settings-section">
            <h2><FiMail /> Email Settings</h2>
            <div className="form-grid">
              <div className="form-group">
                <label htmlFor="supportEmail">Support Email</label>
                <input
                  id="supportEmail"
                  type="email"
                  value={contactInfo.supportEmail}
                  onChange={(e) => updateField('supportEmail', e.target.value)}
                  placeholder="support@example.com"
                />
                <small className="field-description">Primary email for customer support inquiries</small>
              </div>

              <div className="form-group">
                <label htmlFor="companyEmail">Company Email</label>
                <input
                  id="companyEmail"
                  type="email"
                  value={contactInfo.companyEmail}
                  onChange={(e) => updateField('companyEmail', e.target.value)}
                  placeholder="company@example.com"
                />
                <small className="field-description">Official company email address</small>
              </div>
            </div>
          </div>

          <div className="settings-section">
            <h2><FiPhone /> Phone Settings</h2>
            <div className="form-grid">
              <div className="form-group">
                <label htmlFor="supportPhone">Support Phone Number</label>
                <input
                  id="supportPhone"
                  type="tel"
                  value={contactInfo.supportPhone}
                  onChange={(e) => updateField('supportPhone', e.target.value)}
                  placeholder="+255655900595"
                />
                <small className="field-description">Customer support phone number with country code</small>
              </div>

              <div className="form-group">
                <label htmlFor="supportPhoneName">Support Phone Display Name</label>
                <input
                  id="supportPhoneName"
                  type="text"
                  value={contactInfo.supportPhoneName}
                  onChange={(e) => updateField('supportPhoneName', e.target.value)}
                  placeholder="Customer Support"
                />
                <small className="field-description">Display name for the support phone number</small>
              </div>

              <div className="form-group">
                <label htmlFor="companyPhonePlaceholder">Phone Placeholder</label>
                <input
                  id="companyPhonePlaceholder"
                  type="text"
                  value={contactInfo.companyPhonePlaceholder}
                  onChange={(e) => updateField('companyPhonePlaceholder', e.target.value)}
                  placeholder="+XXX XXX XXXX"
                />
                <small className="field-description">Placeholder text for phone number input fields</small>
              </div>
            </div>
          </div>

          <div className="settings-section">
            <h2><FiLink /> URL Settings</h2>
            <div className="form-group">
              <label htmlFor="productShareBaseUrl">Product Share Base URL</label>
              <input
                id="productShareBaseUrl"
                type="url"
                value={contactInfo.productShareBaseUrl}
                onChange={(e) => updateField('productShareBaseUrl', e.target.value)}
                placeholder="https://example.com/product"
              />
              <small className="field-description">Base URL for sharing product links (product ID will be appended)</small>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default ContactInfoEditor;