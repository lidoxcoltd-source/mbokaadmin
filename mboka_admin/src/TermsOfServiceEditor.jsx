import React, { useState, useEffect } from 'react';
import { db } from './firebaseConfig';
import { doc, getDoc, setDoc, serverTimestamp } from 'firebase/firestore';
import { FiSave, FiLoader, FiCheckCircle, FiAlertCircle } from 'react-icons/fi';
import './TermsOfServiceEditor.css';

const TERMS_DOC = 'terms_of_service';

function TermsOfServiceEditor() {
  const [content, setContent] = useState({
    title: 'Terms of Service for Mboka Online Shopping',
    lastUpdated: '',
    sections: [
      {
        id: 'acceptance',
        title: '1. Acceptance of Terms',
        content: 'By accessing and using Mboka Online Shopping ("the App"), you accept and agree to be bound by the terms and provision of this agreement.'
      },
      {
        id: 'use-license',
        title: '2. Use License',
        content: 'Permission is granted to temporarily use the App for personal, non-commercial transitory viewing only. This is the grant of a license, not a transfer of title, and under this license you may not:\n\n• Modify or copy the materials\n• Use the materials for any commercial purpose or for any public display\n• Attempt to decompile or reverse engineer any software contained in the App\n• Remove any copyright or other proprietary notations from the materials'
      },
      {
        id: 'user-account',
        title: '3. User Account',
        content: 'When you create an account with us, you must provide information that is accurate, complete, and current at all times. You are responsible for safeguarding the password and for all activities that occur under your account.'
      },
      {
        id: 'prohibited-uses',
        title: '4. Prohibited Uses',
        content: 'You may not use our service:\n\n• For any unlawful purpose or to solicit others to perform unlawful acts\n• To violate any international, federal, provincial, or state regulations, rules, laws, or local ordinances\n• To infringe upon or violate our intellectual property rights or the intellectual property rights of others\n• To harass, abuse, insult, harm, defame, slander, disparage, intimidate, or discriminate\n• To submit false or misleading information'
      },
      {
        id: 'content',
        title: '5. Content',
        content: 'Our Service allows you to post, link, store, share and otherwise make available certain information, text, graphics, or other material ("Content"). You are responsible for Content that you post to the Service, including its legality, reliability, and appropriateness.'
      },
      {
        id: 'termination',
        title: '6. Termination',
        content: 'We may terminate or suspend your account and bar access to the Service immediately, without prior notice or liability, under our sole discretion, for any reason whatsoever and without limitation, including but not limited to a breach of the Terms.'
      },
      {
        id: 'governing-law',
        title: '7. Governing Law',
        content: 'These Terms shall be interpreted and governed by the laws of the jurisdiction in which our company is incorporated, without regard to its conflict of law provisions.'
      },
      {
        id: 'changes',
        title: '8. Changes to Terms',
        content: 'We reserve the right, at our sole discretion, to modify or replace these Terms at any time. If a revision is material, we will try to provide at least 30 days notice prior to any new terms taking effect.'
      },
      {
        id: 'contact',
        title: '9. Contact Us',
        content: 'If you have any questions about these Terms of Service, please contact us:\n\nEmail: support@example.com\nCompany: Your Company Name\nLocation: Your City, Your Country'
      }
    ]
  });

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saveStatus, setSaveStatus] = useState(null);

  useEffect(() => {
    loadTermsOfService();
  }, []);

  const loadTermsOfService = async () => {
    try {
      const docRef = doc(db, 'settings', TERMS_DOC);
      const docSnap = await getDoc(docRef);

      if (docSnap.exists()) {
        const data = docSnap.data();
        setContent(data);
      }
    } catch (error) {
      console.error('Error loading terms of service:', error);
    } finally {
      setLoading(false);
    }
  };

  const saveTermsOfService = async () => {
    setSaving(true);
    setSaveStatus(null);

    try {
      const docRef = doc(db, 'settings', TERMS_DOC);
      await setDoc(docRef, {
        ...content,
        lastUpdated: serverTimestamp()
      });

      setSaveStatus('success');
      setTimeout(() => setSaveStatus(null), 3000);
    } catch (error) {
      console.error('Error saving terms of service:', error);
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

  if (loading) {
    return (
      <div className="terms-editor-loading">
        <FiLoader className="spin" />
        <p>Loading Terms of Service...</p>
      </div>
    );
  }

  return (
    <div style={{ background: 'var(--bg-color)', minHeight: '100vh' }}>
      <div className="terms-of-service-editor">
        <header className="page-header">
          <h1>Edit Terms of Service</h1>
          <div className="header-actions">
            <button
              className="btn-primary"
              onClick={saveTermsOfService}
              disabled={saving}
            >
              {saving ? <FiLoader className="spin" /> : <FiSave />}
              {saving ? 'Saving...' : 'Save Changes'}
            </button>
            {saveStatus === 'success' && (
              <div className="status-message success">
                <FiCheckCircle /> Terms of Service saved successfully!
              </div>
            )}
            {saveStatus === 'error' && (
              <div className="status-message error">
                <FiAlertCircle /> Error saving Terms of Service. Please try again.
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
              placeholder="Terms of Service Title"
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

              <div className="form-group">
                <label>Content</label>
                <textarea
                  value={section.content}
                  onChange={(e) => updateSection(section.id, 'content', e.target.value)}
                  placeholder="Enter section content..."
                  rows={6}
                />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export default TermsOfServiceEditor;