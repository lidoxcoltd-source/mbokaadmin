import React, { useState, useEffect } from 'react';
import { db } from './firebaseConfig';
import { collection, query, where, orderBy, getDocs, doc, deleteDoc } from 'firebase/firestore';
import { FiPackage, FiSearch, FiEdit, FiTrash2, FiCheckCircle, FiXCircle, FiClock, FiDollarSign, FiMapPin, FiPhone, FiPlus, FiExternalLink, FiUser } from 'react-icons/fi';
import './SellerDashboard.css';
import { formatNumber } from './utils/formatters';

function SellerDashboard() {
  const [submissions, setSubmissions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [shopName, setShopName] = useState('');
  const [sellerApprovalStatus, setSellerApprovalStatus] = useState(null);

  useEffect(() => {
    // Check if seller is logged in via localStorage
    const storedPhone = localStorage.getItem('sellerPhone');
    const storedShopName = localStorage.getItem('sellerShopName');

    if (!storedPhone) {
      // Redirect to login if not authenticated
      window.location.href = '/seller-login';
      return;
    }

    checkSellerApprovalStatus(storedPhone);
    fetchSubmissions(storedPhone);

    if (storedShopName) {
      setShopName(storedShopName);
    }
  }, []);

  const checkSellerApprovalStatus = async (phone) => {
    try {
      const accountsRef = collection(db, 'seller_accounts');
      const q = query(accountsRef, where('phone', '==', phone));
      const querySnapshot = await getDocs(q);

      if (!querySnapshot.empty) {
        const accountData = querySnapshot.docs[0].data();
        setSellerApprovalStatus(accountData.approvalStatus || 'pending');
      }
    } catch (error) {
      console.error('Error checking seller approval status:', error);
    }
  };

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

  const handleEdit = (submission) => {
    // Navigate to SellerProductForm with submission data for editing
    window.location.href = `/seller-submit?edit=${submission.id}`;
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

  return (
    <div className="seller-dashboard-page seller-theme">
      <header className="page-header">
        <div>
          <h1><FiPackage /> Dashboard ya Mfanyabiashara</h1>
          {shopName && <p className="page-header .subtle">Duka: {shopName}</p>}
          {sellerApprovalStatus && (
            <div className={`approval-status ${sellerApprovalStatus}`}>
              <span className="status-icon">
                {sellerApprovalStatus === 'approved' ? <FiCheckCircle /> :
                 sellerApprovalStatus === 'rejected' ? <FiXCircle /> : <FiClock />}
              </span>
              <span className="status-text">
                {sellerApprovalStatus === 'approved' ? 'Akaunti Imekubaliwa' :
                 sellerApprovalStatus === 'rejected' ? 'Akaunti Imekataliwa' : 'Akaunti Inasubiri Ukaguzi'}
              </span>
            </div>
          )}
        </div>
        <div className="header-actions">
          {(!localStorage.getItem('sellerPhone') && sellerApprovalStatus) ? (
            <a href="/seller-login" className="btn-primary">
              <FiUser /> Login to Your Seller Account
            </a>
          ) : sellerApprovalStatus === 'approved' ? (
            <a href="/seller-submit" className="btn-primary">
              <FiPlus /> Wasilisha Bidhaa Mpya
            </a>
          ) : (
            <div className="approval-required">
              <FiClock className="pending-icon" />
              <span>Subiri uidhinishaji ili uanze kuwasilisha bidhaa</span>
            </div>
          )}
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
                    <>
                      <button
                        className="action-btn edit"
                        onClick={() => handleEdit(submission)}
                        title="Hariri Wasilisho"
                      >
                        <FiEdit />
                      </button>
                      <button
                        className="action-btn delete"
                        onClick={() => handleDelete(submission.id)}
                        title="Futa Wasilisho"
                      >
                        <FiTrash2 />
                      </button>
                    </>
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
                    <span>TSH {formatNumber(submission.price || 0)}</span>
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
            localStorage.removeItem('sellerShopName');
            window.location.href = '/seller-login';
          }}
        >
          Toka Nje
        </button>
      </div>
    </div>
  );
}

export default SellerDashboard;