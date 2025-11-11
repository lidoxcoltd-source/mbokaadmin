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
  FiTrendingUp,
  FiAlertTriangle,
  FiList,
  FiSettings,
  FiPackage,
  FiArrowRight,
  FiRefreshCcw,
  FiUsers, // + users icon
  FiShoppingCart,
  FiClock,
  FiPercent,
} from 'react-icons/fi';
import { db } from './firebaseConfig';
import { useFirestoreQuery } from './useFirestoreQuery.js';
import { HomepageSections } from './HomepageSections.jsx';
import { StatCard } from './StatCard.jsx';
import { RecentProducts } from './RecentProducts.jsx';
import { QuickActions } from './QuickActions.jsx';
import './Dashboard.css';

function Dashboard() {
  const navigate = useNavigate();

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
  // + Users query
  const [users, usersLoading] = useFirestoreQuery(
    useMemo(() => collection(db, 'users'), [])
  );
  // Recent orders
  const [recentOrders, recentOrdersLoading] = useFirestoreQuery(
    useMemo(() => query(collection(db, 'order_tracking'), orderBy('createdAt', 'desc'), limit(5)), [])
  );
  // Auctions ending soon (active)
  const [endingAuctions, endingAuctionsLoading] = useFirestoreQuery(
    useMemo(() => query(collection(db, 'auctions'), where('isActive', '==', true), orderBy('endTime', 'asc'), limit(5)), [])
  );
  // Active coupons expiring soon
  const [expiringCoupons, expiringCouponsLoading] = useFirestoreQuery(
    useMemo(() => query(collection(db, 'coupons'), where('active', '==', true), orderBy('expiresAt', 'asc'), limit(5)), [])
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
    expiringCouponsLoading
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
    expiringCouponsLoading
  ]);

  // Safe tag count from settings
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
    return [...map.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5);
  }, [products]);

  // + Compute active users (lastSeen within 5 minutes if available)
  const onlineUsersCount = useMemo(() => {
    const now = Date.now();
    const windowMs = 5 * 60 * 1000;
    let count = 0;
    for (const u of users || []) {
      const ls = u?.lastSeen;
      let ms = 0;
      if (ls && typeof ls.toMillis === 'function') ms = ls.toMillis();
      else if (ls && typeof ls.seconds === 'number') ms = ls.seconds * 1000;
      else if (typeof ls === 'number') ms = ls;
      if (ms && now - ms <= windowMs) count++;
    }
    return count;
  }, [users]);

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
        label: onlineUsersCount ? 'Users (online)' : 'Users',
        value: (users || []).length,
        icon: FiUsers,
        color: 'var(--color-info)',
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
    ]
  );

  const [refreshing, setRefreshing] = useState(false);
  const handleRefresh = () => {
    setRefreshing(true);
    // Let live queries refresh; just show a short spinner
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
    <div className="dashboard-page compact">
      <header className="page-header slim">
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
        </div>
      </header>

      <div className="quick-links-row">
        <button onClick={() => navigate('/products')} className="mini-link">
          <FiPackage /> Products
        </button>
        <button onClick={() => navigate('/orders')} className="mini-link">
          <FiList /> Orders
        </button>
        <button onClick={() => navigate('/customers')} className="mini-link">
          <FiSettings /> Customers
        </button>
        <button onClick={() => navigate('/settings')} className="mini-link">
          <FiSettings /> Settings
        </button>
        {/* Users: redirect into customers page with tab hint */}
        <button
          onClick={() => navigate('/customers?tab=users')}
          className="mini-link"
          title="View app users (customers page)"
        >
          <FiUsers /> Users{onlineUsersCount ? ` (${onlineUsersCount} online)` : ''}
        </button>
      </div>

      <section className="kpi-grid">
        {statCards.map((c) => (
          <StatCard key={c.label} {...c} small />
        ))}
      </section>

      <div className="dashboard-grid">
        <div className="column">
          <div className="panel panel--compact">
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

          <div className="panel panel--compact">
            <div className="panel-header"><h3>Auctions Ending Soon</h3><button className="link" onClick={()=>navigate('/auctions')}>Manage</button></div>
            <ul className="item-list">
              {(endingAuctions || []).slice(0, 3).length === 0 ? (
                <li className="empty">No active auctions</li>
              ) : (
                (endingAuctions || []).slice(0, 3).map((a)=>{
                  let end = a.endTime; if (end && end.toDate) end = end.toDate();
                  return (
                    <li key={a.id} className="item-row" onClick={()=>navigate('/auctions')}>
                      <div className="thumb">{a.productImage ? <img src={a.productImage} alt=""/> : <span className="emoji">🔨</span>}</div>
                      <div className="meta">
                        <div className="title">{a.productName || 'Auction item'}</div>
                        <div className="sub">Ends {end ? new Intl.DateTimeFormat(undefined,{month:'short', day:'numeric', hour:'2-digit', minute:'2-digit'}).format(end) : '—'}</div>
                      </div>
                      <div className="amount">{a.currentBid ?? a.startingPrice ?? 0}</div>
                    </li>
                  );
                })
              )}
            </ul>
          </div>

          <div className="panel">
            <div className="panel-header"><h3>Recent Products</h3><button className="link" onClick={()=>navigate('/products')}>View all</button></div>
            <div className="panel-body">
              <RecentProducts products={recentProducts} compact />
            </div>
          </div>
        </div>

        <div className="column">
          <div className="panel">
            <div className="panel-header"><h3>Expiring Coupons</h3><button className="link" onClick={()=>navigate('/coupons')}>Manage</button></div>
            <ul className="item-list">
              {(expiringCoupons || []).length === 0 ? (
                <li className="empty">No active coupons</li>
              ) : (
                (expiringCoupons || []).map((c)=>{
                  let ex = c.expiresAt; if (ex && ex.toDate) ex = ex.toDate();
                  return (
                    <li key={c.id} className="item-row" onClick={()=>navigate('/coupons')}>
                      <div className="thumb"><span className="emoji">🏷️</span></div>
                      <div className="meta">
                        <div className="title">{c.code || c.name || 'Coupon'}</div>
                        <div className="sub">Expires {ex ? new Intl.DateTimeFormat().format(ex) : '—'}</div>
                      </div>
                      <div className="badge">{c.type || (c.percent ? 'percent' : 'flat')}</div>
                    </li>
                  );
                })
              )}
            </ul>
          </div>

          <div className="panel">
            <div className="panel-header"><h3>Homepage Sections</h3><button className="link" onClick={()=>navigate('/sections')}>Edit</button></div>
            <div className="panel-body">
              <HomepageSections sections={enabledSections} compact />
            </div>
          </div>

          <div className="panel">
            <div className="panel-header"><h3>Latest Users</h3><button className="link" onClick={()=>navigate('/customers')}>View all</button></div>
            <ul className="item-list">
              {(users || []).slice().sort((a,b)=>{
                const ad = a.createdAt?.toDate ? a.createdAt.toDate().getTime():0;
                const bd = b.createdAt?.toDate ? b.createdAt.toDate().getTime():0;
                return bd - ad;
              }).slice(0,5).map(u => (
                <li key={u.id} className="item-row" onClick={()=>navigate('/customers')}>
                  <div className="thumb">{u.photoURL ? <img src={u.photoURL} alt=""/> : <span className="emoji">👤</span>}</div>
                  <div className="meta">
                    <div className="title">{u.name || 'User'}</div>
                    <div className="sub">{u.email || ''}</div>
                  </div>
                  <div className="badge role">{u.role || 'user'}</div>
                </li>
              ))}
            </ul>
          </div>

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
                <li>Top categories: {topCategories.length ? topCategories.map(([n,c])=>`${n} (${c})`).join(', ') : '—'}</li>
              </ul>
              {lowStockCount > 0 && (
                <div className="alert-card warn"><FiAlertTriangle /> Restock {lowStockCount} items soon.</div>
              )}
              {productsWithoutImage > 0 && (
                <div className="alert-card info"><FiImage /> Add images: {productsWithoutImage} products.</div>
              )}
            </div>
          </div>

          <div className="panel">
            <div className="panel-header"><h3>Quick Actions</h3></div>
            <div className="panel-body"><QuickActions dense /></div>
          </div>
        </div>
      </div>

      {lowStockCount > 0 && (
        <details className="expand-details">
          <summary>Low stock list ({lowStockCount})</summary>
          <table className="mini-table">
            <thead>
              <tr>
                <th>Product</th>
                <th>Stock</th>
              </tr>
            </thead>
            <tbody>
              {lowStock.slice(0, 12).map((p) => (
                <tr key={p.id || p.name}>
                  <td>{p.name || '—'}</td>
                  <td>{p.stock}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {lowStockCount > 12 && (
            <button
              className="inline-btn"
              onClick={() => navigate('/products')}
              style={{ marginTop: 6 }}
            >
              View all
            </button>
          )}
        </details>
      )}
    </div>
  );
}

export default Dashboard;