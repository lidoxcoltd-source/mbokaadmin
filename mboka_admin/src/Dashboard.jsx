import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  collection,
  doc,
  limit,
  onSnapshot,
  orderBy,
  query,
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
} from 'react-icons/fi';
import { db } from './firebaseConfig';
import { useFirestoreQuery } from './useFirestoreQuery.js';
import { HomepageSections } from './HomepageSections.jsx';
import { StatCard } from './StatCard.jsx';
import { RecentProducts } from './RecentProducts.jsx';
import { QuickActions } from './QuickActions.jsx';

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

  const isLoading = useMemo(
    () =>
      productsLoading ||
      recentProductsLoading ||
      categoriesLoading ||
      settingsLoading ||
      sectionsLoading ||
      mediaLoading ||
      usersLoading, // + include users loading
    [
      productsLoading,
      recentProductsLoading,
      categoriesLoading,
      settingsLoading,
      sectionsLoading,
      mediaLoading,
      usersLoading, // + dep
    ]
  );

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
    ],
    [products, categories, tagCount, mediaCount, users, onlineUsersCount]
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

      <div className="layout-grid">
        <div className="main-col">
          <div className="panel-block">
            <RecentProducts products={recentProducts} compact />
          </div>
          <div className="panel-block">
            <HomepageSections sections={enabledSections} compact />
          </div>
        </div>

        <aside className="side-col">
          <div className="stack-vertical">
            <div className="mini-card">
              <h3>Health</h3>
              <ul className="mini-list">
                <li>
                  Low stock: <strong>{lowStockCount}</strong>
                  {lowStockCount > 0 && (
                    <button
                      className="inline-btn"
                      onClick={() => navigate('/products')}
                      title="View low stock"
                    >
                      Review <FiArrowRight />
                    </button>
                  )}
                </li>
                <li>
                  Missing images: <strong>{productsWithoutImage}</strong>
                </li>
                <li>
                  Top categories:{' '}
                  {topCategories.length
                    ? topCategories
                        .map(([n, c]) => `${n} (${c})`)
                        .join(', ')
                    : '—'}
                </li>
              </ul>
            </div>

            {lowStockCount > 0 && (
              <div className="alert-card warn">
                <FiAlertTriangle /> Restock {lowStockCount} items soon.
              </div>
            )}
            {productsWithoutImage > 0 && (
              <div className="alert-card info">
                <FiImage /> Add images: {productsWithoutImage} products.
              </div>
            )}

            <div className="mini-card">
              <h3>
                <FiTrendingUp /> Tips
              </h3>
              <p className="tip-text">
                Improve product CTR by fixing low stock and missing images
                first.
              </p>
            </div>

            <div className="mini-card">
              <QuickActions dense />
            </div>
          </div>
        </aside>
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