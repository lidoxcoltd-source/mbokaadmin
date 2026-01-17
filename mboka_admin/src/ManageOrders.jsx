import React, { useState, useEffect, useCallback, useRef } from 'react';
import { db } from './firebaseConfig';
import {
  collection,
  query,
  orderBy,
  where,
  onSnapshot,
  doc,
  updateDoc,
  serverTimestamp,
  deleteDoc,
  arrayUnion,
  Timestamp,
  getDoc, // ✅ IMPORTANT
} from 'firebase/firestore';
import { FiPackage, FiSearch, FiChevronDown, FiPhone, FiMessageSquare, FiMail } from 'react-icons/fi';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell } from 'recharts';
import './ManageOrders.css';

const ADMIN_ORDER_STATUSES = ['Order placed', 'Processing', 'Shipped', 'Delivered', 'Cancelled'];
const ADMIN_NEXT_STATUS = {
  'Order placed': 'Processing',
  'Processing': 'Shipped',
  'Shipped': 'Delivered',
  'Delivered': null,
  'Cancelled': null,
};

const STATUS_STYLES = {
  'Order placed': { icon: '📦', color: 'var(--color-warning)' },
  'Processing': { icon: '⚙️', color: 'var(--color-info)' },
  'Shipped': { icon: '🚚', color: 'var(--color-primary)' },
  'Delivered': { icon: '✅', color: 'var(--color-success)' },
  'Cancelled': { icon: '❌', color: 'var(--color-danger)' },
};

const useDebounce = (value, delay) => {
  const [debouncedValue, setDebouncedValue] = useState(value);
  useEffect(() => {
    const handler = setTimeout(() => setDebouncedValue(value), delay);
    return () => clearTimeout(handler);
  }, [value, delay]);
  return debouncedValue;
};

const StatCard = ({ title, value, icon, color, isLoading }) => (
  <div className="stat-card-order" style={{ '--stat-color': color }}>
    <div className="stat-card-order-icon">{icon}</div>
    <div className="stat-card-order-info">
      <p className="stat-card-order-title">{title}</p>
      <p className="stat-card-order-value">{isLoading ? '...' : value}</p>
    </div>
  </div>
);

/** ✅ Simple Modal for Seller details */
const SellerModal = ({ open, onClose, loading, seller, error }) => {
  if (!open) return null;

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h3>Seller Details</h3>
          <button className="modal-close" onClick={onClose}>✕</button>
        </div>

        <div className="modal-body">
          {loading && <p>Loading seller info...</p>}
          {!!error && <p style={{ color: 'red' }}>{error}</p>}

          {!loading && !error && seller && (
            <>
              <p><strong>Shop:</strong> {seller.shopName || 'N/A'}</p>

              <p className="contact-row">
                <strong>Phone:</strong> {seller.shopPhone || 'N/A'}
                {seller.shopPhone && (
                  <>
                    <a href={`tel:${seller.shopPhone}`} title="Call"><FiPhone /></a>
                    <a href={`https://wa.me/${seller.shopPhone}`} target="_blank" rel="noopener noreferrer" title="WhatsApp">
                      <FiMessageSquare />
                    </a>
                  </>
                )}
              </p>

              <p><strong>Location:</strong> {seller.location || 'N/A'}</p>
            </>
          )}

          {!loading && !error && !seller && <p>Seller information not available.</p>}
        </div>
      </div>
    </div>
  );
};

const OrderCard = ({ order, selectable = false, selected = false, onToggleSelect }) => {
  const [isExpanded, setIsExpanded] = useState(false);
  const { icon, color } = STATUS_STYLES[order.status] || { icon: '❓', color: '#9E9E9E' };

  // ✅ modal states
  const [sellerModalOpen, setSellerModalOpen] = useState(false);
  const [sellerModalLoading, setSellerModalLoading] = useState(false);
  const [sellerModalError, setSellerModalError] = useState('');
  const [sellerModalData, setSellerModalData] = useState(null);

  // ✅ fetch seller info from products/{item_id}
  const openSellerDialogForItem = async (item) => {
    const productId = item?.item_id || item?.productId; // supports both keys

    setSellerModalOpen(true);
    setSellerModalLoading(true);
    setSellerModalError('');
    setSellerModalData(null);

    if (!productId) {
      setSellerModalLoading(false);
      setSellerModalError('No item_id/productId found on this order item.');
      return;
    }

    try {
      const productRef = doc(db, 'products', productId);
      const snap = await getDoc(productRef);

      if (!snap.exists()) {
        setSellerModalError(`Product not found for id: ${productId}`);
        return;
      }

      const productData = snap.data();

      setSellerModalData({
        shopName: productData.shopName || productData.shop_name || 'N/A',
        shopPhone: productData.shopPhone || productData.shop_phone || 'N/A',
        location: productData.location || productData.shopLocation || 'N/A',
      });
    } catch (e) {
      console.error('Failed to fetch product seller info:', e);
      setSellerModalError(e?.message || 'Failed to fetch seller info');
    } finally {
      setSellerModalLoading(false);
    }
  };

  const handleAdvanceStatus = async () => {
    const nextStatus = ADMIN_NEXT_STATUS[order.status];
    if (!nextStatus) return;
    if (!window.confirm(`Move this order to "${nextStatus}"?`)) return;

    const newEvent = {
      status: nextStatus,
      timestamp: Timestamp.now(),
      userId: 'admin',
      note: 'Status updated by admin',
    };

    try {
      await updateDoc(doc(db, 'order_tracking', order.id), {
        status: nextStatus,
        updatedAt: serverTimestamp(),
        trackingEvents: arrayUnion(newEvent),
      });
    } catch (error) {
      console.error("Failed to advance status:", error);
      alert(`Failed to update order status: ${error?.message || 'Unknown error'}`);
    }
  };

  const handleCancelOrder = async () => {
    if (order.status === 'Delivered' || order.status === 'Cancelled') {
      alert('This order can no longer be cancelled.');
      return;
    }
    if (!window.confirm('Are you sure you want to cancel this order? This cannot be undone.')) return;

    const newEvent = {
      status: 'Cancelled',
      timestamp: Timestamp.now(),
      userId: 'admin',
      note: 'Order cancelled by admin',
    };

    try {
      await updateDoc(doc(db, 'order_tracking', order.id), {
        status: 'Cancelled',
        updatedAt: serverTimestamp(),
        trackingEvents: arrayUnion(newEvent),
      });
    } catch (error) {
      console.error("Failed to cancel order:", error);
      alert(`Failed to cancel order: ${error?.message || 'Unknown error'}`);
    }
  };

  const handleDeleteOrder = async () => {
    if (!(order.status === 'Delivered' || order.status === 'Cancelled')) return;
    if (!window.confirm('This will permanently delete this order. Continue?')) return;
    try {
      await deleteDoc(doc(db, 'order_tracking', order.id));
    } catch (error) {
      console.error('Failed to delete order:', error);
      alert('Failed to delete order.');
    }
  };

  return (
    <div className="order-card">
      <div className="order-card-header" onClick={() => setIsExpanded(!isExpanded)}>
        {selectable && (
          <input
            type="checkbox"
            checked={selected}
            onClick={(e) => e.stopPropagation()}
            onChange={(e) => {
              e.stopPropagation();
              onToggleSelect?.(order.id, e.target.checked);
            }}
            title="Select order"
            style={{ marginRight: 10 }}
          />
        )}

        <div className="order-card-icon" style={{ backgroundColor: `${color}20` }}>
          {order.items?.[0]?.imageUrl ? (
            <img
              src={order.items[0].variantImage || order.items[0].imageUrl}
              alt="product"
              className="order-item-image"
            />
          ) : (
            <span>{icon}</span>
          )}
        </div>

        <div className="order-card-summary">
          <div className="order-id">Order #{order.orderId || order.id}</div>
          <div className="order-amount">
            {new Intl.NumberFormat('en-US', { style: 'currency', currency: 'TZS' }).format(order.amount || 0)}
          </div>
          <div className="order-date">
            Placed: {order.createdAt ? new Intl.DateTimeFormat().format(order.createdAt.toDate()) : 'N/A'}
          </div>
        </div>

        <div className="order-card-status" style={{ backgroundColor: `${color}30`, color }}>
          {order.status}
        </div>

        <FiChevronDown className={`order-expand-icon ${isExpanded ? 'expanded' : ''}`} />
      </div>

      {isExpanded && (
        <div className="order-card-details">
          <div className="detail-section">
            <h4>Taarifa za Mteja</h4>
            <p><strong>Name:</strong> {order.buyer_name || 'N/A'}</p>

            <p className="contact-row">
              <strong>Phone:</strong> {order.buyerPhone || 'N/A'}
              {order.buyerPhone && (
                <>
                  <a href={`tel:${order.buyerPhone}`} title="Call"><FiPhone /></a>
                  <a href={`https://wa.me/${order.buyerPhone}`} target="_blank" rel="noopener noreferrer" title="WhatsApp">
                    <FiMessageSquare />
                  </a>
                  <a href={`sms:${order.buyerPhone}`} title="SMS"><FiMail /></a>
                </>
              )}
            </p>

            <p><strong>Address:</strong> {`${order.address?.street || ''}, ${order.address?.city || ''}`}</p>

             {/* Payment Type and Gift Note */}
             <p><strong>Payment Type:</strong> {order.paymentType ? (order.paymentType === 'gift' ? 'Gift' : 'Normal') : 'N/A'}</p>
             {order.gift_note && (
               <p><strong>Gift Note:</strong> {order.gift_note}</p>
             )}
          </div>

          <div className="detail-section">
            <h4>Items</h4>

            {order.items?.map((item, index) => (
              <div key={index} className="order-item">
                <img
                  src={item.variantImage || item.imageUrl || 'https://via.placeholder.com/40'}
                  alt={item.item_name}
                  className="order-item-image-sm"
                />

                <div className="order-item-info">
                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10 }}>
                    <div>
                      <div>{item.item_name} (Qty: {item.quantity || 1})</div>
                      <small>
                        {Object.entries(item.variants || {}).map(([k, v]) => `${k}: ${v}`).join(', ')}
                      </small>

                      <div style={{ marginTop: 4, fontSize: 12, opacity: 0.8 }}>
                        <strong>Item ID:</strong> {item.item_id || item.productId || 'N/A'}
                      </div>
                    </div>

                    <button
                      className="btn-secondary"
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        openSellerDialogForItem(item);
                      }}
                      style={{ height: 34, whiteSpace: 'nowrap' }}
                    >
                      View Seller
                    </button>
                  </div>
                </div>

                <div className="order-item-price">
                  {new Intl.NumberFormat('en-US', { style: 'currency', currency: 'TZS' }).format(item.price || 0)}
                </div>
              </div>
            ))}
          </div>

          <div className="order-card-actions">
            {ADMIN_NEXT_STATUS[order.status] && (
              <button className="btn-primary" onClick={handleAdvanceStatus}>
                Mark as "{ADMIN_NEXT_STATUS[order.status]}"
              </button>
            )}

            {order.status !== 'Cancelled' && order.status !== 'Delivered' && (
              <button className="btn-danger" onClick={handleCancelOrder}>
                Cancel Order
              </button>
            )}

            {(order.status === 'Delivered' || order.status === 'Cancelled') && (
              <button className="btn-danger" onClick={handleDeleteOrder} title="Delete this completed order">
                Delete Order
              </button>
            )}
          </div>
        </div>
      )}

      {/* ✅ Modal render */}
      <SellerModal
        open={sellerModalOpen}
        onClose={() => setSellerModalOpen(false)}
        loading={sellerModalLoading}
        seller={sellerModalData}
        error={sellerModalError}
      />
    </div>
  );
};

const OrderListTab = ({ status, searchTerm, sortOption }) => {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedIds, setSelectedIds] = useState(new Set());
  const selectAllRef = useRef(null);

  useEffect(() => {
    const q = query(
      collection(db, 'order_tracking'),
      where('status', '==', status),
      orderBy(sortOption.field, sortOption.direction)
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      let fetchedOrders = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));

      if (searchTerm) {
        const term = searchTerm.toLowerCase();
        fetchedOrders = fetchedOrders.filter(order => {
          const orderId = (order.orderId || order.id).toLowerCase();
          const buyerName = (order.buyer_name || '').toLowerCase();
          const buyerPhone = (order.buyerPhone || '').toLowerCase();
          return orderId.includes(term) || buyerName.includes(term) || buyerPhone.includes(term);
        });
      }

      setOrders(fetchedOrders);

      setSelectedIds(prev => {
        const next = new Set();
        const visible = new Set(fetchedOrders.map(o => o.id));
        prev.forEach(id => { if (visible.has(id)) next.add(id); });
        return next;
      });

      setLoading(false);
    }, (error) => {
      console.error("Error fetching orders:", error);
      setLoading(false);
    });

    return () => unsubscribe();
  }, [status, searchTerm, sortOption]);

  useEffect(() => {
    if (!selectAllRef.current) return;
    const all = orders.length;
    const sel = selectedIds.size;
    selectAllRef.current.indeterminate = sel > 0 && sel < all;
  }, [orders.length, selectedIds.size]);

  if (loading) return <div className="loading-state">Loading orders...</div>;

  if (orders.length === 0) {
    return (
      <div className="empty-state">
        <h3>No {status} Orders</h3>
        <p>{searchTerm ? `No orders matched "${searchTerm}"` : 'New orders with this status will appear here.'}</p>
      </div>
    );
  }

  const isCompletedTab = status === 'Delivered' || status === 'Cancelled';

  const handleBulkDeleteAll = async () => {
    if (!isCompletedTab) return;
    if (!window.confirm(`Delete all ${status} orders currently listed (${orders.length})? This cannot be undone.`)) return;
    try {
      for (const o of orders) {
        await deleteDoc(doc(db, 'order_tracking', o.id));
      }
    } catch (e) {
      console.error('Bulk delete failed:', e);
      alert('Some deletions may have failed. Check console for details.');
    }
  };

  const toggleSelect = (id, checked) => {
    setSelectedIds(prev => {
      const next = new Set(prev);
      if (checked) next.add(id); else next.delete(id);
      return next;
    });
  };

  const selectAllVisible = () => {
    setSelectedIds(new Set(orders.map(o => o.id)));
  };

  const clearSelection = () => setSelectedIds(new Set());

  const handleDeleteSelected = async () => {
    if (selectedIds.size === 0) return;
    if (!isCompletedTab) {
      alert('Only Delivered or Cancelled orders can be deleted.');
      return;
    }
    const count = selectedIds.size;
    if (!window.confirm(`Delete ${count} selected ${status} order${count > 1 ? 's' : ''}? This cannot be undone.`)) return;
    try {
      const ids = Array.from(selectedIds);
      await Promise.all(ids.map(id => deleteDoc(doc(db, 'order_tracking', id))));
      setSelectedIds(new Set());
    } catch (e) {
      console.error('Delete selected failed:', e);
      alert('Some deletions may have failed. Check console for details.');
    }
  };

  return (
    <div className="order-list">
      {(orders.length > 0) && (
        <div className="list-bulk-actions" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginBottom: 8 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <input
              type="checkbox"
              ref={selectAllRef}
              checked={orders.length > 0 && selectedIds.size === orders.length}
              onChange={() => {
                if (selectedIds.size === orders.length) clearSelection(); else selectAllVisible();
              }}
              title="Select all"
            />
            <span style={{ fontSize: 14 }}>
              {selectedIds.size > 0 ? `${selectedIds.size} selected` : 'Select orders'}
            </span>
            {selectedIds.size > 0 && (
              <button className="btn-secondary" onClick={clearSelection}>Clear</button>
            )}
          </div>

          <div style={{ display: 'flex', gap: 8 }}>
            <button
              className="btn-danger"
              disabled={selectedIds.size === 0 || !isCompletedTab}
              title={
                selectedIds.size === 0
                  ? 'Select orders to delete'
                  : (!isCompletedTab ? 'Only Delivered or Cancelled orders can be deleted' : 'Delete selected orders')
              }
              onClick={handleDeleteSelected}
            >
              Delete Selected
            </button>

            {isCompletedTab && (
              <button className="btn-danger" onClick={handleBulkDeleteAll}>
                Delete All {status} ({orders.length})
              </button>
            )}
          </div>
        </div>
      )}

      {orders.map(order => (
        <OrderCard
          key={order.id}
          order={order}
          selectable={true}
          selected={selectedIds.has(order.id)}
          onToggleSelect={toggleSelect}
        />
      ))}
    </div>
  );
};

const SORT_OPTIONS = [
  { label: 'Newest First', field: 'createdAt', direction: 'desc' },
  { label: 'Oldest First', field: 'createdAt', direction: 'asc' },
  { label: 'Amount: High to Low', field: 'amount', direction: 'desc' },
  { label: 'Amount: Low to High', field: 'amount', direction: 'asc' },
];

const DATE_RANGES = [
  { label: 'Today', days: 1 },
  { label: 'Last 7 Days', days: 7 },
  { label: 'Last 30 Days', days: 30 },
];

function ManageOrders() {
  const [activeTab, setActiveTab] = useState(ADMIN_ORDER_STATUSES[0]);
  const [statusCounts, setStatusCounts] = useState({});
  const [searchTerm, setSearchTerm] = useState('');
  const [sortOption, setSortOption] = useState(SORT_OPTIONS[0]);
  const [dateRange, setDateRange] = useState(DATE_RANGES[1]);
  const [dashboardStats, setDashboardStats] = useState({ totalSales: 0, totalOrders: 0 });
  const [dailySales, setDailySales] = useState([]);
  const [loadingStats, setLoadingStats] = useState(true);

  const debouncedSearchTerm = useDebounce(searchTerm, 500);

  useEffect(() => {
    const unsubscribes = ADMIN_ORDER_STATUSES.map(status => {
      const q = query(collection(db, 'order_tracking'), where('status', '==', status));
      return onSnapshot(q, snapshot => {
        setStatusCounts(prev => ({ ...prev, [status]: snapshot.size }));
      });
    });
    return () => unsubscribes.forEach(unsub => unsub());
  }, []);

  const fetchDashboardData = useCallback(async (range) => {
    setLoadingStats(true);
    const now = new Date();
    const startDate = new Date(now.getFullYear(), now.getMonth(), now.getDate() - range.days + 1);

    const q = query(collection(db, 'order_tracking'), where('createdAt', '>=', startDate));

    const unsubscribe = onSnapshot(q, (snapshot) => {
      let newTotalSales = 0;
      let newTotalOrders = 0;

      const newDailySales = Array(range.days).fill(0).map((_, i) => {
        const d = new Date(startDate);
        d.setDate(d.getDate() + i);
        return { date: d.toLocaleDateString('en-US', { weekday: 'short' }), sales: 0 };
      });

      snapshot.docs.forEach(docSnap => {
        const data = docSnap.data();
        if (data.status === 'Cancelled') return;

        const amount = data.amount || 0;
        newTotalSales += amount;
        newTotalOrders++;

        if (data.createdAt) {
          const orderDate = data.createdAt.toDate();
          const dayIndex = Math.floor((orderDate - startDate) / (1000 * 60 * 60 * 24));
          if (dayIndex >= 0 && dayIndex < range.days) {
            newDailySales[dayIndex].sales += amount;
          }
        }
      });

      setDashboardStats({ totalSales: newTotalSales, totalOrders: newTotalOrders });
      setDailySales(newDailySales);
      setLoadingStats(false);
    }, (error) => {
      console.error("Error fetching dashboard data:", error);
      setLoadingStats(false);
    });

    return unsubscribe;
  }, []);

  useEffect(() => {
    const unsubscribe = fetchDashboardData(dateRange);
    return () => unsubscribe;
  }, [dateRange, fetchDashboardData]);

  const avgOrderValue = dashboardStats.totalOrders > 0 ? dashboardStats.totalSales / dashboardStats.totalOrders : 0;
  const moneyFormatter = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'TZS', maximumFractionDigits: 0 });

  return (
    <div className="manage-orders-page">
      <header className="page-header">
        <h1><FiPackage /> Order Management</h1>
      </header>

      <div className="dashboard-section">
        <div className="dashboard-header">
          <h2>Dashboard</h2>
          <select
            value={dateRange.label}
            onChange={(e) => setDateRange(DATE_RANGES.find(r => r.label === e.target.value))}
          >
            {DATE_RANGES.map(r => <option key={r.label} value={r.label}>{r.label}</option>)}
          </select>
        </div>

        <div className="stats-grid">
          <StatCard
            title="Total Sales"
            value={moneyFormatter.format(dashboardStats.totalSales)}
            icon="💰"
            color="var(--color-success)"
            isLoading={loadingStats}
          />
          <StatCard
            title="Total Orders"
            value={dashboardStats.totalOrders}
            icon="🛒"
            color="var(--color-info)"
            isLoading={loadingStats}
          />
          <StatCard
            title="New Orders"
            value={statusCounts['Order placed'] || 0}
            icon="✨"
            color="var(--color-warning)"
            isLoading={statusCounts['Order placed'] === undefined}
          />
          <StatCard
            title="Avg. Order Value"
            value={moneyFormatter.format(avgOrderValue)}
            icon="📊"
            color="var(--color-secondary)"
            isLoading={loadingStats}
          />
        </div>

        <div className="sales-chart-container">
          <h3>Sales Over Time</h3>
          <ResponsiveContainer width="100%" height={250}>
            <BarChart data={dailySales} margin={{ top: 5, right: 20, left: -10, bottom: 5 }}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} />
              <XAxis dataKey="date" tick={{ fontSize: 12 }} />
              <YAxis tickFormatter={(val) => `${(val / 1000)}k`} tick={{ fontSize: 12 }} allowDecimals={false} />
              <Tooltip
                cursor={{ fill: 'rgba(238, 242, 255, 0.6)' }}
                formatter={(value) => moneyFormatter.format(value)}
              />
              <Bar dataKey="sales" name="Sales" radius={[4, 4, 0, 0]}>
                {dailySales.map((entry, index) => (
                  <Cell key={`cell-${index}`} fill={index % 2 === 0 ? 'var(--color-primary)' : 'var(--color-secondary)'} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="order-list-section">
        <div className="list-controls">
          <div className="search-bar">
            <FiSearch className="search-icon" />
            <input
              type="text"
              placeholder="Search by Order ID, Customer Name..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>

          <div className="sort-control">
            <label>Sort by:</label>
            <select
              value={sortOption.label}
              onChange={(e) => setSortOption(SORT_OPTIONS.find(o => o.label === e.target.value))}
            >
              {SORT_OPTIONS.map(opt => <option key={opt.label} value={opt.label}>{opt.label}</option>)}
            </select>
          </div>
        </div>

        <div className="tabs">
          {ADMIN_ORDER_STATUSES.map(status => (
            <button
              key={status}
              className={`tab-item ${activeTab === status ? 'active' : ''}`}
              onClick={() => setActiveTab(status)}
            >
              {status}
              <span className="tab-count">{statusCounts[status] ?? '...'}</span>
            </button>
          ))}
        </div>

        <div className="tab-content">
          <OrderListTab
            key={activeTab}
            status={activeTab}
            searchTerm={debouncedSearchTerm}
            sortOption={sortOption}
          />
        </div>
      </div>
    </div>
  );
}

export default ManageOrders;
