import React, { useState, useEffect } from 'react';
import { db } from './firebaseConfig';
import { collection, query, where, orderBy, getDocs, doc, updateDoc, deleteDoc, serverTimestamp, getDoc } from 'firebase/firestore';
import { FiPackage, FiSearch, FiEdit, FiTrash2, FiCheckCircle, FiXCircle, FiClock, FiDollarSign, FiMapPin, FiPhone, FiPlus, FiExternalLink, FiUser } from 'react-icons/fi';
import './SellerDashboard.css';

function SellerDashboard() {
  const [submissions, setSubmissions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [sellerPhone, setSellerPhone] = useState('');
  const [sellerPassword, setSellerPassword] = useState('');
  const [showPhonePrompt, setShowPhonePrompt] = useState(true);
  const [showPasswordReset, setShowPasswordReset] = useState(false);
  const [shopName, setShopName] = useState('');

  useEffect(() => {
    // Check if seller is logged in via localStorage
    const storedPhone = localStorage.getItem('sellerPhone');
    const storedShopName = localStorage.getItem('sellerShopName');

    if (storedPhone) {
      setSellerPhone(storedPhone);
      setShowPhonePrompt(false);
      fetchSubmissions(storedPhone);
    }

    if (storedShopName) {
      setShopName(storedShopName);
    }
  }, []);

  const fetchSubmissions = async (phone) => {
    if (!phone) return;

    setLoading(true);
    try {
      const q = query(
        collection(db, 'seller_submissions'),
        where('phoneNumber', '==', phone),
        orderBy('submittedAt', 'desc')
      );

      const querySnapshot = await getDocs(q);
      const submissionsData = querySnapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      }));

      setSubmissions(submissionsData);
    } catch (error) {
      console.error('Error fetching submissions:', error);
    } finally {
      setLoading(false);
    }
  };

  const handlePhoneSubmit = async (e) => {
    e.preventDefault();
    if (sellerPhone.trim() && sellerPassword.trim()) {
      try {
        // Check if account exists in Firebase
        const accountRef = doc(db, 'seller_accounts', sellerPhone.trim());
        const accountSnap = await getDoc(accountRef);
        
        if (accountSnap.exists()) {
          const accountData = accountSnap.data();
          // Check password
          if (accountData.password === sellerPassword.trim()) {
            // Update last login
            await updateDoc(accountRef, {
              lastLogin: new Date()
            });
            
            localStorage.setItem('sellerPhone', sellerPhone.trim());
            localStorage.setItem('sellerPassword', sellerPassword.trim());
            if (accountData.shopName) {
              localStorage.setItem('sellerShopName', accountData.shopName);
              setShopName(accountData.shopName);
            }
            setShowPhonePrompt(false);
            fetchSubmissions(sellerPhone.trim());
          } else {
            alert('Nenosiri sio sahihi. Tafadhali jaribu tena.');
          }
        } else {
          alert('Akaunti haipo. Tafadhali wasiliana na timu ya support.');
        }
      } catch (error) {
        console.error('Error authenticating:', error);
        alert('Imeshindikana kuingia. Tafadhali jaribu tena.');
      }
    } else {
      alert('Tafadhali ingiza namba ya simu na nenosiri.');
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Je, una uhakika unataka kufuta wasilisho hili?')) return;

    try {
      await deleteDoc(doc(db, 'seller_submissions', id));
      setSubmissions(prev => prev.filter(sub => sub.id !== id));
    } catch (error) {
      console.error('Error deleting submission:', error);
      alert('Imeshindikana kufuta wasilisho.');
    }
  };

  const getStatusIcon = (status) => {
    switch (status) {
      case 'approved':
        return <FiCheckCircle className="status-icon approved" />;
      case 'rejected':
        return <FiXCircle className="status-icon rejected" />;
      default:
        return <FiClock className="status-icon pending" />;
    }
  };

  const getStatusText = (status) => {
    switch (status) {
      case 'approved':
        return 'Imekubaliwa';
      case 'rejected':
        return 'Imekataliwa';
      default:
        return 'Inasubiri Ukaguzi';
    }
  };

  const filteredSubmissions = submissions.filter(submission => {
    const matchesSearch = !searchTerm ||
      submission.productName?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      submission.productDescription?.toLowerCase().includes(searchTerm.toLowerCase());

    const matchesStatus = statusFilter === 'all' || submission.status === statusFilter;

    return matchesSearch && matchesStatus;
  });

  if (showPhonePrompt) {
    return (
      <div className="seller-dashboard-page seller-theme">
        <div className="phone-prompt">
          <div className="prompt-header">
            <FiPhone />
            <h2>Ingia kwenye Akaunti Yako</h2>
          </div>
          <p>Ingiza namba ya simu na nenosiri ili ufikie dashboard yako.</p>
          <form onSubmit={handlePhoneSubmit}>
            <input
              type="tel"
              value={sellerPhone}
              onChange={(e) => setSellerPhone(e.target.value)}
              placeholder="0755 123 456"
              required
            />
            <input
              type="password"
              value={sellerPassword}
              onChange={(e) => setSellerPassword(e.target.value)}
              placeholder="Nenosiri"
              required
            />
            <button type="submit" className="btn-primary">
              Ingia
            </button>
          </form>
          <div className="prompt-footer">
            <button 
              type="button" 
              className="link forgot-password"
              onClick={() => setShowPasswordReset(true)}
            >
              Umesahau Nenosiri?
            </button>
            <a href="/seller-submit" className="link">
              <FiPlus /> Wasilisha Bidhaa Mpya
            </a>
          </div>
        </div>
      </div>
    );
  }

  if (showPasswordReset) {
    return (
      <div className="seller-dashboard-page seller-theme">
        <div className="phone-prompt">
          <div className="prompt-header">
            <FiPhone />
            <h2>Kupata Nenosiri Upya</h2>
          </div>
          <p>Ku reset nenosiri, tafadhali wasiliana nasi kupitia:</p>
          <div className="contact-info">
            <p><strong>Simu:</strong> +255 755 123 456</p>
            <p><strong>Email:</strong> support@mboka.co.tz</p>
            <p><strong>WhatsApp:</strong> +255 755 123 456</p>
          </div>
          <button 
            type="button" 
            className="btn-primary"
            onClick={() => setShowPasswordReset(false)}
          >
            Rudi Nyuma
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="seller-dashboard-page seller-theme">
      <header className="page-header">
        <div>
          <h1><FiPackage /> Dashboard ya Mfanyabiashara</h1>
          {shopName && <p className="page-header .subtle">Duka: {shopName}</p>}
        </div>
        <div className="header-actions">
          <a href="/seller-submit" className="btn-primary">
            <FiPlus /> Wasilisha Bidhaa Mpya
          </a>
        </div>
      </header>

      <div className="dashboard-controls">
        <div className="search-box">
          <FiSearch />
          <input
            type="text"
            placeholder="Tafuta bidhaa..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>

        <div className="filter-select">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
          >
            <option value="all">Hali Zote</option>
            <option value="pending_review">Inasubiri Ukaguzi</option>
            <option value="approved">Imekubaliwa</option>
            <option value="rejected">Imekataliwa</option>
          </select>
        </div>
      </div>

      {loading ? (
        <div className="loading-state">
          <FiPackage className="spin" />
          <p>Inapakia wasilisho lako...</p>
        </div>
      ) : (
        <div className="submissions-grid">
          {filteredSubmissions.map((submission) => (
            <div key={submission.id} className="submission-card">
              <div className="card-header">
                <div className="product-info">
                  <h3>{submission.productName}</h3>
                  <div className="seller-info">
                    <FiUser />
                    <span>{submission.sellerName}</span>
                  </div>
                  <div className="status-badge">
                    {getStatusIcon(submission.status)}
                    <span>{getStatusText(submission.status)}</span>
                  </div>
                </div>
                <div className="card-actions">
                  {submission.status === 'pending_review' && (
                    <button
                      className="action-btn delete"
                      onClick={() => handleDelete(submission.id)}
                      title="Futa Wasilisho"
                    >
                      <FiTrash2 />
                    </button>
                  )}
                </div>
              </div>

              <div className="card-content">
                <div className="content-row">
                  <div className="info-item">
                    <FiPackage />
                    <span>{submission.productDescription?.substring(0, 100)}...</span>
                  </div>
                </div>

                <div className="content-row">
                  <div className="info-item">
                    <FiDollarSign />
                    <span>TSH {submission.price?.toLocaleString()}</span>
                  </div>
                  <div className="info-item">
                    <FiPackage />
                    <span>Idadi: {submission.quantity}</span>
                  </div>
                </div>

                <div className="content-row">
                  <div className="info-item">
                    <FiMapPin />
                    <span>{submission.shopLocation}</span>
                  </div>
                </div>

                {submission.images && submission.images.length > 0 && (
                  <div className="images-preview">
                    {submission.images.slice(0, 3).map((image, imgIndex) => (
                      <img
                        key={imgIndex}
                        src={image}
                        alt={`Bidhaa ${imgIndex + 1}`}
                        onClick={() => window.open(image, '_blank')}
                      />
                    ))}
                    {submission.images.length > 3 && (
                      <div className="more-images">+{submission.images.length - 3}</div>
                    )}
                  </div>
                )}
              </div>

              <div className="card-footer">
                <div className="submission-date">
                  Iliwekwa: {submission.submittedAt?.toDate().toLocaleDateString('sw-TZ')}
                </div>
                {submission.status === 'approved' && (
                  <div className="approved-notice">
                    🎉 Bidhaa yako imekubaliwa! Tutawasiliana nawe hivi karibuni.
                  </div>
                )}
                {submission.status === 'rejected' && (
                  <div className="rejected-notice">
                    Bidhaa yako haijakubaliwa. Unaweza kurekebisha na kutuma tena.
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {!loading && filteredSubmissions.length === 0 && (
        <div className="empty-state">
          <FiPackage />
          <h3>Hakuna wasilisho lililopatikana</h3>
          <p>Hujawasilisha bidhaa yoyote bado.</p>
          <a href="/seller-submit" className="btn-primary">
            <FiPlus /> Wasilisha Bidhaa Yako Ya Kwanza
          </a>
        </div>
      )}

      <div className="dashboard-footer">
        <p>
          Maswali? Wasiliana nasi kupitia: <strong>+255 755 123 456</strong>
        </p>
        <button
          className="btn-secondary"
          onClick={() => {
            localStorage.removeItem('sellerPhone');
            setShowPhonePrompt(true);
            setSubmissions([]);
          }}
        >
          Badili Namba ya Simu
        </button>
      </div>
    </div>
  );
}

export default SellerDashboard;