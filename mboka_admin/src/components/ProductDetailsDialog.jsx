import React, { useState, useEffect } from 'react';
import { db } from '../firebaseConfig';
import { doc, getDoc } from 'firebase/firestore';
import './ProductDetailsDialog.css';

const ProductDetailsDialog = ({ productId, onClose }) => {
  const [product, setProduct] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchProduct = async () => {
      if (!productId) {
        setLoading(false);
        return;
      }
      try {
        const productDocRef = doc(db, 'products', productId);
        const productDocSnap = await getDoc(productDocRef);
        if (productDocSnap.exists()) {
          setProduct(productDocSnap.data());
        }
      } catch (error) {
        console.error("Error fetching product details:", error);
      } finally {
        setLoading(false);
      }
    };

    fetchProduct();
  }, [productId]);

  return (
    <div className="product-details-dialog-overlay" onClick={onClose}>
      <div className="product-details-dialog-content" onClick={(e) => e.stopPropagation()}>
        <div className="product-details-dialog-header">
          <h2>Product Details</h2>
          <button onClick={onClose} className="product-details-dialog-close-btn">&times;</button>
        </div>
        <div className="product-details-dialog-body">
          {loading ? (
            <p>Loading...</p>
          ) : product ? (
            <div className="product-details-grid">
              {Object.entries(product).map(([key, value]) => (
                <div key={key} className="product-detail-item">
                  <span className="product-detail-key">{key}</span>
                  <span className="product-detail-value">
                    {typeof value === 'object' ? JSON.stringify(value) : String(value)}
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <p>Product not found.</p>
          )}
        </div>
        <div className="product-details-dialog-footer">
          <button onClick={onClose} className="btn-secondary">Close</button>
        </div>
      </div>
    </div>
  );
};

export default ProductDetailsDialog;
