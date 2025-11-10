import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { db } from './firebaseConfig';
import { collection, query, orderBy, startAfter, limit, getDocs, where, doc, getDoc, addDoc, serverTimestamp, deleteDoc, updateDoc } from 'firebase/firestore';
import { FiSearch, FiCopy, FiEdit, FiTrash2, FiPackage, FiLoader, FiPlus } from 'react-icons/fi';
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

  const navigate = useNavigate();
  const debouncedSearchTerm = useDebounce(searchTerm, 500);
  const observer = useRef();

  const priceFmt = new Intl.NumberFormat(undefined, {
    style: 'currency', currency: 'USD',
  });

  const fetchProducts = useCallback(async (search, lastVisible) => {
    if (!hasMore && !lastVisible) return;
    setIsLoading(true);

    let q = query(
      collection(db, 'products'),
      orderBy('timestamp', 'desc'),
      limit(15)
    );

    if (search) {
      q = query(
        collection(db, 'products'),
        orderBy('name_lowercase'),
        where('name_lowercase', '>=', search),
        where('name_lowercase', '<=', search + '\uf8ff'),
        limit(15)
      );
    }

    if (lastVisible) {
      q = query(q, startAfter(lastVisible));
    }

    try {
      const snapshot = await getDocs(q);
      if (snapshot.empty) {
        setHasMore(false);
      } else {
        setLastDoc(snapshot.docs[snapshot.docs.length - 1]);
        setProducts(prev => lastVisible ? [...prev, ...snapshot.docs] : snapshot.docs);
      }
    } catch (e) {
      console.error("Failed to fetch products:", e);
      // You might want to show a toast or snackbar here
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    setProducts([]);
    setLastDoc(null);
    setHasMore(true);
    fetchProducts(debouncedSearchTerm.toLowerCase(), null);
  }, [debouncedSearchTerm]);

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
          <button className="btn-primary" onClick={() => navigate('/products/new')}>
            <FiPlus /> Add Product
          </button>
        </div>
      </header>

      <div className="panel">
        <div className="panel-body scroll-x">
          <table className="table product-table">
            <thead>
              <tr>
                <th className="col-image">Image</th>
                <th>Name</th>
                <th>Category</th>
                <th>Price</th>
                <th>Stock</th>
                <th>Status</th>
                <th className="col-actions">Actions</th>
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
                    <td>{product.category || '—'}</td>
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
    </div>
  );
}

export default ManageProducts;