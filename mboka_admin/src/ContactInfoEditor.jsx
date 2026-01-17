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
    productShareBaseUrl: 'https://mbokashopping.online/product',
    paymentEnabled: true,
    paymentApiBaseUrl: 'https://payapi.selanim.com',
    paymentCompleteEndpoint: 'https://payapi.selanim.com/payments/complete-payment',
    appBaseUrl: 'https://mbokashopping.online/',
    referralBaseUrl: 'https://mbokashopping.online/referral',
    privacyPolicyUrl: 'https://mbokaadmin.web.app/privacy-policy',
    termsOfServiceUrl: 'https://mbokaadmin.web.app/terms-of-service',
    placeholderImageBaseUrl: 'https://via.placeholder.com',
    defaultPlaceholderImage: 'https://via.placeholder.com/150',
    firebaseAuthDomain: 'mbokashopping.firebaseapp.com',
    appVersion: '1.0.0+1',
    exampleWebsiteUrl: 'https://mbokashopping.online/',
    phoneValidationExample: '+255712345678',
    defaultCountryCode: '+255',
    vodacomLogoUrl: '',
    tigoLogoUrl: '',
    airtelLogoUrl: '',
    halopesaLogoUrl: '',
    ttclLogoUrl: '',
    // sampleProductImages is not editable here, but can be shown if needed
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
          <div className="settings-section">
            <h2>Network Logo URLs</h2>
            <div className="form-grid">
              <div className="form-group">
                <label htmlFor="vodacomLogoUrl">Vodacom Logo URL</label>
                <input
                  id="vodacomLogoUrl"
                  type="url"
                  value={contactInfo.vodacomLogoUrl}
                  onChange={(e) => updateField('vodacomLogoUrl', e.target.value)}
                  placeholder="https://example.com/vodacom-logo.png"
                />
                <small className="field-description">Vodacom logo image URL</small>
              </div>
              <div className="form-group">
                <label htmlFor="tigoLogoUrl">Tigo Logo URL</label>
                <input
                  id="tigoLogoUrl"
                  type="url"
                  value={contactInfo.tigoLogoUrl}
                  onChange={(e) => updateField('tigoLogoUrl', e.target.value)}
                  placeholder="https://example.com/tigo-logo.png"
                />
                <small className="field-description">Tigo logo image URL</small>
              </div>
              <div className="form-group">
                <label htmlFor="airtelLogoUrl">Airtel Logo URL</label>
                <input
                  id="airtelLogoUrl"
                  type="url"
                  value={contactInfo.airtelLogoUrl}
                  onChange={(e) => updateField('airtelLogoUrl', e.target.value)}
                  placeholder="https://example.com/airtel-logo.png"
                />
                <small className="field-description">Airtel logo image URL</small>
              </div>
              <div className="form-group">
                <label htmlFor="halopesaLogoUrl">Halopesa Logo URL</label>
                <input
                  id="halopesaLogoUrl"
                  type="url"
                  value={contactInfo.halopesaLogoUrl}
                  onChange={(e) => updateField('halopesaLogoUrl', e.target.value)}
                  placeholder="https://example.com/halopesa-logo.png"
                />
                <small className="field-description">Halopesa logo image URL</small>
              </div>
              <div className="form-group">
                <label htmlFor="ttclLogoUrl">TTCL Logo URL</label>
                <input
                  id="ttclLogoUrl"
                  type="url"
                  value={contactInfo.ttclLogoUrl}
                  onChange={(e) => updateField('ttclLogoUrl', e.target.value)}
                  placeholder="https://example.com/ttcl-logo.png"
                />
                <small className="field-description">TTCL logo image URL</small>
              </div>
            </div>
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
            <h2><FiLink /> URL & App Settings</h2>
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
            <div className="form-group">
              <label htmlFor="paymentApiBaseUrl">Payment API Base URL</label>
              <input
                id="paymentApiBaseUrl"
                type="url"
                value={contactInfo.paymentApiBaseUrl}
                onChange={(e) => updateField('paymentApiBaseUrl', e.target.value)}
                placeholder="https://payapi.selanim.com"
              />
              <small className="field-description">Base URL for payment API</small>
            </div>
            <div className="form-group">
              <label htmlFor="paymentCompleteEndpoint">Payment Complete Endpoint</label>
              <input
                id="paymentCompleteEndpoint"
                type="url"
                value={contactInfo.paymentCompleteEndpoint}
                onChange={(e) => updateField('paymentCompleteEndpoint', e.target.value)}
                placeholder="https://payapi.selanim.com/payments/complete-payment"
              />
              <small className="field-description">Endpoint for completing payments</small>
            </div>
            <div className="form-group">
              <label htmlFor="appBaseUrl">App Base URL</label>
              <input
                id="appBaseUrl"
                type="url"
                value={contactInfo.appBaseUrl}
                onChange={(e) => updateField('appBaseUrl', e.target.value)}
                placeholder="https://mbokashopping.online/"
              />
              <small className="field-description">Main app base URL</small>
            </div>
            <div className="form-group">
              <label htmlFor="referralBaseUrl">Referral Base URL</label>
              <input
                id="referralBaseUrl"
                type="url"
                value={contactInfo.referralBaseUrl}
                onChange={(e) => updateField('referralBaseUrl', e.target.value)}
                placeholder="https://mbokashopping.online/referral"
              />
              <small className="field-description">Referral base URL</small>
            </div>
            <div className="form-group">
              <label htmlFor="privacyPolicyUrl">Privacy Policy URL</label>
              <input
                id="privacyPolicyUrl"
                type="url"
                value={contactInfo.privacyPolicyUrl}
                onChange={(e) => updateField('privacyPolicyUrl', e.target.value)}
                placeholder="https://mbokaadmin.web.app/privacy-policy"
              />
              <small className="field-description">Privacy policy page URL</small>
            </div>
            <div className="form-group">
              <label htmlFor="termsOfServiceUrl">Terms of Service URL</label>
              <input
                id="termsOfServiceUrl"
                type="url"
                value={contactInfo.termsOfServiceUrl}
                onChange={(e) => updateField('termsOfServiceUrl', e.target.value)}
                placeholder="https://mbokaadmin.web.app/terms-of-service"
              />
              <small className="field-description">Terms of service page URL</small>
            </div>
            <div className="form-group">
              <label htmlFor="placeholderImageBaseUrl">Placeholder Image Base URL</label>
              <input
                id="placeholderImageBaseUrl"
                type="url"
                value={contactInfo.placeholderImageBaseUrl}
                onChange={(e) => updateField('placeholderImageBaseUrl', e.target.value)}
                placeholder="https://via.placeholder.com"
              />
              <small className="field-description">Base URL for placeholder images</small>
            </div>
            <div className="form-group">
              <label htmlFor="defaultPlaceholderImage">Default Placeholder Image</label>
              <input
                id="defaultPlaceholderImage"
                type="url"
                value={contactInfo.defaultPlaceholderImage}
                onChange={(e) => updateField('defaultPlaceholderImage', e.target.value)}
                placeholder="https://via.placeholder.com/150"
              />
              <small className="field-description">Default placeholder image URL</small>
            </div>
            <div className="form-group">
              <label htmlFor="firebaseAuthDomain">Firebase Auth Domain</label>
              <input
                id="firebaseAuthDomain"
                type="text"
                value={contactInfo.firebaseAuthDomain}
                onChange={(e) => updateField('firebaseAuthDomain', e.target.value)}
                placeholder="mbokashopping.firebaseapp.com"
              />
              <small className="field-description">Firebase authentication domain</small>
            </div>
            <div className="form-group">
              <label htmlFor="appVersion">App Version</label>
              <input
                id="appVersion"
                type="text"
                value={contactInfo.appVersion}
                onChange={(e) => updateField('appVersion', e.target.value)}
                placeholder="1.0.0+1"
              />
              <small className="field-description">Current app version</small>
            </div>
            <div className="form-group">
              <label htmlFor="exampleWebsiteUrl">Example Website URL</label>
              <input
                id="exampleWebsiteUrl"
                type="url"
                value={contactInfo.exampleWebsiteUrl}
                onChange={(e) => updateField('exampleWebsiteUrl', e.target.value)}
                placeholder="https://mbokashopping.online/"
              />
              <small className="field-description">Example website URL (for testing)</small>
            </div>
            <div className="form-group">
              <label htmlFor="phoneValidationExample">Phone Validation Example</label>
              <input
                id="phoneValidationExample"
                type="text"
                value={contactInfo.phoneValidationExample}
                onChange={(e) => updateField('phoneValidationExample', e.target.value)}
                placeholder="+255712345678"
              />
              <small className="field-description">Example phone number for validation</small>
            </div>
            <div className="form-group">
              <label htmlFor="defaultCountryCode">Default Country Code</label>
              <input
                id="defaultCountryCode"
                type="text"
                value={contactInfo.defaultCountryCode}
                onChange={(e) => updateField('defaultCountryCode', e.target.value)}
                placeholder="+255"
              />
              <small className="field-description">Default country code for phone numbers</small>
            </div>
            <div className="form-group">
              <label htmlFor="paymentEnabled">Payment Enabled</label>
              <select
                id="paymentEnabled"
                value={contactInfo.paymentEnabled ? 'true' : 'false'}
                onChange={e => updateField('paymentEnabled', e.target.value === 'true')}
              >
                <option value="true">Enabled</option>
                <option value="false">Disabled</option>
              </select>
              <small className="field-description">Toggle payment feature availability</small>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default ContactInfoEditor;