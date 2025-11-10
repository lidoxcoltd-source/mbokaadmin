import React, { useEffect, useMemo, useState } from 'react';
import { collection, doc, limit, orderBy, query, onSnapshot } from 'firebase/firestore';
import { db } from './firebaseConfig';
import { FiBox, FiGrid, FiTag, FiImage, FiLoader } from 'react-icons/fi';
import { useFirestoreQuery } from './useFirestoreQuery.js';
import { StatCard } from './StatCard.jsx';
import { RecentProducts } from './RecentProducts.jsx';
import { HomepageSections } from './HomepageSections.jsx';
import { CategoryChart } from './CategoryChart.jsx';
import { QuickActions } from './QuickActions.jsx';

function Dashboard() {
  // Data fetching using the custom hook
  const [products, productsLoading] = useFirestoreQuery(useMemo(() => collection(db, 'products'), []));
  const [recentProducts, recentProductsLoading] = useFirestoreQuery(useMemo(() => query(collection(db, 'products'), orderBy('timestamp', 'desc'), limit(8)), []));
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
    { label: 'Total Products', value: products.length, icon: FiBox, color: 'var(--color-primary)' },
    { label: 'Categories', value: categories.length, icon: FiGrid, color: 'var(--color-secondary)' },
    { label: 'Tags', value: tags.length, icon: FiTag, color: 'var(--color-info)' },
    { label: 'Media Items', value: mediaCount, icon: FiImage, color: 'var(--color-success)' },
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