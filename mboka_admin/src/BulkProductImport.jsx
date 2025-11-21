import React, { useState, useRef } from 'react';
import { db } from './firebaseConfig';
import { collection, addDoc, serverTimestamp } from 'firebase/firestore';
import { FiUpload, FiPlus, FiX, FiCheckCircle, FiAlertCircle, FiLoader, FiDownload } from 'react-icons/fi';
import './BulkProductImport.css';

function BulkProductImport({ onClose, onImportComplete }) {
  const [importMethod, setImportMethod] = useState('manual'); // 'manual' or 'csv'
  const [products, setProducts] = useState([{
    name: '',
    description: '',
    price: '',
    category: '',
    stock: '',
    images: []
  }]);
  const [csvFile, setCsvFile] = useState(null);
  const [isImporting, setIsImporting] = useState(false);
  const [importProgress, setImportProgress] = useState(0);
  const [importResults, setImportResults] = useState(null);
  const [errors, setErrors] = useState([]);
  const fileInputRef = useRef();

  const categories = [
    'Electronics', 'Clothing', 'Home & Garden', 'Sports', 'Books',
    'Beauty', 'Automotive', 'Toys', 'Food', 'Health'
  ];

  const addProduct = () => {
    setProducts([...products, {
      name: '',
      description: '',
      price: '',
      category: '',
      stock: '',
      images: []
    }]);
  };

  const removeProduct = (index) => {
    if (products.length > 1) {
      setProducts(products.filter((_, i) => i !== index));
    }
  };

  const updateProduct = (index, field, value) => {
    const updatedProducts = [...products];
    updatedProducts[index][field] = value;
    setProducts(updatedProducts);
  };

  const handleCsvUpload = (event) => {
    const file = event.target.files[0];
    if (file) {
      setCsvFile(file);
      parseCsvFile(file);
    }
  };

  const parseCsvFile = (file) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const csv = e.target.result;
      const lines = csv.split('\n');
      const headers = lines[0].split(',').map(h => h.trim().toLowerCase());

      const parsedProducts = lines.slice(1).map(line => {
        const values = line.split(',');
        const product = {};

        headers.forEach((header, index) => {
          const value = values[index]?.trim() || '';
          switch (header) {
            case 'name':
            case 'product name':
              product.name = value;
              break;
            case 'description':
            case 'desc':
              product.description = value;
              break;
            case 'price':
              product.price = parseFloat(value) || '';
              break;
            case 'category':
            case 'cat':
              product.category = value;
              break;
            case 'stock':
            case 'quantity':
              product.stock = parseInt(value) || '';
              break;
            case 'images':
            case 'image':
              product.images = value ? value.split(';').map(img => img.trim()) : [];
              break;
            default:
              break;
          }
        });

        return product;
      }).filter(product => product.name); // Only include products with names

      setProducts(parsedProducts);
      setImportMethod('manual'); // Switch to manual view to show parsed data
    };
    reader.readAsText(file);
  };

  const validateProducts = () => {
    const validationErrors = [];

    products.forEach((product, index) => {
      const productErrors = [];

      if (!product.name?.trim()) {
        productErrors.push('Product name is required');
      }

      if (!product.description?.trim()) {
        productErrors.push('Description is required');
      }

      if (!product.price || product.price <= 0) {
        productErrors.push('Valid price is required');
      }

      if (!product.category?.trim()) {
        productErrors.push('Category is required');
      }

      if (!product.stock || product.stock < 0) {
        productErrors.push('Valid stock quantity is required');
      }

      if (productErrors.length > 0) {
        validationErrors.push({
          productIndex: index,
          productName: product.name || `Product ${index + 1}`,
          errors: productErrors
        });
      }
    });

    return validationErrors;
  };

  const importProducts = async () => {
    const validationErrors = validateProducts();

    if (validationErrors.length > 0) {
      setErrors(validationErrors);
      return;
    }

    setErrors([]);
    setIsImporting(true);
    setImportProgress(0);

    const results = {
      successful: 0,
      failed: 0,
      errors: []
    };

    try {
      for (let i = 0; i < products.length; i++) {
        const product = products[i];

        try {
          await addDoc(collection(db, 'products'), {
            name: product.name.trim(),
            description: product.description.trim(),
            price: parseFloat(product.price),
            category: product.category.trim(),
            stock: parseInt(product.stock),
            images: product.images || [],
            active: true,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp()
          });

          results.successful++;
        } catch (error) {
          results.failed++;
          results.errors.push({
            productName: product.name,
            error: error.message
          });
        }

        setImportProgress(((i + 1) / products.length) * 100);
      }

      setImportResults(results);

      if (results.successful > 0) {
        onImportComplete && onImportComplete();
      }
    } catch (error) {
      console.error('Import error:', error);
      setImportResults({
        successful: 0,
        failed: products.length,
        errors: [{ productName: 'General Error', error: error.message }]
      });
    } finally {
      setIsImporting(false);
    }
  };

  const downloadCsvTemplate = () => {
    const csvContent = [
      'name,description,price,category,stock,images',
      'Sample Product 1,This is a sample product description,29.99,Electronics,10,https://example.com/image1.jpg;https://example.com/image2.jpg',
      'Sample Product 2,Another product description,49.99,Clothing,5,https://example.com/image3.jpg'
    ].join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'product_import_template.csv';
    a.click();
    window.URL.revokeObjectURL(url);
  };

  const resetForm = () => {
    setProducts([{
      name: '',
      description: '',
      price: '',
      category: '',
      stock: '',
      images: []
    }]);
    setCsvFile(null);
    setImportResults(null);
    setErrors([]);
    setImportProgress(0);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  return (
    <div className="bulk-import-overlay">
      <div className="bulk-import-modal">
        <div className="modal-header">
          <h2>Bulk Product Import</h2>
          <button className="close-btn" onClick={onClose}>
            <FiX />
          </button>
        </div>

        <div className="modal-body">
          {!importResults ? (
            <>
              <div className="import-method-selector">
                <button
                  className={`method-btn ${importMethod === 'manual' ? 'active' : ''}`}
                  onClick={() => setImportMethod('manual')}
                >
                  <FiPlus />
                  Manual Entry
                </button>
                <button
                  className={`method-btn ${importMethod === 'csv' ? 'active' : ''}`}
                  onClick={() => setImportMethod('csv')}
                >
                  <FiUpload />
                  CSV Upload
                </button>
              </div>

              {importMethod === 'csv' && (
                <div className="csv-upload-section">
                  <div className="csv-controls">
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept=".csv"
                      onChange={handleCsvUpload}
                      className="csv-input"
                    />
                    <button className="template-btn" onClick={downloadCsvTemplate}>
                      <FiDownload />
                      Download Template
                    </button>
                  </div>
                  <div className="csv-info">
                    <p>Upload a CSV file with the following columns:</p>
                    <code>name, description, price, category, stock, images</code>
                    <p>Images should be separated by semicolons (;)</p>
                  </div>
                </div>
              )}

              {importMethod === 'manual' && (
                <div className="manual-entry-section">
                  <div className="products-header">
                    <h3>Products to Import ({products.length})</h3>
                    <button className="add-product-btn" onClick={addProduct}>
                      <FiPlus />
                      Add Product
                    </button>
                  </div>

                  <div className="products-list">
                    {products.map((product, index) => (
                      <div key={index} className="product-item">
                        <div className="product-header">
                          <h4>Product {index + 1}</h4>
                          {products.length > 1 && (
                            <button
                              className="remove-product-btn"
                              onClick={() => removeProduct(index)}
                            >
                              <FiX />
                            </button>
                          )}
                        </div>

                        <div className="product-fields">
                          <div className="field-row">
                            <div className="field-group">
                              <label>Product Name *</label>
                              <input
                                type="text"
                                value={product.name}
                                onChange={(e) => updateProduct(index, 'name', e.target.value)}
                                placeholder="Enter product name"
                              />
                            </div>
                            <div className="field-group">
                              <label>Category *</label>
                              <select
                                value={product.category}
                                onChange={(e) => updateProduct(index, 'category', e.target.value)}
                              >
                                <option value="">Select category</option>
                                {categories.map(cat => (
                                  <option key={cat} value={cat}>{cat}</option>
                                ))}
                              </select>
                            </div>
                          </div>

                          <div className="field-row">
                            <div className="field-group">
                              <label>Price ($) *</label>
                              <input
                                type="number"
                                step="0.01"
                                value={product.price}
                                onChange={(e) => updateProduct(index, 'price', e.target.value)}
                                placeholder="0.00"
                              />
                            </div>
                            <div className="field-group">
                              <label>Stock Quantity *</label>
                              <input
                                type="number"
                                value={product.stock}
                                onChange={(e) => updateProduct(index, 'stock', e.target.value)}
                                placeholder="0"
                              />
                            </div>
                          </div>

                          <div className="field-group full-width">
                            <label>Description *</label>
                            <textarea
                              value={product.description}
                              onChange={(e) => updateProduct(index, 'description', e.target.value)}
                              placeholder="Enter product description"
                              rows="3"
                            />
                          </div>

                          <div className="field-group full-width">
                            <label>Image URLs (optional)</label>
                            <input
                              type="text"
                              value={product.images.join('; ')}
                              onChange={(e) => updateProduct(index, 'images', e.target.value.split(';').map(img => img.trim()))}
                              placeholder="https://example.com/image1.jpg; https://example.com/image2.jpg"
                            />
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {errors.length > 0 && (
                <div className="validation-errors">
                  <h4><FiAlertCircle /> Validation Errors</h4>
                  {errors.map((error, index) => (
                    <div key={index} className="error-item">
                      <strong>{error.productName}:</strong>
                      <ul>
                        {error.errors.map((err, errIndex) => (
                          <li key={errIndex}>{err}</li>
                        ))}
                      </ul>
                    </div>
                  ))}
                </div>
              )}

              <div className="import-actions">
                <button className="cancel-btn" onClick={onClose}>
                  Cancel
                </button>
                <button className="reset-btn" onClick={resetForm}>
                  Reset
                </button>
                <button
                  className="import-btn"
                  onClick={importProducts}
                  disabled={isImporting}
                >
                  {isImporting ? (
                    <>
                      <FiLoader className="spin" />
                      Importing... ({Math.round(importProgress)}%)
                    </>
                  ) : (
                    <>
                      <FiUpload />
                      Import {products.length} Product{products.length !== 1 ? 's' : ''}
                    </>
                  )}
                </button>
              </div>

              {isImporting && (
                <div className="progress-bar">
                  <div
                    className="progress-fill"
                    style={{ width: `${importProgress}%` }}
                  />
                </div>
              )}
            </>
          ) : (
            <div className="import-results">
              <div className="results-header">
                <FiCheckCircle className="success-icon" />
                <h3>Import Complete</h3>
              </div>

              <div className="results-stats">
                <div className="stat-item success">
                  <span className="stat-number">{importResults.successful}</span>
                  <span className="stat-label">Successful</span>
                </div>
                <div className="stat-item error">
                  <span className="stat-number">{importResults.failed}</span>
                  <span className="stat-label">Failed</span>
                </div>
              </div>

              {importResults.errors.length > 0 && (
                <div className="results-errors">
                  <h4>Errors:</h4>
                  {importResults.errors.map((error, index) => (
                    <div key={index} className="error-detail">
                      <strong>{error.productName}:</strong> {error.error}
                    </div>
                  ))}
                </div>
              )}

              <div className="results-actions">
                <button className="close-results-btn" onClick={onClose}>
                  Close
                </button>
                <button className="import-more-btn" onClick={resetForm}>
                  Import More Products
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default BulkProductImport;