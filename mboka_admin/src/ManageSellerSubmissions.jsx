import React, { useState, useEffect, useRef, useCallback } from 'react';
import { db } from './firebaseConfig';
import { collection, query, orderBy, startAfter, limit, getDocs, doc, deleteDoc, updateDoc, serverTimestamp, addDoc, getDoc } from 'firebase/firestore';
import { FiSearch, FiEdit, FiTrash2, FiPackage, FiLoader, FiExternalLink, FiCheckCircle, FiXCircle, FiClock, FiDollarSign, FiMapPin, FiPhone } from 'react-icons/fi';
import { useNavigate } from 'react-router-dom';
import { usePermissions } from './hooks/usePermissions';
import './ManageSellerSubmissions.css';

const useDebounce = (value, delay) => {
  const [debouncedValue, setDebouncedValue] = useState(value);

  useEffect(() => {
    const handler = setTimeout(() => {
      setDebouncedValue(value);
    }, delay);

    return () => {
      clearTimeout(handler);
    };
  }, [value, delay]);

  return debouncedValue;
};

function ManageSellerSubmissions() {
  const [submissions, setSubmissions] = useState([]);
  const [lastDoc, setLastDoc] = useState(null);
  const [isLoading, setIsLoading] = useState(false);
  const [hasMore, setHasMore] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [isDeleting, setIsDeleting] = useState(null);
  const [updatingStatusId, setUpdatingStatusId] = useState(null);
  const [statusFilter, setStatusFilter] = useState('all'); // all, pending, approved, rejected

  const navigate = useNavigate();
  const { hasPermission, isSuperAdmin } = usePermissions();
  const debouncedSearchTerm = useDebounce(searchTerm, 500);
  const observer = useRef();

  const fetchSubmissions = useCallback(async (search, lastVisible) => {
    if (!hasMore && lastVisible) return;
    setIsLoading(true);

    let q = query(
      collection(db, 'seller_submissions'),
      orderBy('submittedAt', 'desc'),
      limit(20)
    );

    if (lastVisible) {
      q = query(q, startAfter(lastVisible));
    }

    try {
      const querySnapshot = await getDocs(q);
      const newSubmissions = querySnapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      }));

      if (lastVisible) {
        setSubmissions(prev => [...prev, ...newSubmissions]);
      } else {
        setSubmissions(newSubmissions);
      }

      setLastDoc(querySnapshot.docs[querySnapshot.docs.length - 1]);
      setHasMore(querySnapshot.docs.length === 20);
    } catch (error) {
      console.error('Error fetching submissions:', error);
    } finally {
      setIsLoading(false);
    }
  }, [hasMore]);

  useEffect(() => {
    fetchSubmissions(debouncedSearchTerm);
  }, [debouncedSearchTerm, fetchSubmissions]);

  const filteredSubmissions = submissions.filter(submission => {
    const matchesSearch = !debouncedSearchTerm ||
      submission.productName?.toLowerCase().includes(debouncedSearchTerm.toLowerCase()) ||
      submission.sellerName?.toLowerCase().includes(debouncedSearchTerm.toLowerCase()) ||
      submission.shopLocation?.toLowerCase().includes(debouncedSearchTerm.toLowerCase());

    const matchesStatus = statusFilter === 'all' || submission.status === statusFilter;

    return matchesSearch && matchesStatus;
  });

  const handleDelete = async (id) => {
    if (!window.confirm('Are you sure you want to delete this submission?')) return;

    setIsDeleting(id);
    try {
      await deleteDoc(doc(db, 'seller_submissions', id));
      setSubmissions(prev => prev.filter(sub => sub.id !== id));
    } catch (error) {
      console.error('Error deleting submission:', error);
      alert('Error deleting submission');
    } finally {
      setIsDeleting(null);
    }
  };

  const handleStatusUpdate = async (id, newStatus) => {
    setUpdatingStatusId(id);
    try {
      const submissionRef = doc(db, 'seller_submissions', id);
      const submissionSnap = await getDoc(submissionRef);
      
      if (!submissionSnap.exists()) {
        throw new Error('Submission not found');
      }
      
      const submissionData = submissionSnap.data();
      
      // Update submission status
      await updateDoc(submissionRef, {
        status: newStatus,
        updatedAt: serverTimestamp(),
        reviewedAt: serverTimestamp(),
        reviewedBy: 'admin'
      });

      // If approved, add to products collection
      if (newStatus === 'approved') {
        // Get shop name from localStorage or Firebase
        const shopName = localStorage.getItem('sellerShopName') || submissionData.shopName || 'Unknown Shop';
        
        const productData = {
          name: submissionData.productName || 'Unnamed Product',
          name_lowercase: (submissionData.productName || 'Unnamed Product').toLowerCase(),
          description: submissionData.productDescription || '',
          htmlDescription: submissionData.productDescription || '',
          price: parseFloat(submissionData.price) || 0,
          stock: parseInt(submissionData.quantity) || 0,
          discount: 0,
          transportFee: 0,
          category: submissionData.category || 'General',
          imageUrls: submissionData.images || [],
          images: submissionData.images || [],
          variants: [],
          createdAt: serverTimestamp(),
          timestamp: serverTimestamp(),
          userId: submissionData.phoneNumber || null, // Use phone as user ID
          globe: true,
          sold: 0,
          rating: 4.5,
          isActive: true,
          shopName: shopName,
          sellerPhone: submissionData.phoneNumber,
          submissionId: id // Reference to original submission
        };
        
        await addDoc(collection(db, 'products'), productData);
      }

      setSubmissions(prev => prev.map(sub =>
        sub.id === id ? { ...sub, status: newStatus } : sub
      ));
    } catch (error) {
      console.error('Error updating status:', error);
      alert('Error updating status: ' + error.message);
    } finally {
      setUpdatingStatusId(null);
    }
  };

  const handleConvertToProduct = (submission) => {
    // Navigate to ProductForm with submission data
    navigate('/products/new', {
      state: {
        fromSubmission: true,
        submissionData: {
          name: submission.productName || '',
          description: submission.productDescription || '',
          htmlDescription: submission.productDescription || '',
          price: submission.price || '',
          stock: submission.quantity || '',
          category: submission.category || '',
          imageUrls: submission.images || [],
          images: submission.images || [],
          shopName: submission.sellerName || '',
          sellerPhone: submission.phoneNumber || '',
          location: submission.shopLocation || '',
          submissionId: submission.id
        }
      }
    });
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
        return 'Approved';
      case 'rejected':
        return 'Rejected';
      default:
        return 'Pending Review';
    }
  };

  const lastSubmissionRef = useCallback(node => {
    if (isLoading) return;
    if (observer.current) observer.current.disconnect();
    observer.current = new IntersectionObserver(entries => {
      if (entries[0].isIntersecting && hasMore) {
        fetchSubmissions(debouncedSearchTerm, lastDoc);
      }
    });
    if (node) observer.current.observe(node);
  }, [isLoading, hasMore, fetchSubmissions, debouncedSearchTerm, lastDoc]);

  return (
    <div className="manage-seller-submissions">
      <div className="header-section">
        <div className="header-content">
          <h1>Seller Product Submissions</h1>
          <p>Review and manage products submitted by sellers</p>
        </div>
        <div className="header-actions">
          <a
            href="/seller-submit"
            target="_blank"
            rel="noopener noreferrer"
            className="visit-form-btn"
          >
            <FiExternalLink />
            Visit Seller Form
          </a>
        </div>
      </div>

      <div className="filters-section">
        <div className="search-box">
          <FiSearch />
          <input
            type="text"
            placeholder="Search by product name, seller, or location..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>

        <div className="filter-select">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
          >
            <option value="all">All Status</option>
            <option value="pending">Pending Review</option>
            <option value="approved">Approved</option>
            <option value="rejected">Rejected</option>
          </select>
        </div>
      </div>

      <div className="submissions-grid">
        {filteredSubmissions.map((submission, index) => (
          <div
            key={submission.id}
            className="submission-card"
            ref={index === filteredSubmissions.length - 1 ? lastSubmissionRef : null}
          >
            <div className="card-header">
              <div className="product-info">
                <h3>{submission.productName}</h3>
                <div className="status-badge">
                  {getStatusIcon(submission.status)}
                  <span>{getStatusText(submission.status)}</span>
                </div>
              </div>
              <div className="card-actions">
                <button
                  className="action-btn approve"
                  onClick={() => handleStatusUpdate(submission.id, 'approved')}
                  disabled={updatingStatusId === submission.id || submission.status === 'approved'}
                >
                  {updatingStatusId === submission.id ? <FiLoader className="spin" /> : <FiCheckCircle />}
                </button>
                <button
                  className="action-btn reject"
                  onClick={() => handleStatusUpdate(submission.id, 'rejected')}
                  disabled={updatingStatusId === submission.id || submission.status === 'rejected'}
                >
                  {updatingStatusId === submission.id ? <FiLoader className="spin" /> : <FiXCircle />}
                </button>
                {submission.status === 'approved' && (hasPermission('manage_products') || isSuperAdmin) && (
                  <button
                    className="action-btn convert"
                    onClick={() => handleConvertToProduct(submission)}
                    title="Convert to Product"
                  >
                    <FiPackage />
                  </button>
                )}
                <button
                  className="action-btn delete"
                  onClick={() => handleDelete(submission.id)}
                  disabled={isDeleting === submission.id}
                >
                  {isDeleting === submission.id ? <FiLoader className="spin" /> : <FiTrash2 />}
                </button>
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
                  <span>${submission.price}</span>
                </div>
                <div className="info-item">
                  <FiPackage />
                  <span>Qty: {submission.quantity}</span>
                </div>
              </div>

              <div className="content-row">
                <div className="info-item">
                  <FiMapPin />
                  <span>{submission.shopLocation}</span>
                </div>
                <div className="info-item">
                  <FiPhone />
                  <span>{submission.phoneNumber}</span>
                </div>
              </div>

              {submission.images && submission.images.length > 0 && (
                <div className="images-preview">
                  {submission.images.slice(0, 3).map((image, imgIndex) => (
                    <img
                      key={imgIndex}
                      src={image}
                      alt={`Product ${imgIndex + 1}`}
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
              <div className="seller-info">
                <strong>Duka: {submission.sellerName}</strong>
                <span>{new Date(submission.createdAt?.toDate()).toLocaleDateString()}</span>
              </div>
            </div>
          </div>
        ))}
      </div>

      {isLoading && (
        <div className="loading-indicator">
          <FiLoader className="spin" />
          <span>Loading submissions...</span>
        </div>
      )}

      {!isLoading && filteredSubmissions.length === 0 && (
        <div className="empty-state">
          <FiPackage />
          <h3>No submissions found</h3>
          <p>Submissions will appear here once sellers submit their products.</p>
        </div>
      )}
    </div>
  );
}

export default ManageSellerSubmissions;