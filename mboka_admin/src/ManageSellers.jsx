import React, { useState, useEffect, useRef, useCallback } from 'react';
import { db } from './firebaseConfig';
import { collection, query, orderBy, startAfter, limit, getDocs, doc, updateDoc, serverTimestamp, deleteDoc, getDoc, setDoc } from 'firebase/firestore';
import { FiSearch, FiCheckCircle, FiXCircle, FiLoader, FiUser, FiPhone, FiMapPin, FiClock, FiTrash2 } from 'react-icons/fi';
import { useNavigate } from 'react-router-dom';
import { usePermissions } from './hooks/usePermissions';
import './ManageSellers.css';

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

function ManageSellers() {
  const [sellers, setSellers] = useState([]);
  const [lastDoc, setLastDoc] = useState(null);
  const [isLoading, setIsLoading] = useState(false);
  const [hasMore, setHasMore] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [updatingStatusId, setUpdatingStatusId] = useState(null);
  const [statusFilter, setStatusFilter] = useState('all'); // all, pending, approved, rejected
  const [autoApprove, setAutoApprove] = useState(false);
  const [isUpdatingSettings, setIsUpdatingSettings] = useState(false);

  const navigate = useNavigate();
  const { hasPermission, isSuperAdmin } = usePermissions();
  const debouncedSearchTerm = useDebounce(searchTerm, 500);
  const observer = useRef();

  const handleAutoApproveToggle = async () => {
    if (!isSuperAdmin) {
        alert('You do not have permission to change this setting.');
        return;
    }
    setIsUpdatingSettings(true);
    const newAutoApproveState = !autoApprove;
    try {
        await setDoc(doc(db, 'settings', 'sellerManagement'), { autoApprove: newAutoApproveState }, { merge: true });
        setAutoApprove(newAutoApproveState);
        alert(`Auto approve new sellers is now ${newAutoApproveState ? 'ENABLED' : 'DISABLED'}.`);
    } catch (error) {
        console.error('Error updating auto-approve setting:', error);
        alert('Failed to update setting. Please try again.');
    } finally {
        setIsUpdatingSettings(false);
    }
  };

  

  useEffect(() => {
    const fetchSettings = async () => {
      try {
        const settingDoc = await getDoc(doc(db, 'settings', 'sellerManagement'));
        if (settingDoc.exists() && settingDoc.data().autoApprove) {
          setAutoApprove(true);
        } else {
          setAutoApprove(false);
        }
      } catch (error) {
        console.error("Error fetching settings:", error);
      }
    };
    if (isSuperAdmin) {
        fetchSettings();
    }
  }, [isSuperAdmin]);

  const fetchSellers = useCallback(async (search, lastVisible) => {
    if (!hasMore && lastVisible) return;
    setIsLoading(true);

    let q = query(
      collection(db, 'seller_accounts'),
      orderBy('createdAt', 'desc'),
      limit(20)
    );

    if (lastVisible) {
      q = query(q, startAfter(lastVisible));
    }

    try {
      const querySnapshot = await getDocs(q);
      const sellersData = querySnapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      }));

      // Apply client-side filtering
      let filteredSellers = sellersData;

      if (search && search.trim()) {
        const searchLower = search.toLowerCase().trim();
        filteredSellers = sellersData.filter(seller =>
          seller.shopName?.toLowerCase().includes(searchLower) ||
          seller.phone?.toLowerCase().includes(searchLower)
        );
      }

      if (statusFilter !== 'all') {
        filteredSellers = filteredSellers.filter(seller =>
          seller.approvalStatus === statusFilter
        );
      }

      if (lastVisible) {
        setSellers(prev => [...prev, ...filteredSellers]);
      } else {
        setSellers(filteredSellers);
      }

      setLastDoc(querySnapshot.docs[querySnapshot.docs.length - 1]);
      setHasMore(querySnapshot.docs.length === 20);
    } catch (error) {
      console.error('Error fetching sellers:', error);
    } finally {
      setIsLoading(false);
    }
  }, [hasMore, statusFilter]);

  useEffect(() => {
    fetchSellers(debouncedSearchTerm, null);
  }, [debouncedSearchTerm, statusFilter, fetchSellers]);

  const handleStatusUpdate = async (sellerId, newStatus) => {
    if (!hasPermission('manage_sellers') && !isSuperAdmin) {
      alert('You do not have permission to manage sellers.');
      return;
    }

    setUpdatingStatusId(sellerId);
    try {
      await updateDoc(doc(db, 'seller_accounts', sellerId), {
        approvalStatus: newStatus,
        isApproved: newStatus === 'approved',
        approvedAt: newStatus === 'approved' ? serverTimestamp() : null,
        rejectedAt: newStatus === 'rejected' ? serverTimestamp() : null,
        updatedAt: serverTimestamp()
      });

      // Update local state
      setSellers(prev => prev.map(seller =>
        seller.id === sellerId
          ? { ...seller, approvalStatus: newStatus, isApproved: newStatus === 'approved' }
          : seller
      ));

      alert(`Seller ${newStatus === 'approved' ? 'approved' : 'rejected'} successfully!`);
    } catch (error) {
      console.error('Error updating seller status:', error);
      alert('Failed to update seller status. Please try again.');
    } finally {
      setUpdatingStatusId(null);
    }
  };

  const handleDelete = async (sellerId) => {
    if (!hasPermission('manage_sellers') && !isSuperAdmin) {
      alert('You do not have permission to manage sellers.');
      return;
    }

    if (!window.confirm('Are you sure you want to delete this seller account? This action cannot be undone.')) {
      return;
    }

    try {
      await deleteDoc(doc(db, 'seller_accounts', sellerId));
      setSellers(prev => prev.filter(seller => seller.id !== sellerId));
      alert('Seller account deleted successfully!');
    } catch (error) {
      console.error('Error deleting seller:', error);
      alert('Failed to delete seller account. Please try again.');
    }
  };

  const getStatusIcon = (status) => {
    switch (status) {
      case 'approved':
        return <FiCheckCircle className="status-icon approved" />;
      case 'rejected':
        return <FiXCircle className="status-icon rejected" />;
      case 'pending':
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
      case 'pending':
      default:
        return 'Pending';
    }
  };

  const lastSellerElementRef = useCallback(node => {
    if (isLoading) return;
    if (observer.current) observer.current.disconnect();
    observer.current = new IntersectionObserver(entries => {
      if (entries[0].isIntersecting && hasMore) {
        fetchSellers(debouncedSearchTerm, lastDoc);
      }
    });
    if (node) observer.current.observe(node);
  }, [isLoading, hasMore, fetchSellers, debouncedSearchTerm, lastDoc]);

  if (!hasPermission('manage_sellers') && !isSuperAdmin) {
    return (
      <div className="manage-sellers">
        <div className="access-denied">
          <h2>Access Denied</h2>
          <p>You do not have permission to manage sellers.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="manage-sellers">
      <div className="header-section">
        <div className="header-content">
          <h1>Seller Management</h1>
          <p>Approve or reject seller account applications</p>
        </div>
      </div>

      <div className="filters-section">
        <div className="search-box">
          <FiSearch />
          <input
            type="text"
            placeholder="Search by shop name or phone..."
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
            <option value="pending">Pending</option>
            <option value="approved">Approved</option>
            <option value="rejected">Rejected</option>
          </select>
        </div>

        {isSuperAdmin && (
          <div className="auto-approve-toggle">
            <span className="toggle-label">Auto-Approve New Sellers</span>
            <div className="toggle-switch">
              <input
                type="checkbox"
                id="auto-approve"
                checked={autoApprove}
                onChange={handleAutoApproveToggle}
                disabled={isUpdatingSettings}
              />
              <label className="slider" htmlFor="auto-approve"></label>
            </div>
            {isUpdatingSettings && <FiLoader className="spin-small" />}
          </div>
        )}
      </div>

      <div className="sellers-grid">
        {sellers.map((seller, index) => (
          <div
            key={seller.id}
            className="seller-card"
            ref={index === sellers.length - 1 ? lastSellerElementRef : null}
          >
            <div className="card-header">
              <div className="seller-info">
                <FiUser className="seller-icon" />
                <div>
                  <h3>{seller.shopName || 'Unnamed Shop'}</h3>
                  <div className="seller-details">
                    <span className="phone">
                      <FiPhone />
                      {seller.phone}
                    </span>
                  </div>
                </div>
              </div>
              <div className="status-badge">
                {getStatusIcon(seller.approvalStatus || 'pending')}
                <span>{getStatusText(seller.approvalStatus || 'pending')}</span>
              </div>
            </div>

            <div className="card-content">
              <div className="content-row">
                <span className="label">Created:</span>
                <span className="value">
                  {seller.createdAt?.toDate?.()?.toLocaleDateString() || 'N/A'}
                </span>
              </div>
              {seller.lastLogin && (
                <div className="content-row">
                  <span className="label">Last Login:</span>
                  <span className="value">
                    {seller.lastLogin?.toDate?.()?.toLocaleDateString() || 'Never'}
                  </span>
                </div>
              )}
            </div>

            <div className="card-actions">
              {seller.approvalStatus !== 'approved' && (
                <button
                  className="action-btn approve"
                  onClick={() => handleStatusUpdate(seller.id, 'approved')}
                  disabled={updatingStatusId === seller.id}
                >
                  {updatingStatusId === seller.id ? <FiLoader className="spin" /> : <FiCheckCircle />}
                </button>
              )}
              {seller.approvalStatus !== 'rejected' && (
                <button
                  className="action-btn reject"
                  onClick={() => handleStatusUpdate(seller.id, 'rejected')}
                  disabled={updatingStatusId === seller.id}
                >
                  {updatingStatusId === seller.id ? <FiLoader className="spin" /> : <FiXCircle />}
                </button>
              )}
              <button
                className="action-btn delete"
                onClick={() => handleDelete(seller.id)}
              >
                <FiTrash2 />
              </button>
            </div>
          </div>
        ))}

        {isLoading && (
          <div className="loading-card">
            <FiLoader className="spin" />
            <span>Loading sellers...</span>
          </div>
        )}

        {!isLoading && sellers.length === 0 && (
          <div className="empty-state">
            <FiUser className="empty-icon" />
            <h3>No sellers found</h3>
            <p>No seller accounts match your current filters.</p>
          </div>
        )}
      </div>
    </div>
  );
}

export default ManageSellers;