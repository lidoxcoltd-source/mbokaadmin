import React, { useState, useEffect } from 'react';
import { db } from './firebaseConfig';
import { doc, getDoc, setDoc, serverTimestamp } from 'firebase/firestore';
import { FiSave, FiLoader, FiCheckCircle, FiAlertCircle } from 'react-icons/fi';
import './PrivacyPolicyEditor.css';

const PRIVACY_POLICY_DOC = 'privacy_policy';

function PrivacyPolicyEditor() {
  const [content, setContent] = useState({
    title: 'Privacy Policy for Mboka Online Shopping',
    lastUpdated: '',
    sections: [
      {
        id: 'info-collect',
        title: '1. Information We Collect',
        subsections: [
          {
            id: 'info-provide',
            title: 'A. Information You Provide',
            content: 'We may collect the following information when you register or use the App:'
          },
          {
            id: 'auto-collect',
            title: 'B. Automatically Collected Information',
            content: 'The App uses Firebase services which automatically collect:'
          },
          {
            id: 'uploaded-content',
            title: 'C. Uploaded Content',
            content: 'If you upload images, products, or files, they are stored securely in Firebase Storage.'
          }
        ]
      },
      {
        id: 'how-used',
        title: '2. How Your Information Is Used',
        content: 'Your information is used to:'
      },
      {
        id: 'sharing',
        title: '3. Sharing of Information',
        content: 'We do not sell your personal information. We only share information with:'
      },
      {
        id: 'security',
        title: '4. Data Security',
        content: 'We use industry-standard security such as:'
      },
      {
        id: 'retention',
        title: '5. Data Retention',
        content: 'We retain your information as long as your account is active. You may request account deletion anytime.'
      },
      {
        id: 'rights',
        title: '6. Your Rights',
        content: 'You have the right to:'
      },
      {
        id: 'children',
        title: '7. Children\'s Privacy',
        content: 'The App is not intended for children under 13. We do not knowingly collect data from children.'
      },
      {
        id: 'third-party',
        title: '8. Third-Party Services',
        content: 'The App may use external services like:'
      },
      {
        id: 'changes',
        title: '9. Changes to This Policy',
        content: 'We may update this Privacy Policy occasionally. We will notify users of major changes through the App.'
      },
      {
        id: 'contact',
        title: '10. Contact Us',
        content: 'For questions about this Privacy Policy, contact us:'
      }
    ]
  });

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saveStatus, setSaveStatus] = useState(null);

  useEffect(() => {
    loadPrivacyPolicy();
  }, []);

  const loadPrivacyPolicy = async () => {
    try {
      const docRef = doc(db, 'settings', PRIVACY_POLICY_DOC);
      const docSnap = await getDoc(docRef);

      if (docSnap.exists()) {
        const data = docSnap.data();
        setContent(data);
      }
    } catch (error) {
      console.error('Error loading privacy policy:', error);
    } finally {
      setLoading(false);
    }
  };

  const savePrivacyPolicy = async () => {
    setSaving(true);
    setSaveStatus(null);

    try {
      const docRef = doc(db, 'settings', PRIVACY_POLICY_DOC);
      await setDoc(docRef, {
        ...content,
        lastUpdated: serverTimestamp()
      });

      setSaveStatus('success');
      setTimeout(() => setSaveStatus(null), 3000);
    } catch (error) {
      console.error('Error saving privacy policy:', error);
      setSaveStatus('error');
      setTimeout(() => setSaveStatus(null), 3000);
    } finally {
      setSaving(false);
    }
  };

  const updateSection = (sectionId, field, value) => {
    setContent(prev => ({
      ...prev,
      sections: prev.sections.map(section =>
        section.id === sectionId
          ? { ...section, [field]: value }
          : section
      )
    }));
  };

  const updateSubsection = (sectionId, subsectionId, field, value) => {
    setContent(prev => ({
      ...prev,
      sections: prev.sections.map(section =>
        section.id === sectionId
          ? {
              ...section,
              subsections: section.subsections?.map(sub =>
                sub.id === subsectionId
                  ? { ...sub, [field]: value }
                  : sub
              )
            }
          : section
      )
    }));
  };

  if (loading) {
    return (
      <div className="privacy-editor-loading">
        <FiLoader className="spin" />
        <p>Loading Privacy Policy...</p>
      </div>
    );
  }

  return (
    <div style={{ background: 'var(--bg-color)', minHeight: '100vh' }}>
      <div className="privacy-policy-editor">
      <header className="page-header">
        <h1>Edit Privacy Policy</h1>
        <div className="header-actions">
          <button
            className="btn-primary"
            onClick={savePrivacyPolicy}
            disabled={saving}
          >
            {saving ? <FiLoader className="spin" /> : <FiSave />}
            {saving ? 'Saving...' : 'Save Changes'}
          </button>
          {saveStatus === 'success' && (
            <div className="status-message success">
              <FiCheckCircle /> Privacy Policy saved successfully!
            </div>
          )}
          {saveStatus === 'error' && (
            <div className="status-message error">
              <FiAlertCircle /> Error saving Privacy Policy. Please try again.
            </div>
          )}
        </div>
      </header>

      <div className="editor-content">
        <div className="form-group">
          <label htmlFor="title">Page Title</label>
          <input
            id="title"
            type="text"
            value={content.title}
            onChange={(e) => setContent(prev => ({ ...prev, title: e.target.value }))}
            placeholder="Privacy Policy Title"
          />
        </div>

        {content.sections.map((section) => (
          <div key={section.id} className="section-editor">
            <div className="form-group">
              <label>Section Title</label>
              <input
                type="text"
                value={section.title}
                onChange={(e) => updateSection(section.id, 'title', e.target.value)}
                placeholder="Section title"
              />
            </div>

            {section.subsections && section.subsections.map((sub) => (
              <div key={sub.id} className="subsection-editor">
                <div className="form-group">
                  <label>Subsection Title</label>
                  <input
                    type="text"
                    value={sub.title}
                    onChange={(e) => updateSubsection(section.id, sub.id, 'title', e.target.value)}
                    placeholder="Subsection title"
                  />
                </div>
                <div className="form-group">
                  <label>Content</label>
                  <textarea
                    value={sub.content}
                    onChange={(e) => updateSubsection(section.id, sub.id, 'content', e.target.value)}
                    placeholder="Enter subsection content..."
                    rows={3}
                  />
                </div>
              </div>
            ))}

            <div className="form-group">
              <label>Content</label>
              <textarea
                value={section.content}
                onChange={(e) => updateSection(section.id, 'content', e.target.value)}
                placeholder="Enter section content..."
                rows={4}
              />
            </div>
          </div>
        ))}
      </div>
    </div>
    </div>
  );
}

export default PrivacyPolicyEditor;