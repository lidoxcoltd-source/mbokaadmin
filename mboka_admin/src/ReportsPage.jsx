import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { formatNumber } from './utils/formatters';
import { db } from './firebaseConfig';
import { collection, query, orderBy, onSnapshot, Timestamp } from 'firebase/firestore';
import {
  FiTrendingUp,
  FiDollarSign,
  FiShoppingCart,
  FiUsers,
  FiPackage,
  FiBarChart2,
  FiCalendar,
  FiDownload,
  FiFilter
} from 'react-icons/fi';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  LineChart,
  Line,
  PieChart,
  Pie,
  Cell,
  Area,
  AreaChart
} from 'recharts';
import './ReportsPage.css';

const ReportsPage = () => {
  const [orders, setOrders] = useState([]);
  const [products, setProducts] = useState([]);
  const [users, setUsers] = useState([]);
  const [auctions, setAuctions] = useState([]);
  const [withdrawals, setWithdrawals] = useState([]);
  const [loading, setLoading] = useState(true);
  const [dateRange, setDateRange] = useState('30d');
  const [activeTab, setActiveTab] = useState('overview');

  useEffect(() => {
    const unsubscribeOrders = onSnapshot(
      query(collection(db, 'orders'), orderBy('created_at', 'desc')),
      (snapshot) => setOrders(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }))),
      (error) => console.error('Error fetching orders:', error)
    );

    const unsubscribeProducts = onSnapshot(
      query(collection(db, 'products'), orderBy('createdAt', 'desc')),
      (snapshot) => setProducts(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }))),
      (error) => console.error('Error fetching products:', error)
    );

    const unsubscribeUsers = onSnapshot(
      collection(db, 'users'),
      (snapshot) => setUsers(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }))),
      (error) => console.error('Error fetching users:', error)
    );

    const unsubscribeAuctions = onSnapshot(
      query(collection(db, 'auctions'), orderBy('createdAt', 'desc')),
      (snapshot) => setAuctions(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }))),
      (error) => console.error('Error fetching auctions:', error)
    );

    const unsubscribeWithdrawals = onSnapshot(
      query(collection(db, 'withdrawals'), orderBy('created_at', 'desc')),
      (snapshot) => setWithdrawals(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }))),
      (error) => console.error('Error fetching withdrawals:', error)
    );

    Promise.all([
      unsubscribeOrders,
      unsubscribeProducts,
      unsubscribeUsers,
      unsubscribeAuctions,
      unsubscribeWithdrawals
    ]).then(() => setLoading(false));

    return () => {
      unsubscribeOrders();
      unsubscribeProducts();
      unsubscribeUsers();
      unsubscribeAuctions();
      unsubscribeWithdrawals();
    };
  }, []);

  const getDateRange = useCallback(() => {
    const now = new Date();
    const days = dateRange === '7d' ? 7 : dateRange === '30d' ? 30 : dateRange === '90d' ? 90 : 365;
    return new Date(now.getTime() - days * 24 * 60 * 60 * 1000);
  }, [dateRange]);

  const filteredOrders = useMemo(() => {
    const startDate = getDateRange();
    return orders.filter(order => {
      const orderDate = order.created_at?.toDate?.() || order.created_at?.seconds ? new Date(order.created_at.seconds * 1000) : new Date(order.created_at);
      return orderDate >= startDate;
    });
  }, [orders, getDateRange]);

  const filteredAuctions = useMemo(() => {
    const startDate = getDateRange();
    return auctions.filter(auction => {
      const auctionDate = auction.createdAt?.toDate?.() || auction.createdAt?.seconds ? new Date(auction.createdAt.seconds * 1000) : new Date(auction.createdAt);
      return auctionDate >= startDate;
    });
  }, [auctions, getDateRange]);

  // Sales Analytics
  const salesData = useMemo(() => {
    const dailySales = {};
    filteredOrders.forEach(order => {
      if (order.status !== 'Cancelled') {
        const date = order.created_at?.toDate?.() || order.created_at?.seconds ? new Date(order.created_at.seconds * 1000) : new Date(order.created_at);
        const dateKey = date.toISOString().split('T')[0];
        dailySales[dateKey] = (dailySales[dateKey] || 0) + (order.total_amount || 0);
      }
    });

    return Object.entries(dailySales)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([date, amount]) => ({
        date: new Date(date).toLocaleDateString(),
        sales: amount,
        orders: filteredOrders.filter(order => {
          const orderDate = order.created_at?.toDate?.() || order.created_at?.seconds ? new Date(order.created_at.seconds * 1000) : new Date(order.created_at);
          return orderDate.toISOString().split('T')[0] === date && order.status !== 'Cancelled';
        }).length
      }));
  }, [filteredOrders]);

  // Order Status Distribution
  const orderStatusData = useMemo(() => {
    const statusCounts = {};
    filteredOrders.forEach(order => {
      const status = order.status || 'Unknown';
      statusCounts[status] = (statusCounts[status] || 0) + 1;
    });

    const colors = {
      'Delivered': '#28a745',
      'Shipped': '#007bff',
      'Processing': '#17a2b8',
      'Order placed': '#ffc107',
      'Cancelled': '#dc3545'
    };

    return Object.entries(statusCounts).map(([status, count]) => ({
      name: status,
      value: count,
      color: colors[status] || '#6c757d'
    }));
  }, [filteredOrders]);

  // Top Products
  const topProductsData = useMemo(() => {
    const productSales = {};
    filteredOrders.forEach(order => {
      if (order.items) {
        order.items.forEach(item => {
          const productId = item.product_id;
          const quantity = item.quantity || 1;
          const price = item.price || 0;
          if (productId) {
            productSales[productId] = productSales[productId] || { quantity: 0, revenue: 0 };
            productSales[productId].quantity += quantity;
            productSales[productId].revenue += price * quantity;
          }
        });
      }
    });

    // If there are sales data, show top products by revenue
    if (Object.keys(productSales).length > 0) {
      return Object.entries(productSales)
        .map(([productId, data]) => {
          const product = products.find(p => p.id === productId);
          return {
            name: product?.name || `Product ${productId.substring(0, 8)}`,
            quantity: data.quantity,
            revenue: data.revenue
          };
        })
        .sort((a, b) => b.revenue - a.revenue)
        .slice(0, 10);
    }

    // If no sales data, show available products
    return products.slice(0, 10).map(product => ({
      name: product.name || `Product ${product.id.substring(0, 8)}`,
      quantity: 0,
      revenue: 0
    }));
  }, [filteredOrders, products]);

  // Revenue Metrics
  const revenueMetrics = useMemo(() => {
    const totalRevenue = filteredOrders
      .filter(order => order.status !== 'Cancelled')
      .reduce((sum, order) => sum + (order.total_amount || 0), 0);

    const totalOrders = filteredOrders.filter(order => order.status !== 'Cancelled').length;
    const avgOrderValue = totalOrders > 0 ? totalRevenue / totalOrders : 0;

    const completedOrders = filteredOrders.filter(order => order.status === 'Delivered').length;
    const completionRate = filteredOrders.length > 0 ? (completedOrders / filteredOrders.length) * 100 : 0;

    return {
      totalRevenue,
      totalOrders,
      avgOrderValue,
      completionRate
    };
  }, [filteredOrders]);

  // Auction Performance
  const auctionMetrics = useMemo(() => {
    const totalAuctions = filteredAuctions.length;
    const activeAuctions = filteredAuctions.filter(a => a.status === 'active').length;
    const completedAuctions = filteredAuctions.filter(a => a.status === 'completed').length;

    const totalBids = filteredAuctions.reduce((sum, auction) => sum + (auction.bids?.length || 0), 0);
    const avgBidsPerAuction = totalAuctions > 0 ? totalBids / totalAuctions : 0;

    return {
      totalAuctions,
      activeAuctions,
      completedAuctions,
      totalBids,
      avgBidsPerAuction
    };
  }, [filteredAuctions]);

  // Customer Analytics
  const customerMetrics = useMemo(() => {
    const totalCustomers = users.length;

    // For now, consider users active if they have logged in within 30 days
    const activeCustomers = users.filter(user => {
      const lastLogin = user.lastLoginAt?.toDate?.() || user.lastLoginAt?.seconds ? new Date(user.lastLoginAt.seconds * 1000) : new Date(user.updatedAt?.seconds ? user.updatedAt.seconds * 1000 : Date.now());
      const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
      return lastLogin > thirtyDaysAgo;
    }).length;

    const newCustomers = users.filter(user => {
      const userDate = user.createdAt?.toDate?.() || user.createdAt?.seconds ? new Date(user.createdAt.seconds * 1000) : new Date(user.updatedAt?.seconds ? user.updatedAt.seconds * 1000 : Date.now());
      return userDate >= getDateRange();
    }).length;

    return {
      totalCustomers,
      activeCustomers,
      newCustomers
    };
  }, [users, getDateRange]);

  // Reward System Analytics
  const rewardMetrics = useMemo(() => {
    const totalWithdrawals = filteredOrders.reduce((sum, order) => {
      return sum + (order.points_used || 0);
    }, 0);

    const totalDeposits = withdrawals
      .filter(w => {
        const withdrawalDate = w.created_at?.toDate?.() || w.created_at?.seconds ? new Date(w.created_at.seconds * 1000) : new Date(w.created_at);
        return withdrawalDate >= getDateRange();
      })
      .filter(w => w.status === 'approved')
      .reduce((sum, w) => sum + (w.points || 0), 0);

    const pendingWithdrawals = withdrawals.filter(w => w.status === 'pending').length;

    return {
      totalWithdrawals,
      totalDeposits,
      pendingWithdrawals
    };
  }, [filteredOrders, withdrawals, getDateRange]);

  const exportData = () => {
    const data = {
      dateRange,
      revenueMetrics,
      auctionMetrics,
      customerMetrics,
      rewardMetrics,
      salesData,
      orderStatusData,
      topProductsData
    };

    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `reports-${dateRange}-${new Date().toISOString().split('T')[0]}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  if (loading) {
    return (
      <div className="reports-page">
        <div className="loading-state">
          <FiBarChart2 size={48} />
          <h3>Loading Reports...</h3>
        </div>
      </div>
    );
  }

  return (
    <div className="reports-page">
      <div className="reports-header">
        <div className="header-content">
          <h1>Reports & Analytics</h1>
          <p>Comprehensive insights into your business performance</p>
        </div>
        <div className="header-actions">
          <div className="date-filter">
            <FiCalendar />
            <select value={dateRange} onChange={(e) => setDateRange(e.target.value)}>
              <option value="7d">Last 7 days</option>
              <option value="30d">Last 30 days</option>
              <option value="90d">Last 90 days</option>
              <option value="365d">Last year</option>
            </select>
          </div>
          <button className="btn btn-primary" onClick={exportData}>
            <FiDownload />
            Export Data
          </button>
        </div>
      </div>

      <div className="reports-tabs">
        {[
          { id: 'overview', label: 'Overview', icon: <FiBarChart2 /> },
          { id: 'sales', label: 'Sales', icon: <FiDollarSign /> },
          { id: 'orders', label: 'Orders', icon: <FiShoppingCart /> },
          { id: 'products', label: 'Products', icon: <FiPackage /> },
          { id: 'customers', label: 'Customers', icon: <FiUsers /> },
          { id: 'auctions', label: 'Auctions', icon: <FiTrendingUp /> }
        ].map(tab => (
          <button
            key={tab.id}
            className={`tab-btn ${activeTab === tab.id ? 'active' : ''}`}
            onClick={() => setActiveTab(tab.id)}
          >
            {tab.icon}
            {tab.label}
          </button>
        ))}
      </div>

      <div className="reports-content">
        {activeTab === 'overview' && (
          <div className="overview-section">
            <div className="metrics-grid">
              <div className="metric-card">
                <div className="metric-icon">
                  <FiUsers />
                </div>
                <div className="metric-content">
                  <h3>Total Customers</h3>
                  <p className="metric-value">{customerMetrics.totalCustomers}</p>
                  <span className="metric-change positive">+{customerMetrics.newCustomers} new</span>
                </div>
              </div>

              <div className="metric-card">
                <div className="metric-icon">
                  <FiPackage />
                </div>
                <div className="metric-content">
                  <h3>Total Products</h3>
                  <p className="metric-value">{products.length}</p>
                  <span className="metric-change positive">Active</span>
                </div>
              </div>

              <div className="metric-card">
                <div className="metric-icon">
                  <FiTrendingUp />
                </div>
                <div className="metric-content">
                  <h3>Active Auctions</h3>
                  <p className="metric-value">{auctionMetrics.activeAuctions}</p>
                  <span className="metric-change positive">of {auctionMetrics.totalAuctions} total</span>
                </div>
              </div>

              <div className="metric-card">
                <div className="metric-icon">
                  <FiDollarSign />
                </div>
                <div className="metric-content">
                  <h3>Total Revenue</h3>
                  <p className="metric-value">Tsh {formatNumber(revenueMetrics.totalRevenue)}</p>
                  <span className="metric-change positive">Ready for orders</span>
                </div>
              </div>
            </div>

            <div className="charts-grid">
              <div className="chart-card">
                <h3>Sales Trend</h3>
                <ResponsiveContainer width="100%" height={300}>
                  <AreaChart data={salesData}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="date" />
                    <YAxis />
                    <Tooltip formatter={(value) => [`Tsh ${formatNumber(value)}`, 'Sales']} />
                    <Area type="monotone" dataKey="sales" stroke="#007bff" fill="#007bff" fillOpacity={0.1} />
                  </AreaChart>
                </ResponsiveContainer>
              </div>

              <div className="chart-card">
                <h3>Order Status Distribution</h3>
                <ResponsiveContainer width="100%" height={300}>
                  <PieChart>
                    <Pie
                      data={orderStatusData}
                      cx="50%"
                      cy="50%"
                      outerRadius={80}
                      dataKey="value"
                      label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}
                    >
                      {orderStatusData.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'sales' && (
          <div className="sales-section">
            <div className="section-header">
              <h2>Sales Analytics</h2>
              <p>Detailed sales performance and trends</p>
            </div>

            <div className="sales-metrics">
              <div className="metric-item">
                <span className="metric-label">Total Revenue</span>
                <span className="metric-value">Tsh {formatNumber(revenueMetrics.totalRevenue)}</span>
              </div>
              <div className="metric-item">
                <span className="metric-label">Average Order Value</span>
                <span className="metric-value">Tsh {formatNumber(revenueMetrics.avgOrderValue)}</span>
              </div>
              <div className="metric-item">
                <span className="metric-label">Order Completion Rate</span>
                <span className="metric-value">{revenueMetrics.completionRate.toFixed(1)}%</span>
              </div>
            </div>

            <div className="chart-container">
              <h3>Daily Sales Trend</h3>
              {salesData.length > 0 ? (
                <ResponsiveContainer width="100%" height={400}>
                  <LineChart data={salesData}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="date" />
                    <YAxis />
                    <Tooltip formatter={(value) => [`Tsh ${formatNumber(value)}`, 'Sales']} />
                    <Line type="monotone" dataKey="sales" stroke="#28a745" strokeWidth={3} />
                  </LineChart>
                </ResponsiveContainer>
              ) : (
                <div style={{ height: '400px', display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#f8f9fa', borderRadius: '8px' }}>
                  <div style={{ textAlign: 'center', color: '#6c757d' }}>
                    <FiBarChart2 size={48} style={{ marginBottom: '16px', opacity: 0.5 }} />
                    <h4>No Sales Data Yet</h4>
                    <p>Sales data will appear here once orders are placed</p>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {activeTab === 'orders' && (
          <div className="orders-section">
            <div className="section-header">
              <h2>Order Analytics</h2>
              <p>Order status and performance insights</p>
            </div>

            <div className="status-overview">
              {orderStatusData.length > 0 ? (
                orderStatusData.map(status => (
                  <div key={status.name} className="status-item">
                    <div className="status-indicator" style={{ backgroundColor: status.color }}></div>
                    <div className="status-info">
                      <span className="status-name">{status.name}</span>
                      <span className="status-count">{status.value} orders</span>
                    </div>
                  </div>
                ))
              ) : (
                <div style={{ textAlign: 'center', padding: '40px', color: '#6c757d' }}>
                  <FiShoppingCart size={48} style={{ marginBottom: '16px', opacity: 0.5 }} />
                  <h4>No Orders Yet</h4>
                  <p>Order status distribution will appear here once orders are placed</p>
                </div>
              )}
            </div>

            <div className="chart-container">
              <h3>Order Status Distribution</h3>
              {orderStatusData.length > 0 ? (
                <ResponsiveContainer width="100%" height={400}>
                  <BarChart data={orderStatusData}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="name" />
                    <YAxis />
                    <Tooltip />
                    <Bar dataKey="value" fill="#007bff" />
                  </BarChart>
                </ResponsiveContainer>
              ) : (
                <div style={{ height: '400px', display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#f8f9fa', borderRadius: '8px' }}>
                  <div style={{ textAlign: 'center', color: '#6c757d' }}>
                    <FiBarChart2 size={48} style={{ marginBottom: '16px', opacity: 0.5 }} />
                    <h4>No Order Data Yet</h4>
                    <p>Order analytics will appear here once orders are placed</p>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {activeTab === 'products' && (
          <div className="products-section">
            <div className="section-header">
              <h2>Product Performance</h2>
              <p>Top performing products by revenue and quantity</p>
            </div>

            <div className="products-table">
              <div className="table-header">
                <span>Product Name</span>
                <span>Units Sold</span>
                <span>Revenue</span>
              </div>
              {topProductsData.map((product, index) => (
                <div key={index} className="table-row">
                  <span className="product-name">{product.name}</span>
                  <span className="product-quantity">{product.quantity}</span>
                  <span className="product-revenue">Tsh {formatNumber(product.revenue)}</span>
                </div>
              ))}
            </div>

            <div className="chart-container">
              <h3>Top Products by Revenue</h3>
              <ResponsiveContainer width="100%" height={400}>
                <BarChart data={topProductsData.slice(0, 5)} layout="horizontal">
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis type="number" />
                  <YAxis dataKey="name" type="category" width={150} />
                  <Tooltip formatter={(value) => [`Tsh ${formatNumber(value)}`, 'Revenue']} />
                  <Bar dataKey="revenue" fill="#17a2b8" />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        )}

        {activeTab === 'customers' && (
          <div className="customers-section">
            <div className="section-header">
              <h2>Customer Analytics</h2>
              <p>Customer behavior and engagement metrics</p>
            </div>

            <div className="customer-metrics">
              <div className="metric-item">
                <span className="metric-label">Total Customers</span>
                <span className="metric-value">{customerMetrics.totalCustomers}</span>
              </div>
              <div className="metric-item">
                <span className="metric-label">Active Customers (30d)</span>
                <span className="metric-value">{customerMetrics.activeCustomers}</span>
              </div>
              <div className="metric-item">
                <span className="metric-label">New Customers</span>
                <span className="metric-value">{customerMetrics.newCustomers}</span>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'auctions' && (
          <div className="auctions-section">
            <div className="section-header">
              <h2>Auction Performance</h2>
              <p>Auction activity and bidding analytics</p>
            </div>

            <div className="auction-metrics">
              <div className="metric-item">
                <span className="metric-label">Total Auctions</span>
                <span className="metric-value">{auctionMetrics.totalAuctions}</span>
              </div>
              <div className="metric-item">
                <span className="metric-label">Active Auctions</span>
                <span className="metric-value">{auctionMetrics.activeAuctions}</span>
              </div>
              <div className="metric-item">
                <span className="metric-label">Total Bids</span>
                <span className="metric-value">{auctionMetrics.totalBids}</span>
              </div>
              <div className="metric-item">
                <span className="metric-label">Avg Bids per Auction</span>
                <span className="metric-value">{auctionMetrics.avgBidsPerAuction.toFixed(1)}</span>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default ReportsPage;