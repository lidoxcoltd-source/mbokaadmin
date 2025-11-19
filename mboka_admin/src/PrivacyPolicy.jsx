import React, { useState, useEffect } from 'react';
import { db } from './firebaseConfig';
import { doc, getDoc } from 'firebase/firestore';
import { FiLoader } from 'react-icons/fi';
import './PrivacyPolicy.css';

const PRIVACY_POLICY_DOC = 'privacy_policy';

const PrivacyPolicy = () => {
  const [content, setContent] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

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
      } else {
        // Fallback to default content if not found in Firestore
        setContent({
          title: 'Privacy Policy for Mboka Online Shopping',
          lastUpdated: new Date().toISOString().split('T')[0],
          sections: [
            {
              id: 'info-collect',
              title: '1. Information We Collect',
              subsections: [
                {
                  id: 'info-provide',
                  title: 'A. Information You Provide',
                  content: 'We may collect the following information when you register or use the App:\n\n• Name\n• Email address\n• Phone number\n• Profile photo\n• Delivery address\n• Any data you submit when placing orders or uploading content'
                },
                {
                  id: 'auto-collect',
                  title: 'B. Automatically Collected Information',
                  content: 'The App uses Firebase services which automatically collect:\n\n• Device information\n• IP address\n• App usage statistics\n• Error and crash logs'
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
              content: 'Your information is used to:\n\n• Create and manage your account\n• Process orders and deliveries\n• Provide customer support\n• Improve app performance and user experience\n• Detect and fix bugs or crashes\n• Enhance security and prevent fraud'
            },
            {
              id: 'sharing',
              title: '3. Sharing of Information',
              content: 'We do not sell your personal information.\n\nWe only share information with:\n\n• Firebase (Google) — cloud services provider\n• Third-party service providers who help operate the app\n• Government authorities, only when required by law'
            },
            {
              id: 'security',
              title: '4. Data Security',
              content: 'We use industry-standard security such as:\n\n• Encrypted communication (HTTPS)\n• Secure Firebase Authentication\n• Security rules for Firestore and Storage\n\nHowever, no method of data transmission is 100% secure.'
            },
            {
              id: 'retention',
              title: '5. Data Retention',
              content: 'We retain your information as long as your account is active. You may request account deletion anytime.'
            },
            {
              id: 'rights',
              title: '6. Your Rights',
              content: 'You have the right to:\n\n• Access your data\n• Update or correct information\n• Delete your account\n• Withdraw permissions such as notifications'
            },
            {
              id: 'children',
              title: '7. Children\'s Privacy',
              content: 'The App is not intended for children under 13. We do not knowingly collect data from children.'
            },
            {
              id: 'third-party',
              title: '8. Third-Party Services',
              content: 'The App may use external services like:\n\n• Firebase Analytics\n• Firebase Crashlytics\n• Google Sign-In\n\nThese services have their own privacy policies.'
            },
            {
              id: 'changes',
              title: '9. Changes to This Policy',
              content: 'We may update this Privacy Policy occasionally. We will notify users of major changes through the App.'
            },
            {
              id: 'contact',
              title: '10. Contact Us',
              content: 'For questions about this Privacy Policy, contact us:\n\nEmail: support@example.com\nCompany: Your Company Name\nLocation: Your City, Your Country'
            }
          ]
        });
      }
    } catch (error) {
      console.error('Error loading privacy policy:', error);
      setError('Failed to load privacy policy. Please try again later.');
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="privacy-loading">
        <FiLoader className="spin" />
        <p>Loading Privacy Policy...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="privacy-error">
        <p>{error}</p>
      </div>
    );
  }

  if (!content) {
    return (
      <div className="privacy-error">
        <p>Privacy Policy not available.</p>
      </div>
    );
  }

  return (
    <div style={{ background: 'var(--bg-color)', minHeight: '100vh', padding: '20px 0' }}>
      <div className="privacy-policy-container">
      <h1>{content.title}</h1>
      <p><strong>Last updated:</strong> {content.lastUpdated ? new Date(content.lastUpdated.seconds * 1000).toLocaleDateString() : '2025-11-19'}</p>

      {content.sections.map((section) => (
        <div key={section.id}>
          <h2>{section.title}</h2>

          {section.subsections && section.subsections.map((sub) => (
            <div key={sub.id}>
              <h3>{sub.title}</h3>
              <p style={{ whiteSpace: 'pre-line' }}>{sub.content}</p>
            </div>
          ))}

          {section.content && <p style={{ whiteSpace: 'pre-line' }}>{section.content}</p>}
        </div>
      ))}
    </div>
    </div>
  );
};

export default PrivacyPolicy;