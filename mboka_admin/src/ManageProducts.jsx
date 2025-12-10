import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { db } from './firebaseConfig';
import { collection, query, orderBy, startAfter, limit, getDocs, where, doc, getDoc, addDoc, serverTimestamp, deleteDoc, updateDoc } from 'firebase/firestore';
import { FiSearch, FiCopy, FiEdit, FiTrash2, FiPackage, FiLoader, FiPlus, FiUpload } from 'react-icons/fi';
import BulkProductImport from './BulkProductImport';
import './ManageProducts.css';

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

function ManageProducts() {
  const [products, setProducts] = useState([]);
  const [lastDoc, setLastDoc] = useState(null);
  const [isLoading, setIsLoading] = useState(false);
  const [hasMore, setHasMore] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [isCopying, setIsCopying] = useState(null);
  const [isDeleting, setIsDeleting] = useState(null);
  const [updatingActiveId, setUpdatingActiveId] = useState(null);
  const [statusFilter, setStatusFilter] = useState('all'); // all, active, inactive
  const [categoryFilter, setCategoryFilter] = useState('all'); // all, or specific category
  const [stockFilter, setStockFilter] = useState('all'); // all, in-stock, out-of-stock
  const [shopFilter, setShopFilter] = useState('all'); // all, or specific shop
  const [categories, setCategories] = useState([]);
  const [shops, setShops] = useState([]);
  const [showBulkImport, setShowBulkImport] = useState(false);
  const [sortOrder, setSortOrder] = useState('none'); // 'none' | 'asc' | 'desc'

  const navigate = useNavigate();
  const debouncedSearchTerm = useDebounce(searchTerm, 500);
  const observer = useRef();

  const priceFmt = new Intl.NumberFormat(undefined, {
    style: 'currency', currency: 'USD',
  });

  const fetchProducts = useCallback(async (search, lastVisible) => {
    if (!hasMore && lastVisible) return;
    setIsLoading(true);

    let q;

    // If we have search AND other filters, we need to fetch all and filter client-side
    const hasOtherFilters = statusFilter !== 'all' || categoryFilter !== 'all' || stockFilter !== 'all' || shopFilter !== 'all';
    // Build query according to requested sort order and search
    const isSortingByName = sortOrder === 'asc' || sortOrder === 'desc';

    if (search && !hasOtherFilters) {
      // Server-side search only when no other filters
      if (isSortingByName) {
        q = query(
          collection(db, 'products'),
          orderBy('name_lowercase', sortOrder),
          where('name_lowercase', '>=', search),
          where('name_lowercase', '<=', search + '\uf8ff'),
          limit(15)
        );
      } else {
        q = query(
          collection(db, 'products'),
          orderBy('name_lowercase'),
          where('name_lowercase', '>=', search),
          where('name_lowercase', '<=', search + '\uf8ff'),
          limit(15)
        );
      }
    } else {
      // Base query for all other cases
      if (isSortingByName) {
        q = query(
          collection(db, 'products'),
          orderBy('name_lowercase', sortOrder),
          limit(15)
        );
      } else {
        q = query(
          collection(db, 'products'),
          orderBy('timestamp', 'desc'),
          limit(15)
        );
      }
    }

    // Apply status filter
    if (statusFilter !== 'all') {
      const isActive = statusFilter === 'active';
      q = query(q, where('isActive', '==', isActive));
    }

    // Apply category filter
    if (categoryFilter !== 'all') {
      q = query(q, where('category', '==', categoryFilter));
    }

    // Apply stock filter
    if (stockFilter !== 'all') {
      if (stockFilter === 'in-stock') {
        q = query(q, where('stock', '>', 0));
      } else if (stockFilter === 'out-of-stock') {
        q = query(q, where('stock', '==', 0));
      }
    }

    if (lastVisible) {
      q = query(q, startAfter(lastVisible));
    }

    try {
      const snapshot = await getDocs(q);
      let productsData = snapshot.docs;

      // Client-side filtering for search when other filters are active
      if (search && hasOtherFilters) {
        productsData = productsData.filter(doc => {
          const data = doc.data();
          return data.name_lowercase && data.name_lowercase.includes(search.toLowerCase());
        });
      }

      // Apply shop filter client-side
      if (shopFilter !== 'all') {
        productsData = productsData.filter(doc => {
          const data = doc.data();
          return data.shopName === shopFilter;
        });
      }

      if (productsData.length === 0) {
        setHasMore(false);
      } else {
        setLastDoc(snapshot.docs[snapshot.docs.length - 1]);
        setProducts(prev => lastVisible ? [...prev, ...productsData] : productsData);
      }
    } catch (e) {
      console.error("Failed to fetch products:", e);
      // You might want to show a toast or snackbar here
    } finally {
      setIsLoading(false);
    }
  }, [hasMore, statusFilter, categoryFilter, stockFilter, shopFilter, sortOrder]);

  useEffect(() => {
    setProducts([]);
    setLastDoc(null);
    setHasMore(true);
    fetchProducts(debouncedSearchTerm.toLowerCase(), null);
  }, [debouncedSearchTerm, sortOrder]);

  useEffect(() => {
    // Reset pagination when filters change
    setProducts([]);
    setLastDoc(null);
    setHasMore(true);
    fetchProducts(debouncedSearchTerm.toLowerCase(), null);
  }, [statusFilter, categoryFilter, stockFilter, shopFilter, sortOrder]);

  const fetchCategories = async () => {
    try {
      const q = query(collection(db, 'categories'), orderBy('name'));
      const snapshot = await getDocs(q);
      const categoryData = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      }));
      setCategories(categoryData);
    } catch (error) {
      console.error('Error fetching categories:', error);
    }
  };

  const fetchShops = async () => {
    try {
      // Get unique shops from products collection
      const q = query(collection(db, 'products'));
      const snapshot = await getDocs(q);
      const shopSet = new Set();
      snapshot.docs.forEach(doc => {
        const data = doc.data();
        if (data.shopName) {
          shopSet.add(data.shopName);
        }
      });
      setShops(Array.from(shopSet).sort());
    } catch (error) {
      console.error('Error fetching shops:', error);
    }
  };

  useEffect(() => {
    fetchCategories();
  }, []);

  useEffect(() => {
    fetchShops();
  }, [products]); // Re-fetch shops when products change

  const lastProductElementRef = useCallback(node => {
    if (isLoading) return;
    if (observer.current) observer.current.disconnect();
    observer.current = new IntersectionObserver(entries => {
      if (entries[0].isIntersecting && hasMore) {
        fetchProducts(debouncedSearchTerm.toLowerCase(), lastDoc);
      }
    });
    if (node) observer.current.observe(node);
  }, [isLoading, hasMore, fetchProducts, debouncedSearchTerm, lastDoc]);

  const handleCopy = async (productId) => {
    if (!window.confirm('This will create a duplicate of the product. Do you want to continue?')) return;

    setIsCopying(productId);
    try {
      const productRef = doc(db, 'products', productId);
      const productSnap = await getDoc(productRef);
      if (!productSnap.exists()) throw new Error('Original product not found.');

      const originalData = productSnap.data();
      const newData = {
        ...originalData,
        name: `Copy of ${originalData.name}`,
        name_lowercase: `copy of ${originalData.name}`.toLowerCase(),
        timestamp: serverTimestamp(),
        sold: 0,
        isActive: true,
      };

      await addDoc(collection(db, 'products'), newData);
      // Refresh list
      setProducts([]);
      setLastDoc(null);
      setHasMore(true);
      fetchProducts(debouncedSearchTerm.toLowerCase(), null);
    } catch (e) {
      console.error("Failed to copy product:", e);
    } finally {
      setIsCopying(null);
    }
  };

  const handleDelete = async (productId) => {
    if (!window.confirm('Are you sure you want to delete this product? This action cannot be undone.')) return;

    setIsDeleting(productId);
    try {
      await deleteDoc(doc(db, 'products', productId));
      setProducts(prev => prev.filter(p => p.id !== productId));
    } catch (e) {
      console.error("Failed to delete product:", e);
    } finally {
      setIsDeleting(null);
    }
  };

  const toggleActive = async (productId, currentValue) => {
    setUpdatingActiveId(productId);
    try {
      await updateDoc(doc(db, 'products', productId), {
        isActive: !currentValue,
        timestamp: serverTimestamp(),
      });
      setProducts(prev =>
        prev.map(d =>
          d.id === productId
            ? { ...d, data: () => ({ ...d.data(), isActive: !currentValue }) }
            : d
        )
      );
    } catch (e) {
      console.error('Failed to toggle active:', e);
      alert('Failed to update status.');
    } finally {
      setUpdatingActiveId(null);
    }
  };

  const toggleSortOrder = () => {
    // cycle none -> asc -> desc -> none
    setProducts([]);
    setLastDoc(null);
    setHasMore(true);
    setSortOrder(prev => (prev === 'none' ? 'asc' : prev === 'asc' ? 'desc' : 'none'));
  };

  return (
    <div className="manage-products-page">
      <header className="page-header">
        <h1><FiPackage /> Manage Products</h1>
        <div className="header-actions">
          <div className="search-bar">
            <FiSearch className="search-icon" />
            <input
              type="text"
              placeholder="Search products..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>
          <div className="controls-section">
            <div className="filters-section">
              <div className="filter-group">
                <label>Status:</label>
                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  className="filter-select"
                >
                  <option value="all">All Status</option>
                  <option value="active">Active</option>
                  <option value="inactive">Inactive</option>
                </select>
              </div>
              <div className="filter-group">
                <label>Category:</label>
                <select
                  value={categoryFilter}
                  onChange={(e) => setCategoryFilter(e.target.value)}
                  className="filter-select"
                >
                  <option value="all">All Categories</option>
                  {categories.map(category => (
                    <option key={category.id} value={category.name}>
                      {category.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="filter-group">
                <label>Stock:</label>
                <select
                  value={stockFilter}
                  onChange={(e) => setStockFilter(e.target.value)}
                  className="filter-select"
                >
                  <option value="all">All Stock</option>
                  <option value="in-stock">In Stock</option>
                  <option value="out-of-stock">Out of Stock</option>
                </select>
              </div>
              <div className="filter-group">
                <label>Shop:</label>
                <select
                  value={shopFilter}
                  onChange={(e) => setShopFilter(e.target.value)}
                  className="filter-select"
                >
                  <option value="all">All Shops</option>
                  {shops.map(shop => (
                    <option key={shop} value={shop}>
                      {shop}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div className="sort-group">
              <label>Sort:</label>
              <button
                className="btn-secondary"
                onClick={toggleSortOrder}
                aria-pressed={sortOrder !== 'none'}
                title={sortOrder === 'none' ? 'Sort by name (none)' : sortOrder === 'asc' ? 'Sort by name ascending' : 'Sort by name descending'}
              >
                {sortOrder === 'asc' ? 'Name ▲' : sortOrder === 'desc' ? 'Name ▼' : 'Name'}
              </button>
            </div>
            <button className="btn-secondary" onClick={() => setShowBulkImport(true)}>
              <FiUpload /> Bulk Import
            </button>
            <button className="btn-primary" onClick={() => navigate('/products/new')}>
              <FiPlus /> Add Product
            </button>
          </div>
        </div>
      </header>

      <div className="panel">
        <div className="panel-body">
          <table className="table product-table">
            <thead>
              <tr>
                <th className="col-image">Image</th>
                <th
                  className="sortable col-name"
                  role="button"
                  tabIndex={0}
                  onClick={toggleSortOrder}
                  onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { toggleSortOrder(); } }}
                >
                  Name {sortOrder === 'asc' ? '▲' : sortOrder === 'desc' ? '▼' : ''}
                </th>
                <th className="col-category">Category</th>
                <th className="col-actions">Actions</th>
                <th className="col-shop">Shop</th>
                <th className="col-price">Price</th>
                <th className="col-stock">Stock</th>
                <th className="col-status">Status</th>
              </tr>
            </thead>
            <tbody>
              {products.map((p, index) => {
                const product = p.data();
                const isLast = index === products.length - 1;
                return (
                  <tr
                    key={p.id}
                    ref={isLast ? lastProductElementRef : null}
                  >
                    <td className="col-image">
                      <img
                        src={product.images?.[0] || 'https://via.placeholder.com/40'}
                        alt={product.name}
                        className="product-thumbnail"
                      />
                    </td>
                    <td className="bold">{product.name || '—'}</td>
                    <td>{product.categoryName || '—'}</td>
                    <td className="col-actions">
                      <div className="action-buttons">
                        <button
                          className="action-btn copy"
                          onClick={() => handleCopy(p.id)}
                          disabled={isCopying === p.id}
                          aria-label={`Copy ${product.name}`}
                        >
                          {isCopying === p.id ? <FiLoader className="spin" /> : <FiCopy />}
                        </button>
                        <button
                          className="action-btn edit"
                          onClick={() => navigate(`/products/edit/${p.id}`)}
                          aria-label={`Edit ${product.name}`}
                        >
                          <FiEdit />
                        </button>
                        <button
                          className="action-btn delete"
                          onClick={() => handleDelete(p.id)}
                          disabled={isDeleting === p.id}
                          aria-label={`Delete ${product.name}`}
                        >
                          {isDeleting === p.id ? <FiLoader className="spin" /> : <FiTrash2 />}
                        </button>
                      </div>
                    </td>
                    <td>{product.shopName || 'Admin'}</td>
                    <td>{typeof product.price === 'number' ? priceFmt.format(product.price) : '—'}</td>
                    <td>{product.stock ?? '—'}</td>
                    <td>
                      <label
                        style={{ display: 'flex', alignItems: 'center', gap: '6px', cursor: 'pointer' }}
                        title="Toggle Active"
                      >
                        <input
                          type="checkbox"
                          checked={!!product.isActive}
                          onChange={() => toggleActive(p.id, product.isActive)}
                          disabled={updatingActiveId === p.id}
                          style={{ cursor: 'pointer' }}
                        />
                        <span className={`status-badge ${product.isActive ? 'status-delivered' : 'status-cancelled'}`}>
                          {updatingActiveId === p.id
                            ? 'Updating...'
                            : product.isActive
                              ? 'Active'
                              : 'Inactive'}
                        </span>
                      </label>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          {isLoading && (
            <div className="loading-row">
              <FiLoader className="spin" /> Loading more products...
            </div>
          )}
          {!hasMore && !isLoading && products.length > 0 && (
            <div className="loading-row">
              <p>No more products to load.</p>
            </div>
          )}
          {!isLoading && products.length === 0 && (
            <div className="empty-state">
              <FiPackage size={48} />
              <h3>No products found</h3>
              <p>Try adjusting your search or add a new product.</p>
            </div>
          )}
        </div>
      </div>

      {showBulkImport && (
        <BulkProductImport
          onClose={() => setShowBulkImport(false)}
          onImportComplete={() => {
            setShowBulkImport(false);
            // Refresh the products list
            setProducts([]);
            setLastDoc(null);
            setHasMore(true);
            fetchProducts(debouncedSearchTerm.toLowerCase(), null);
          }}
        />
      )}
    </div>
  );
}

export default ManageProducts;