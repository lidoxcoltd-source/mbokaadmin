import React, { useEffect, useMemo, useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import { collection, doc, limit, onSnapshot, orderBy, query } from 'firebase/firestore';
import { db } from './firebaseConfig';
import { FiBox, FiGrid, FiTag, FiImage, FiPlus, FiPackage, FiBarChart2, FiLifeBuoy, FiLoader } from 'react-icons/fi';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts';

/**
 * Custom hook to subscribe to a Firestore query.
 * @param {import('firebase/firestore').Query} q - The Firestore query to execute.
 * @returns {[Array, boolean, Error|null]} - A tuple of [data, loading, error].
 */
const useFirestoreQuery = (q) => {
  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    const unsubscribe = onSnapshot(q,
      (snapshot) => {
        const list = snapshot.docs.map(d => ({ id: d.id, ...d.data() }));
        setData(list);
        setLoading(false);
      },
      (err) => {
        console.error(err);
        setError(err);
        setLoading(false);
      }
    );
    return () => unsubscribe();
  }, [q]);

  return [data, loading, error];
};

const StatCard = ({ icon: Icon, label, value, color }) => (
  <article className="stat-card" style={{ borderTopColor: color }}>
    <div className="stat-icon" style={{ color, backgroundColor: `${color}1a` }}>
      <Icon size={22} aria-hidden="true" />
    </div>
    <div className="stat-info">
      <p className="stat-label">{label}</p>
      <p className="stat-value">{value}</p>
    </div>
  </article>
);

const RecentProducts = ({ products, priceFmt }) => (
  <div className="panel">
    <header className="panel-header">
      <h3><FiBox aria-hidden="true" /> Recent Products</h3>
    </header>
    <div className="panel-body scroll-x">
      <table className="table">
        <thead>
          <tr>
            <th>Name</th><th>Tag</th><th>Category</th><th>Price</th><th>Stock</th>
          </tr>
        </thead>
        <tbody>
          {products.length === 0 ? (
            <tr><td colSpan="5" className="empty">No products found.</td></tr>
          ) : products.map(p => (
            <tr key={p.id}>
              <td className="bold">{p.name || '—'}</td>
              <td>{p.tag || '—'}</td>
              <td>{p.category || '—'}</td>
              <td>{typeof p.price === 'number' ? priceFmt.format(p.price) : '—'}</td>
              <td>{p.stock ?? '—'}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  </div>
);

const HomepageSections = ({ sections }) => (
  <div className="panel">
    <header className="panel-header">
      <h3><FiGrid aria-hidden="true" /> Homepage Sections</h3>
    </header>
    <div className="panel-body">
      {sections.length === 0 ? (
        <p className="text-muted">No enabled sections.</p>
      ) : (
        <ul className="list">
          {sections.map(s => (
            <li key={s.id} className="list-item">
              <FiGrid aria-hidden="true" />
              <strong>{s.title || s.id}</strong>
              {s.tag && <span className="tag">#{s.tag}</span>}
            </li>
          ))}
        </ul>
      )}
    </div>
  </div>
);

const CategoryChart = ({ data }) => (
  <div className="panel">
    <header className="panel-header">
      <h3><FiBarChart2 aria-hidden="true" /> Products per Category</h3>
    </header>
    <div className="panel-body" style={{ height: '350px' }}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart
          data={data}
          margin={{ top: 5, right: 20, left: -10, bottom: 5 }}
          aria-label="Products per category chart"
        >
          <CartesianGrid strokeDasharray="3 3" />
          <XAxis dataKey="name" />
          <YAxis allowDecimals={false} />
          <Tooltip cursor={{ fill: 'rgba(238, 242, 255, 0.6)' }} />
          <Legend />
          <Bar dataKey="count" fill="#4f46e5" name="Products" />
        </BarChart>
      </ResponsiveContainer>
    </div>
  </div>
);

const QuickActions = () => (
  <div className="panel">
    <header className="panel-header">
      <h3><FiBarChart2 aria-hidden="true" /> Quick Actions</h3>
    </header>
    <div className="panel-body quick-grid">
      <button className="qa inventory"><FiPackage /> Manage Inventory</button>
      <button className="qa reports"><FiBarChart2 /> View Reports</button>
      <button className="qa support"><FiLifeBuoy /> Get Support</button>
    </div>
  </div>
);

function Dashboard() {
  // Data fetching using the custom hook
  const [products, productsLoading] = useFirestoreQuery(useMemo(() => collection(db, 'products'), []));
  const [recentProducts, recentProductsLoading] = useFirestoreQuery(useMemo(() => query(collection(db, 'products'), orderBy('name'), limit(8)), []));
  const [categories, categoriesLoading] = useFirestoreQuery(useMemo(() => collection(db, 'categories'), []));
  const [tags, tagsLoading] = useFirestoreQuery(useMemo(() => collection(db, 'tags'), []));
  const [sections, sectionsLoading] = useFirestoreQuery(useMemo(() => query(collection(db, 'sections'), orderBy('order')), []));
  const [mediaCount, setMediaCount] = useState(0);
  const [mediaLoading, setMediaLoading] = useState(true);

  // Special case for a single document
  useEffect(() => {
    const unsubMedia = onSnapshot(doc(db, 'media', 'mediaList'), snap => {
      const mediaUrls = snap.data()?.mediaUrls || [];
      setMediaCount(Array.isArray(mediaUrls) ? mediaUrls.length : 0);
      setMediaLoading(false);
    }, () => setMediaLoading(false));
    return () => unsubMedia();
  }, []);

  const isLoading = useMemo(() => (
    productsLoading || recentProductsLoading || categoriesLoading || tagsLoading || sectionsLoading || mediaLoading
  ), [productsLoading, recentProductsLoading, categoriesLoading, tagsLoading, sectionsLoading, mediaLoading]);

  const priceFmt = useMemo(() => new Intl.NumberFormat(undefined, {
    style: 'currency', currency: 'USD', maximumFractionDigits: 2,
  }), []);

  const statCards = useMemo(() => ([
    { label: 'Total Products', value: products.length, icon: FiBox, color: '#2563eb' },
    { label: 'Categories', value: categories.length, icon: FiGrid, color: '#7c3aed' },
    { label: 'Tags', value: tags.length, icon: FiTag, color: '#0ea5e9' },
    { label: 'Media Items', value: mediaCount, icon: FiImage, color: '#16a34a' },
  ]), [products, categories, tags, mediaCount]);

  const enabledSections = useMemo(() => sections.filter(s => s.enabled), [sections]);

  const categoryProductCounts = useMemo(() => {
    const counts = categories.reduce((acc, category) => {
      // Use category title if it exists, otherwise fallback to id
      const categoryName = category.title || category.id;
      acc[categoryName] = 0;
      return acc;
    }, {});

    products.forEach(product => {
      if (product.category && counts.hasOwnProperty(product.category)) {
        counts[product.category]++;
      }
    });

    return Object.entries(counts).map(([name, count]) => ({ name, count }));
  }, [products, categories]);

  if (isLoading) {
    return (
      <div className="loading-screen" aria-live="polite" aria-busy="true">
        <FiLoader className="spin" aria-hidden="true" />
        <span>Loading Dashboard...</span>
      </div>
    );
  }

  return (
    <div className="dashboard-grid">
      <div className="stats-row">
        {statCards.map(card => <StatCard key={card.label} {...card} />)}
      </div>

      <div className="dashboard-main-content">
        <CategoryChart data={categoryProductCounts} />
        <RecentProducts products={recentProducts} priceFmt={priceFmt} />
      </div>

      <div className="dashboard-sidebar">
        <HomepageSections sections={enabledSections} />
        <QuickActions />
      </div>
    </div>
  );
}

export default Dashboard;