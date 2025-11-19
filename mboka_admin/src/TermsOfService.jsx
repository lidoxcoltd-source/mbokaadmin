import React, { useState, useEffect } from 'react';
import { db } from './firebaseConfig';
import { doc, getDoc } from 'firebase/firestore';
import { FiLoader } from 'react-icons/fi';
import './TermsOfService.css';

const TERMS_DOC = 'terms_of_service';

const TermsOfService = () => {
  const [content, setContent] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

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
      } else {
        // Fallback to default content if not found in Firestore
        setContent({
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
      }
    } catch (error) {
      console.error('Error loading terms of service:', error);
      setError('Failed to load terms of service. Please try again later.');
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="terms-loading">
        <FiLoader className="spin" />
        <p>Loading Terms of Service...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="terms-error">
        <p>{error}</p>
      </div>
    );
  }

  if (!content) {
    return (
      <div className="terms-error">
        <p>Terms of Service not available.</p>
      </div>
    );
  }

  return (
    <div style={{ background: 'var(--bg-color)', minHeight: '100vh', padding: '20px 0' }}>
      <div className="terms-of-service-container">
        <h1>{content.title}</h1>
        <p><strong>Last updated:</strong> {content.lastUpdated ? new Date(content.lastUpdated.seconds * 1000).toLocaleDateString() : '2025-11-19'}</p>

        {content.sections.map((section) => (
          <div key={section.id}>
            <h2>{section.title}</h2>
            <p style={{ whiteSpace: 'pre-line' }}>{section.content}</p>
          </div>
        ))}
      </div>
    </div>
  );
};

export default TermsOfService;