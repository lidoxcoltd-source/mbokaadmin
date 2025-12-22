import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  collection,
  doc,
  limit,
  onSnapshot,
  orderBy,
  query,
  where,
} from 'firebase/firestore';
import {
  FiBox,
  FiGrid,
  FiTag,
  FiImage,
  FiLoader,
  FiPlus,
  FiAlertTriangle,
  FiList,
  FiSettings,
  FiPackage,
  FiArrowRight,
  FiRefreshCcw,
  FiUsers,
  FiShoppingCart,
  FiClock,
  FiPercent,
  FiBarChart2,
} from 'react-icons/fi';
import { db } from './firebaseConfig';
import { useFirestoreQuery } from './useFirestoreQuery.js';
import { HomepageSections } from './HomepageSections.jsx';
import { StatCard } from './StatCard.jsx';
import { RecentProducts } from './RecentProducts.jsx';
import { QuickActions } from './QuickActions.jsx';
import { usePermissions } from './hooks/usePermissions';
import { CategoryChart } from './CategoryChart.jsx';
import './Dashboard.css';

function Dashboard() {
  const navigate = useNavigate();
  const { permissions, hasPermission, isSuperAdmin } = usePermissions();

  const [onlineUsersCount, setOnlineUsersCount] = useState(0);
  const [onlineAnonymous, setOnlineAnonymous] = useState(0);
  const [onlineAnonymousLoading, setOnlineAnonymousLoading] = useState(true);
  const [visitFilter, setVisitFilter] = useState('all');

  // Queries
  const [products, productsLoading] = useFirestoreQuery(
    useMemo(() => collection(db, 'products'), [])
  );
  const [recentProducts, recentProductsLoading] = useFirestoreQuery(
    useMemo(
      () =>
        query(
          collection(db, 'products'),
          orderBy('timestamp', 'desc'),
          limit(6)
        ),
      []
    )
  );
  const [categories, categoriesLoading] = useFirestoreQuery(
    useMemo(() => collection(db, 'categories'), [])
  );
  const [settingsDocs, settingsLoading] = useFirestoreQuery(
    useMemo(() => collection(db, 'settings'), [])
  );
  const [sections, sectionsLoading] = useFirestoreQuery(
    useMemo(() => query(collection(db, 'sections'), orderBy('order')), [])
  );
  const [users, usersLoading] = useFirestoreQuery(
    useMemo(() => collection(db, 'users'), [])
  );
  const [recentOrders, recentOrdersLoading] = useFirestoreQuery(
    useMemo(() => query(collection(db, 'order_tracking'), orderBy('createdAt', 'desc'), limit(5)), [])
  );
  const [endingAuctions, endingAuctionsLoading] = useFirestoreQuery(
    useMemo(() => query(collection(db, 'auctions'), where('isActive', '==', true), orderBy('endTime', 'asc'), limit(5)), [])
  );
  const [expiringCoupons, expiringCouponsLoading] = useFirestoreQuery(
    useMemo(() => query(collection(db, 'coupons'), where('active', '==', true), orderBy('expiresAt', 'asc'), limit(5)), [])
  );
  const [recentVisits, recentVisitsLoading] = useFirestoreQuery(
    useMemo(() => query(collection(db, 'visit_logs'), orderBy('timestamp', 'desc'), limit(5)), [])
  );

  const [filteredVisits, filteredVisitsLoading] = useFirestoreQuery(
    useMemo(() => {
      const now = new Date();
      let startDate;

      if (visitFilter === 'today') {
        startDate = new Date(now.setHours(0, 0, 0, 0));
      } else if (visitFilter === 'week') {
        const dayOfWeek = now.getDay(); // Sunday = 0, Monday = 1, ...
        const firstDayOfWeek = new Date(now);
        const diff = dayOfWeek === 0 ? 6 : dayOfWeek - 1; // days to subtract to get to Monday
        firstDayOfWeek.setDate(now.getDate() - diff);
        startDate = new Date(firstDayOfWeek.setHours(0, 0, 0, 0));
      } else if (visitFilter === 'month') {
        startDate = new Date(now.getFullYear(), now.getMonth(), 1);
      }

      let q = query(collection(db, 'visit_logs'));

      if (startDate) {
        q = query(q, where('timestamp', '>=', startDate));
      }

      return q;
    }, [visitFilter])
  );

  // Media count (separate doc)
  const [mediaCount, setMediaCount] = useState(0);
  const [mediaLoading, setMediaLoading] = useState(true);

  useEffect(() => {
    const unsub = onSnapshot(
      doc(db, 'media', 'mediaList'),
      (snap) => {
        const mediaUrls = snap.data()?.mediaUrls || [];
        setMediaCount(Array.isArray(mediaUrls) ? mediaUrls.length : 0);
        setMediaLoading(false);
      },
      (err) => {
        console.error('Media snapshot error:', err);
        setMediaLoading(false);
      }
    );
    return () => unsub();
  }, []);

  // Total visits count
  const [totalVisits, setTotalVisits] = useState(0);
  const [visitsLoading, setVisitsLoading] = useState(true);

  useEffect(() => {
    const unsub = onSnapshot(doc(db, 'stats', 'visits'), (snap) => {
      setTotalVisits(snap.data()?.total || 0);
      setVisitsLoading(false);
    }, (err) => {
      console.error('Visits snapshot error:', err);
      setVisitsLoading(false);
    });
    return () => unsub();
  }, []);

  useEffect(() => {
    if (users) {
      const now = Date.now();
      const windowMs = 5 * 60 * 1000;
      const count = users.filter(u => {
        const ls = u?.lastSeen;
        let ms = 0;
        if (ls && typeof ls.toMillis === 'function') ms = ls.toMillis();
        else if (ls && typeof ls.seconds === 'number') ms = ls.seconds * 1000;
        else if (typeof ls === 'number') ms = ls;
        return ms && now - ms <= windowMs;
      }).length;
      setOnlineUsersCount(count);
    }
  }, [users]);

  useEffect(() => {
    const unsub = onSnapshot(collection(db, 'online_users'), (snap) => {
      setOnlineAnonymous(snap.size);
      setOnlineAnonymousLoading(false);
    }, (err) => {
      console.error('Online anonymous users snapshot error:', err);
      setOnlineAnonymous(0);
      setOnlineAnonymousLoading(false);
    });
    return () => unsub();
  }, []);

  const isLoading = useMemo(() => (
    productsLoading ||
    recentProductsLoading ||
    categoriesLoading ||
    settingsLoading ||
    sectionsLoading ||
    mediaLoading ||
    usersLoading ||
    recentOrdersLoading ||
    endingAuctionsLoading ||
    expiringCouponsLoading ||
    visitsLoading ||
    onlineAnonymousLoading ||
    recentVisitsLoading ||
    filteredVisitsLoading
  ), [
    productsLoading,
    recentProductsLoading,
    categoriesLoading,
    settingsLoading,
    sectionsLoading,
    mediaLoading,
    usersLoading,
    recentOrdersLoading,
    endingAuctionsLoading,
    expiringCouponsLoading,
    visitsLoading,
    onlineAnonymousLoading,
    recentVisitsLoading,
    filteredVisitsLoading
  ]);

  const tagCount = useMemo(() => {
    let count = 0;
    for (const docLike of settingsDocs || []) {
      const id = docLike?.id;
      const data = typeof docLike?.data === 'function' ? docLike.data() : docLike;
      if (id === 'dropdown_titles' || data?.id === 'dropdown_titles' || data?.key === 'dropdown_titles') {
        const titles = data?.titles ?? data?.value ?? [];
        count = Array.isArray(titles) ? titles.length : 0;
        break;
      }
    }
    return count;
  }, [settingsDocs]);

  const enabledSections = useMemo(
    () => (sections || []).filter((s) => s?.enabled),
    [sections]
  );

  const greeting = useMemo(() => {
    const h = new Date().getHours();
    return h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening';
  }, []);

  const productsWithoutImage = useMemo(
    () =>
      (products || []).filter(
        (p) => !Array.isArray(p?.images) || !p?.images?.[0]
      ).length,
    [products]
  );

  const lowStock = useMemo(
    () =>
      (products || []).filter(
        (p) => typeof p?.stock === 'number' && p.stock >= 0 && p.stock <= 5
      ),
    [products]
  );
  const lowStockCount = lowStock.length;

  const topCategories = useMemo(() => {
    const map = new Map();
    for (const p of products || []) {
      const c =
        (p?.category ?? p?.categoryName ?? 'Uncategorized').toString();
      map.set(c, (map.get(c) || 0) + 1);
    }
    return [...map.entries()].map(([name, count]) => ({ name, count })).sort((a, b) => b.count - a.count).slice(0, 5);
  }, [products]);

  const statCards = useMemo(
    () => [
      {
        label: 'Products',
        value: (products || []).length,
        icon: FiBox,
        color: 'var(--color-primary)',
      },
      {
        label: 'Categories',
        value: (categories || []).length,
        icon: FiGrid,
        color: 'var(--color-primary-accent)',
      },
      {
        label: 'Tags',
        value: tagCount,
        icon: FiTag,
        color: 'var(--color-info)',
      },
      {
        label: 'Media',
        value: mediaCount,
        icon: FiImage,
        color: 'var(--color-success)',
      },
      {
        label: 'Total Users',
        value: (users || []).length,
        icon: FiUsers,
        color: 'var(--color-info)',
      },
      {
        label: 'Online Users',
        value: onlineUsersCount,
        icon: FiUsers,
        color: 'var(--color-success)',
      },
      {
        label: 'Online (Anon)',
        value: onlineAnonymous,
        icon: FiUsers,
        color: 'var(--color-success)',
      },
      {
        label: 'Auctions (active)',
        value: (endingAuctions || []).length,
        icon: FiClock,
        color: 'var(--color-warning)'
      },
      {
        label: 'Coupons (active)',
        value: (expiringCoupons || []).length,
        icon: FiPercent,
        color: 'var(--color-secondary)'
      },
    ],
    [
      products,
      categories,
      tagCount,
      mediaCount,
      users,
      onlineUsersCount,
      endingAuctions,
      expiringCoupons,
      onlineAnonymous,
    ]
  );

  const [refreshing, setRefreshing] = useState(false);
  const handleRefresh = () => {
    setRefreshing(true);
    const id = setTimeout(() => setRefreshing(false), 600);
    return () => clearTimeout(id);
  };

  if (isLoading) {
    return (
      <div className="loading-screen" aria-live="polite" aria-busy="true">
        <FiLoader className="spin" />
        <p>Loading...</p>
      </div>
    );
  }

  return (
    <div className="dashboard-page">
      <header className="page-header">
        <div className="page-header__left">
          <h1>{greeting}</h1>
          <span className="subtle">Store overview</span>
        </div>
        <div className="page-header__right">
          <button
            className="btn-ghost small"
            onClick={handleRefresh}
            disabled={refreshing}
            aria-label="Refresh stats"
          >
            <FiRefreshCcw className={refreshing ? 'spin' : ''} /> Refresh
          </button>
          <button
            className="btn-primary small"
            onClick={() => navigate('/products/new')}
          >
            <FiPlus /> New Product
          </button>
          <button
            className="btn-ghost small"
            onClick={() => navigate('/privacy-policy')}
          >
            Privacy Policy
          </button>
          <button
            className="btn-ghost small"
            onClick={() => navigate('/terms-of-service')}
          >
            Terms of Service
          </button>
          <button
            className="btn-ghost small"
            onClick={() => navigate('/beta-signup')}
          >
            Beta Tester
          </button>
          <button
            className="btn-ghost small"
            onClick={() => navigate('/mobile-home')}
          >
            Mobile Preview
          </button>
        </div>
      </header>

      <section className="stats-grid">
        {statCards.map((c) => (
          <StatCard key={c.label} {...c} />
        ))}
      </section>

      <div className="dashboard-grid">
        <div className="grid-col-span-1">
          <div className="panel">
            <div className="panel-header"><h3>Visits</h3></div>
            <div className="panel-body">
              <div style={{ display: 'flex', gap: '8px', marginBottom: '16px' }}>
                <button onClick={() => setVisitFilter('all')} className={`btn-ghost small ${visitFilter === 'all' ? 'active' : ''}`}>All Time</button>
                <button onClick={() => setVisitFilter('today')} className={`btn-ghost small ${visitFilter === 'today' ? 'active' : ''}`}>Today</button>
                <button onClick={() => setVisitFilter('week')} className={`btn-ghost small ${visitFilter === 'week' ? 'active' : ''}`}>This Week</button>
                <button onClick={() => setVisitFilter('month')} className={`btn-ghost small ${visitFilter === 'month' ? 'active' : ''}`}>This Month</button>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-around', textAlign: 'center' }}>
                <div>
                  <h4>Total</h4>
                  <p style={{ fontSize: '2em', margin: 0 }}>{totalVisits}</p>
                </div>
                <div>
                  <h4>
                    {visitFilter === 'all' && 'All Time'}
                    {visitFilter === 'today' && 'Today'}
                    {visitFilter === 'week' && 'This Week'}
                    {visitFilter === 'month' && 'This Month'}
                  </h4>
                  <p style={{ fontSize: '2em', margin: 0 }}>{filteredVisitsLoading ? <FiLoader className="spin"/> : (filteredVisits || []).length}</p>
                </div>
              </div>
            </div>
          </div>
        </div>
        <div className="grid-col-span-2">
          <CategoryChart data={topCategories} />
        </div>
        <div className="grid-col-span-1">
          <div className="panel">
            <div className="panel-header"><h3>Store Health</h3></div>
            <div className="panel-body">
              <ul className="mini-list">
                <li>
                  Low stock: <strong>{lowStockCount}</strong>
                  {lowStockCount > 0 && (
                    <button className="inline-btn" onClick={()=>navigate('/products')} title="View low stock">Review <FiArrowRight /></button>
                  )}
                </li>
                <li>Missing images: <strong>{productsWithoutImage}</strong></li>
              </ul>
              {lowStockCount > 0 && (
                <div className="alert-card warn"><FiAlertTriangle /> Restock {lowStockCount} items soon.</div>
              )}
              {productsWithoutImage > 0 && (
                <div className="alert-card info"><FiImage /> Add images: {productsWithoutImage} products.</div>
              )}
            </div>
          </div>
        </div>
        <div className="grid-col-span-1">
          <div className="panel">
            <div className="panel-header"><h3>Recent Orders</h3><button className="link" onClick={()=>navigate('/orders')}>View all</button></div>
            <ul className="item-list">
              {(recentOrders || []).slice(0, 3).length === 0 ? (
                <li className="empty">No recent orders</li>
              ) : (
                (recentOrders || []).slice(0, 3).map((o) => (
                  <li key={o.id} className="item-row" onClick={()=>navigate('/orders')}>
                    <div className="thumb">{o.items?.[0]?.imageUrl ? <img src={o.items[0].imageUrl} alt=""/> : <span className="emoji">🛒</span>}</div>
                    <div className="meta">
                      <div className="title">Order #{o.orderId || o.id}</div>
                      <div className="sub">{o.createdAt ? new Intl.DateTimeFormat().format(o.createdAt.toDate?.() || o.createdAt) : '—'}</div>
                    </div>
                    <div className={`badge status-${(o.status||'').toString().toLowerCase().replace(/\s+/g,'-')}`}>{o.status || '—'}</div>
                    <div className="amount">{new Intl.NumberFormat('en-US',{style:'currency',currency:'TZS', maximumFractionDigits:0}).format(o.amount || 0)}</div>
                  </li>
                ))
              )}
            </ul>
          </div>
        </div>
        <div className="grid-col-span-1">
          <div className="panel">
            <div className="panel-header"><h3>Recent Visits</h3></div>
            <ul className="item-list">
              {(recentVisits || []).length === 0 ? (
                <li className="empty">No recent visits</li>
              ) : (
                (recentVisits || []).map((v) => (
                  <li key={v.id} className="item-row">
                    <div className="thumb"><span className="emoji">👣</span></div>
                    <div className="meta">
                      <div className="title">New Visit</div>
                      <div className="sub">{v.timestamp ? new Intl.DateTimeFormat('en-US', { dateStyle: 'medium', timeStyle: 'short' }).format(v.timestamp.toDate?.() || v.timestamp) : '—'}</div>
                    </div>
                  </li>
                ))
              )}
            </ul>
          </div>
        </div>
        <div className="grid-col-span-1">
          <div className="panel">
            <div className="panel-header"><h3>Recent Products</h3><button className="link" onClick={()=>navigate('/products')}>View all</button></div>
            <div className="panel-body">
              <RecentProducts products={recentProducts} compact />
            </div>
          </div>
        </div>
        <div className="grid-col-span-1">
          <div className="panel">
            <div className="panel-header"><h3>Quick Actions</h3></div>
            <div className="panel-body"><QuickActions dense permissions={permissions} /></div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default Dashboard;
