import { useState, useEffect, useRef } from 'react';

import { useParams, useNavigate, useLocation } from 'react-router-dom';
import { db, storage } from './firebaseConfig';
import { doc, getDoc, addDoc, updateDoc, collection, serverTimestamp, arrayUnion } from 'firebase/firestore';
import { ref, uploadBytesResumable, getDownloadURL, uploadBytes } from 'firebase/storage';
import ReactQuill from 'react-quill-new';
import 'react-quill-new/dist/quill.snow.css';
import './ProductForm.css';
import VariantDialog from './components/VariantDialog';
import imageCompression from 'browser-image-compression';
import { useCollectionData } from './hooks';
import { useAuthContext } from './auth/AuthContext';
import { FiPlus, FiImage } from 'react-icons/fi';

function ProductForm() {
  const { productId } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const isEditMode = Boolean(productId);

  const [product, setProduct] = useState({
    name: '',
    description: '',
    price: '',
    discount: '',
    stock: '',
    transportFee: '',
    location: '',
    shopName: '',
    shopPhone: '',
    usedStatus: 'New',
    isActive: true,
    categoryId: '',
    categoryName: '',
    subcategory: '',
    tag: '',
  });
  const [htmlDescription, setHtmlDescription] = useState('');
  const [newImages, setNewImages] = useState([]);
  const [existingImageUrls, setExistingImageUrls] = useState([]);
  const [categories, setCategories] = useState([]);
  const [subcategories, setSubcategories] = useState([]);
  const [tags, setTags] = useState([]);
  const [variants, setVariants] = useState([]);
  const [loading, setLoading] = useState(false);
  const [isCompressing, setIsCompressing] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);

  const [isVariantDialogOpen, setIsVariantDialogOpen] = useState(false);
  const [editingVariant, setEditingVariant] = useState(null);
  const [editingVariantIndex, setEditingVariantIndex] = useState(null);

  const [allCategories, categoriesLoading] = useCollectionData('categories');
  const [tagsData, tagsLoading] = useCollectionData('settings');

  const { user: currentUser } = useAuthContext();
  const [isCategoryDialogOpen, setIsCategoryDialogOpen] = useState(false);
  const [categoryDialogData, setCategoryDialogData] = useState(null);

  const quillRef = useRef(null);

  useEffect(() => {
    if (allCategories) {
      const safeCategories = Array.isArray(allCategories) ? allCategories : [];
      setCategories(safeCategories);
    }
    if (tagsData) {
      const dropdowns = tagsData.find(d => d.id === 'dropdown_titles');
      if (dropdowns && dropdowns.titles) {
        const safeTags = Array.isArray(dropdowns.titles) ? [...new Set(dropdowns.titles)] : [];
        setTags(safeTags);
      }
    }
  }, [allCategories, tagsData]);

  useEffect(() => {
    const fetchSubcategories = async () => {
      if (product.categoryId) {
        try {
          const docRef = doc(db, 'categories', product.categoryId);
          const docSnap = await getDoc(docRef);
          if (docSnap.exists()) {
            const data = docSnap.data();
            const safeSubcategories = Array.isArray(data.subcategories) ? data.subcategories : [];
            setSubcategories(safeSubcategories);
            const firstSubName = safeSubcategories.length > 0 && typeof safeSubcategories[0] === 'object' && safeSubcategories[0]?.name 
              ? safeSubcategories[0].name 
              : '';
            setProduct(p => ({ ...p, subcategory: firstSubName }));
          } else {
            setSubcategories([]);
            setProduct(p => ({ ...p, subcategory: '' }));
          }
        } catch (error) {
          console.error("Error fetching subcategories:", error);
          setSubcategories([]);
          setProduct(p => ({ ...p, subcategory: '' }));
        }
      } else {
        setSubcategories([]);
        setProduct(p => ({ ...p, subcategory: '' }));
      }
    };
    fetchSubcategories();
  }, [product.categoryId]);

  useEffect(() => {
    if (isEditMode) {
      const fetchProduct = async () => {
        setLoading(true);
        const docRef = doc(db, 'products', productId);
        const docSnap = await getDoc(docRef);
        if (docSnap.exists()) {
          const data = docSnap.data();
          // Sanitize subcategory data - ensure it's a string, not an object
          const sanitizedData = {
            ...data,
            subcategory: typeof data.subcategory === 'object' && data.subcategory?.name 
              ? data.subcategory.name 
              : (typeof data.subcategory === 'string' ? data.subcategory : ''),
            price: data.price?.toString() || ''
          };
          setProduct(p => ({ ...p, ...sanitizedData }));
          setHtmlDescription(data.htmlDescription || '');
          // Read images from 'images' first, then fallback to 'imageUrls'
          const images = data.images || data.imageUrls || [];
          setExistingImageUrls(images);
          setVariants(Array.isArray(data.variants) ? data.variants : []);
        } else {
          console.error("No such product!");
          navigate('/products');
        }
        setLoading(false);
      };
      fetchProduct();
    }
  }, [productId, isEditMode, navigate]);

  // Handle data from seller submission
  useEffect(() => {
    if (location.state?.fromSubmission && location.state?.submissionData) {
      const submissionData = location.state.submissionData;
      setProduct(prev => ({
        ...prev,
        name: submissionData.name || '',
        description: submissionData.description || '',
        price: submissionData.price?.toString() || '',
        stock: submissionData.stock?.toString() || '',
        category: submissionData.category || '',
        shopName: submissionData.shopName || '',
        shopPhone: submissionData.sellerPhone || '',
        location: submissionData.location || '',
        submissionId: submissionData.submissionId || ''
      }));
      setHtmlDescription(submissionData.htmlDescription || '');
      setExistingImageUrls(submissionData.imageUrls || []);
    }
  }, [location.state]);

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    setProduct(prev => ({ ...prev, [name]: type === 'checkbox' ? checked : value }));
  };

  const handleCategoryChange = (e) => {
    const catId = e.target.value;
    const cat = categories.find(c => c.id === catId);
    setProduct(p => ({ ...p, categoryId: catId, categoryName: cat ? cat.name : '' }));
  };

  const handleOpenCategoryDialog = (mode, type, data = null) => {
    setCategoryDialogData({ mode, type, data });
    setIsCategoryDialogOpen(true);
  };

  const handleCloseCategoryDialog = () => {
    setIsCategoryDialogOpen(false);
    setCategoryDialogData(null);
  };

  const handleImageChange = async (e) => {
    const files = Array.from(e.target.files);
    if (!files.length) return;

    setIsCompressing(true);
    const compressionOptions = {
      maxSizeMB: 1,
      maxWidthOrHeight: 1024,
      useWebWorker: true,
    };

    try {
      const compressedFiles = await Promise.all(
        files.map(file => imageCompression(file, compressionOptions))
      );
      setNewImages(prevImages => [...prevImages, ...compressedFiles]);
    } catch (error) {
      console.error("Error during image compression:", error);
      alert("There was an error compressing the images.");
    } finally {
      setIsCompressing(false);
    }
  };

  const handleSaveVariant = (newVariant) => {
    const save = async () => {
      if (editingVariantIndex !== null) {
        const updatedVariants = [...variants];
        updatedVariants[editingVariantIndex] = newVariant;
        setVariants(updatedVariants);
        if (isEditMode) {
          try {
            await updateDoc(doc(db, 'products', productId), { variants: updatedVariants, timestamp: serverTimestamp() });
          } catch (err) {
            console.error('Failed to update variants in Firestore:', err);
            alert('Variant saved locally but failed to update on server.');
          }
        }
      } else {
        const updatedVariants = [...variants, newVariant];
        setVariants(updatedVariants);
        if (isEditMode) {
          try {
            await updateDoc(doc(db, 'products', productId), { variants: updatedVariants, timestamp: serverTimestamp() });
          } catch (err) {
            console.error('Failed to add variant to Firestore:', err);
            alert('Variant added locally but failed to update on server.');
          }
        }
      }
      closeVariantDialog();
    };
    save();
  };

  const openVariantDialog = (variant = null, index = null) => {
    setEditingVariant(variant);
    setEditingVariantIndex(index);
    setIsVariantDialogOpen(true);
  };

  const closeVariantDialog = () => {
    setEditingVariant(null);
    setEditingVariantIndex(null);
    setIsVariantDialogOpen(false);
  };

  const handleDeleteVariant = (index) => {
    if (window.confirm('Are you sure you want to delete this variant?')) {
      const updated = variants.filter((_, i) => i !== index);
      setVariants(updated);
      if (isEditMode) {
        (async () => {
          try {
            await updateDoc(doc(db, 'products', productId), { variants: updated, timestamp: serverTimestamp() });
          } catch (err) {
            console.error('Failed to remove variant from Firestore:', err);
            alert('Variant removed locally but failed to update on server.');
          }
        })();
      }
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      let newImageUrls = [];
      if (newImages.length > 0) {
        const uploadPromises = newImages.map(image => {
          return new Promise((resolve, reject) => {
            const storageRef = ref(storage, `product_images/${Date.now()}_${image.name}`);
            const metadata = {
              contentType: image.type,
            };
            const uploadTask = uploadBytesResumable(storageRef, image, metadata);

            uploadTask.on('state_changed',
              (snapshot) => {
                const progress = (snapshot.bytesTransferred / snapshot.totalBytes) * 100;
                setUploadProgress(progress);
              },
              (error) => {
                console.error("Upload failed:", error);
                reject(error);
              },
              async () => {
                const downloadURL = await getDownloadURL(uploadTask.snapshot.ref);
                resolve(downloadURL);
              }
            );
          });
        });
        newImageUrls = await Promise.all(uploadPromises);
      }

      const finalImageUrls = [...existingImageUrls, ...newImageUrls];

      if (isEditMode) {
        const productData = {
          ...product,
          price: parseFloat(product.price) || 0,
          stock: parseInt(product.stock, 10) || 0,
          discount: parseFloat(product.discount) || 0,
          htmlDescription,
          transportFee: parseFloat(product.transportFee) || 0,
          globe: product.globe ?? true,
          sold: product.sold ?? 0,
          rating: product.rating ?? 4.5,
          // Write to both fields for cross-app compatibility
          imageUrls: finalImageUrls,
          images: finalImageUrls,
          variants,
          timestamp: serverTimestamp(),
          name_lowercase: product.name.toLowerCase(),
        };
        await updateDoc(doc(db, 'products', productId), productData);
        alert('Product updated successfully!');
      } else {
        const newProductData = {
          ...product,
          price: parseFloat(product.price) || 0,
          stock: parseInt(product.stock, 10) || 0,
          discount: parseFloat(product.discount) || 0,
          transportFee: parseFloat(product.transportFee) || 0,
          htmlDescription,
          // Write to both fields for cross-app compatibility
          imageUrls: finalImageUrls,
          images: finalImageUrls,
          variants,
          createdAt: serverTimestamp(),
          timestamp: serverTimestamp(),
          name_lowercase: product.name.toLowerCase(),
          userId: null, // TODO: set from auth when available
          globe: true,
          sold: 0,
          rating: 4.5,
          isActive: product.isActive,
        };
        const productRef = await addDoc(collection(db, 'products'), newProductData);
        alert('Product uploaded successfully!');
        
        // Update submission status if this was converted from a seller submission
        if (location.state?.fromSubmission && product.submissionId) {
          try {
            await updateDoc(doc(db, 'seller_submissions', product.submissionId), {
              status: 'converted',
              convertedAt: serverTimestamp(),
              convertedProductId: productRef.id
            });
          } catch (updateError) {
            console.error("Error updating submission status:", updateError);
            // Don't show error to user as the product was created successfully
          }
        }
      }
      navigate('/products');
    } catch (error) {
      console.error("Error saving product: ", error);
      alert(`Error: ${error.message}`);
    } finally {
      setLoading(false);
      setUploadProgress(0);
    }
  };

  const handleQuillImageUpload = () => {
    const input = document.createElement('input');
    input.setAttribute('type', 'file');
    input.setAttribute('accept', 'image/*');
    input.click();
    input.onchange = async () => {
      const file = input.files?.[0];
      if (!file) return;
      try {
        const compressed = await imageCompression(file, {
          maxSizeMB: 1,
          maxWidthOrHeight: 1600,
          useWebWorker: true,
        }).catch(() => file);

        const storageRefPath = `description_images/${productId || 'new'}/${Date.now()}_${file.name}`;
        const storageRefObj = ref(storage, storageRefPath);
        const uploadTask = uploadBytesResumable(storageRefObj, compressed, { contentType: compressed.type || file.type });

        uploadTask.on(
          'state_changed',
          undefined,
          (error) => {
            console.error('Quill image upload failed:', error);
            alert('Failed to upload image to description.');
          },
          async () => {
            const downloadURL = await getDownloadURL(uploadTask.snapshot.ref);
            const quill = quillRef.current?.getEditor?.();
            if (!quill) return;
            const range = quill.getSelection();
            const index = range ? range.index : quill.getLength();
            quill.insertEmbed(index, 'image', downloadURL, 'user');
            quill.setSelection(index + 1);
          }
        );
      } catch (err) {
        console.error('Quill image upload error:', err);
        alert('Failed to upload image to description.');
      }
    };
  };

  const quillModules = {
    toolbar: {
      container: [
        [{ header: [1, 2, 3, 4, 5, 6, false] }],
        [{ font: [] }, { size: [] }],
        ['bold', 'italic', 'underline', 'strike', 'blockquote', 'code-block'],
        [{ color: [] }, { background: [] }],
        [{ script: 'sub' }, { script: 'super' }],
        [{ list: 'ordered' }, { list: 'bullet' }, { indent: '-1' }, { indent: '+1' }],
        [{ align: [] }],
        ['link', 'image', 'video'],
        ['clean'],
      ],
      handlers: {
        image: handleQuillImageUpload,
      },
    },
  };

  const quillFormats = [
    'header',
    'font',
    'size',
    'bold',
    'italic',
    'underline',
    'strike',
    'blockquote',
    'code-block',
    'color',
    'background',
    'script',
    'list',       // keep only 'list' (remove 'bullet')
    'indent',
    'align',
    'link',
    'image',
    'video',
  ];

  if ((loading && isEditMode) || categoriesLoading || tagsLoading) return <div className="loading-spinner">Loading...</div>;

  return (
    <div className="product-form-container">
      <form onSubmit={handleSubmit} className="product-form">
        <div className="form-header">
          <h2>{isEditMode ? 'Edit Product' : 'Create New Product'}</h2>
          {location.state?.fromSubmission && (
            <div className="submission-notice">
              <span className="notice-badge">From Seller Submission</span>
              <p>Review and edit the product details before publishing</p>
            </div>
          )}
        </div>

        <div className="panel">
          <div className="panel-header"><h3>Core Details</h3></div>
          <div className="panel-body">
            <div className="form-group">
              <label>Product Name *</label>
              <input type="text" name="name" value={product.name} onChange={handleChange} required />
            </div>
            <div className="form-group">
              <label>Short Description</label>
              <input type="text" name="description" value={product.description} onChange={handleChange} />
            </div>
            <div className="form-group">
              <label>Long Product Description</label>
              <ReactQuill
                theme="snow"
                value={htmlDescription}
                onChange={setHtmlDescription}
                modules={quillModules}
                formats={quillFormats}
                ref={quillRef}
              />
            </div>
          </div>
        </div>

        <div className="panel">
          <div className="panel-header"><h3>Pricing & Inventory</h3></div>
          <div className="panel-body">
            <div className="form-row">
              <div className="form-group">
                <label>Price *</label>
                <input type="number" name="price" value={product.price} onChange={handleChange} required />
              </div>
              <div className="form-group">
                <label>Discount (%)</label>
                <input type="number" name="discount" value={product.discount} onChange={handleChange} />
              </div>
            </div>
              <div className="form-group">
                  <label className="checkbox-label">
                      <input type="checkbox" name="isActive" checked={product.isActive} onChange={handleChange} />
                      Product is Active
                  </label>
              </div>
            <div className="form-row">
              <div className="form-group">
                <label>Stock *</label>
                <input type="number" name="stock" value={product.stock} onChange={handleChange} required />
              </div>
              <div className="form-group">
                <label>Transport Fee</label>
                <input type="number" name="transportFee" value={product.transportFee} onChange={handleChange} />
              </div>
            </div>
          </div>
        </div>
        
        <div className="panel">
            <div className="panel-header"><h3>Organization</h3></div>
            <div className="panel-body">
              <div className="form-row">
                  <div className="form-group">
                      <label>Category *</label>
                      <div className="input-with-button">
                        <select name="categoryId" value={product.categoryId} onChange={handleCategoryChange} required>
                          <option value="">Select Category</option>
                          {categories.map(cat => {
                            const catName = typeof cat === 'object' && cat?.name ? cat.name : String(cat || '');
                            return <option key={cat?.id || cat} value={cat?.id || cat}>{catName}</option>;
                          })}
                        </select>
                        <button
                          type="button"
                          className="btn-create"
                          onClick={() => handleOpenCategoryDialog('add', 'category')}
                          title="Create New Category"
                        >
                          <FiPlus /> Create Category
                        </button>
                      </div>
                  </div>
                  <div className="form-group">
                      <label>Subcategory *</label>
                      <div className="input-with-button">
                        <select name="subcategory" value={product.subcategory} onChange={handleChange} required disabled={!product.categoryId}>
                        <option value="">Select Subcategory</option>
                        {subcategories.map((sub, index) => {
                          const subName = typeof sub === 'object' && sub?.name ? sub.name : String(sub || '');
                          return <option key={index} value={subName}>{subName}</option>;
                        })}
                        </select>
                        {product.categoryId && (
                          <button
                            type="button"
                            className="btn-create"
                            onClick={() => handleOpenCategoryDialog('add', 'subcategory', { categoryId: product.categoryId })}
                            title="Create New Subcategory"
                          >
                            <FiPlus /> Create Subcategory
                          </button>
                        )}
                      </div>
                  </div>
              </div>
              <div className="form-row">
                  <div className="form-group">
                      <label>Used Status</label>
                      <select name="usedStatus" value={product.usedStatus} onChange={handleChange}>
                      <option value="New">New</option>
                      <option value="Used">Used</option>
                      </select>
                  </div>
                  <div className="form-group">
                      <label>Tag / Offer Type</label>
                      <select name="tag" value={product.tag} onChange={handleChange}>
                        <option value="">Select a Tag</option>
                        {tags.map(tag => {
                          const tagName = typeof tag === 'object' ? JSON.stringify(tag) : String(tag || '');
                          return <option key={tag} value={tagName}>{tagName}</option>;
                        })}
                      </select>
                  </div>
              </div>
              <div className="form-group">
                  <label>
                      <input type="checkbox" name="isActive" checked={product.isActive} onChange={handleChange} />
                      Product is Active
                  </label>
              </div>
            </div>
        </div>

        <div className="panel">
          <div className="panel-header"><h3>Media</h3></div>
          <div className="panel-body">
            <div className="form-group">
              <label>Product Images *</label>
              <label htmlFor="image-upload" className="image-upload-area">
                <p>Click or drag and drop to upload images</p>
                <input id="image-upload" type="file" multiple onChange={handleImageChange} accept="image/*" disabled={isCompressing} />
              </label>
              {isCompressing && <p className="compressing-text">Compressing images, please wait...</p>}
              <div className="image-previews">
                {existingImageUrls.map((url, i) => <div key={`ex-${i}`} className="img-preview"><img src={url} alt="Existing" /></div>)}
                {newImages.map((img, i) => <div key={`new-${i}`} className="img-preview"><img src={URL.createObjectURL(img)} alt="New" /></div>)}
              </div>
            </div>
          </div>
        </div>

        {uploadProgress > 0 && (
          <div className="panel">
            <div className="panel-header"><h3>Upload Progress</h3></div>
            <div className="panel-body">
              <progress value={uploadProgress} max="100" style={{width: '100%'}} />
              <p>{Math.round(uploadProgress)}% uploaded</p>
            </div>
          </div>
        )}

        <div className="panel">
          <div className="panel-header"><h3>Seller Information</h3></div>
          <div className="panel-body">
            <div className="form-row">
              <div className="form-group">
                <label>Location</label>
                <input type="text" name="location" value={product.location} onChange={handleChange} />
              </div>
              <div className="form-group">
                <label>Shop Name</label>
                <input type="text" name="shopName" value={product.shopName} onChange={handleChange} />
              </div>
            </div>
            <div className="form-row">
              <div className="form-group">
                <label>Shop Phone</label>
                <input type="tel" name="shopPhone" value={product.shopPhone} onChange={handleChange} />
              </div>
            </div>
          </div>
        </div>

        <div className="panel">
          <div className="panel-header">
            <div className="variants-header">
              <h3>Variants</h3>
              <button type="button" onClick={() => openVariantDialog()} className="btn-add-variant">Add Variant</button>
            </div>
          </div>
          <div className="panel-body">
            <div className="variants-list">
              {variants.length === 0 ? <p>No variants added.</p> : variants.map((variant, index) => {
                const typeKey = Object.keys(variant).find(k => k !== 'stock' && k !== 'others' && k !== 'price' && k !== 'image');
                return (
                  <div key={index} className="variant-item">
                    {variant.image && (
                      <img src={variant.image} alt="Variant" className="variant-image-thumbnail" />
                    )}
                    <div className="variant-details">
                      <div>
                        <span className="variant-type">{typeKey}:</span>
                        <span className="variant-value">{variant[typeKey]}</span>
                      </div>
                      <span className="variant-stock">(Stock: {variant.stock})</span>
                      {(() => {
                        const raw = variant.price != null && variant.price !== '' ? Number(variant.price) : 0;
                        if (!Number.isFinite(raw)) return null;
                        const isInt = Math.floor(raw) === raw;
                        const display = isInt ? String(raw) : raw.toFixed(2);
                        return <span className="variant-price">• Price: {display}</span>;
                      })()}
                    </div>
                    <div className="variant-actions">
                      <button type="button" className="edit-btn" onClick={() => openVariantDialog(variant, index)}>Edit</button>
                      <button type="button" className="delete-btn" onClick={() => handleDeleteVariant(index)}>Delete</button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        <div className="form-actions">
          <button type="submit" className="btn-primary submit-btn" disabled={loading || isCompressing || uploadProgress > 0}>
            {loading ? 'Saving...' : (isCompressing ? 'Compressing...' : (isEditMode ? 'Update Product' : 'Upload Product'))}
          </button>
        </div>
      </form>

      <VariantDialog
        isOpen={isVariantDialogOpen}
        onClose={closeVariantDialog}
        onSave={handleSaveVariant}
        variant={editingVariant}
        productImages={[...existingImageUrls, ...newImages.map(f => URL.createObjectURL(f))]}
      />

      {isCategoryDialogOpen && (
        <CategoryFormDialog
          isOpen={isCategoryDialogOpen}
          onClose={handleCloseCategoryDialog}
          currentUser={currentUser}
          {...categoryDialogData}
          onCategoryCreated={(updatedCategory) => {
            // Refresh categories after creation
            if (allCategories) {
              const updatedCategories = allCategories.map(cat =>
                cat.id === updatedCategory.id ? updatedCategory : cat
              );
              if (!allCategories.find(cat => cat.id === updatedCategory.id)) {
                // New category was added
                updatedCategories.push(updatedCategory);
              }
              setCategories(updatedCategories);
            }
            // If this was a subcategory operation, refresh subcategories
            if (categoryDialogData?.type === 'subcategory' && updatedCategory.id === product.categoryId) {
              const safeSubcategories = Array.isArray(updatedCategory.subcategories) 
                ? updatedCategory.subcategories 
                : [];
              setSubcategories(safeSubcategories);
            }
          }}
        />
      )}
    </div>
  );
}

// Category Form Dialog Component (copied from ManageCategories.jsx)
const CategoryFormDialog = ({ isOpen, onClose, mode, type, data, currentUser, onCategoryCreated }) => {
  const [name, setName] = useState(data?.name || '');
  const [imageFile, setImageFile] = useState(null);
  const [imagePreview, setImagePreview] = useState(data?.image || null);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [dragActive, setDragActive] = useState(false);
  const fileInputRef = useRef(null);

  useEffect(() => {
    const handleEsc = (e) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [onClose]);

  const title = `${mode === 'add' ? 'Add' : 'Edit'} ${type === 'category' ? 'Category' : 'Subcategory'}`;

  const handleImagePick = (file) => {
    if (!file) return;
    setImageFile(file);
    setImagePreview(URL.createObjectURL(file));
  };

  const onFileInputChange = (e) => handleImagePick(e.target.files[0]);

  const triggerFileDialog = () => {
    if (!isLoading) fileInputRef.current?.click();
  };

  const onKeyDownUpload = (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      triggerFileDialog();
    }
  };

  const onDragEnter = (e) => { e.preventDefault(); e.stopPropagation(); setDragActive(true); };
  const onDragLeave = (e) => { e.preventDefault(); e.stopPropagation(); setDragActive(false); };
  const onDragOver = (e) => { e.preventDefault(); e.stopPropagation(); };
  const onDrop = (e) => {
    e.preventDefault(); e.stopPropagation();
    setDragActive(false);
    if (e.dataTransfer.files?.[0]) handleImagePick(e.dataTransfer.files[0]);
  };

  const removeImage = () => {
    setImageFile(null);
    setImagePreview(null);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    if (!name || (!imageFile && mode === 'add' && !imagePreview)) {
      setErrorMsg('Name and image are required.');
      return;
    }
    setIsLoading(true);
    try {
      let imageUrl = data?.image;
      if (imageFile) {
        const storageRef = ref(storage, `category_images/${Date.now()}_${imageFile.name}`);
        await uploadBytes(storageRef, imageFile);
        imageUrl = await getDownloadURL(storageRef);
      }
      const payload = { name, image: imageUrl };
      if (type === 'category') {
        if (mode === 'add') {
          const docRef = await addDoc(collection(db, 'categories'), {
            ...payload,
            timestamp: serverTimestamp(),
            added_by: currentUser.uid,
            subcategories: [],
          });
          // Call the callback with the new category
          if (onCategoryCreated) {
            onCategoryCreated({ id: docRef.id, ...payload, subcategories: [] });
          }
        } else {
          await updateDoc(doc(db, 'categories', data.id), payload);
        }
      } else {
        // Handle subcategory creation/editing
        const categoryDocRef = doc(db, 'categories', data.categoryId);
        if (mode === 'add') {
          await updateDoc(categoryDocRef, { subcategories: arrayUnion(payload) });
        } else {
          // For editing subcategory, we need to replace the old one with the new one
          const categoryDoc = await getDoc(categoryDocRef);
          const existingSubcategories = categoryDoc.data().subcategories || [];
          const subIndex = existingSubcategories.findIndex(
            s => s.name === data.name && s.image === data.image
          );
          if (subIndex > -1) {
            existingSubcategories[subIndex] = payload;
            await updateDoc(categoryDocRef, { subcategories: existingSubcategories });
          }
        }
        // Refresh subcategories after creation/editing
        if (data.categoryId) {
          const updatedCategoryDoc = await getDoc(categoryDocRef);
          const updatedCategory = { id: data.categoryId, ...updatedCategoryDoc.data() };
          if (onCategoryCreated) {
            onCategoryCreated(updatedCategory);
          }
        }
      }
      onClose();
    } catch (error) {
      console.error(error);
      setErrorMsg(`Failed to ${mode} ${type}.`);
    } finally {
      setIsLoading(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="dialog-overlay" onClick={onClose} aria-modal="true" role="dialog">
      <div
        className="dialog-box"
        onClick={(e) => e.stopPropagation()}
        aria-label={title}
      >
        <div className="dialog-header">
          <h3>{title}</h3>
          <button
            type="button"
            className="icon-btn close-btn"
            onClick={onClose}
            aria-label="Close dialog"
          >×</button>
        </div>

        <form onSubmit={handleSubmit} className="dialog-form">
          <div className="form-group">
            <label>Name</label>
            <input
              type="text"
              value={name}
              placeholder="Enter name..."
              onChange={(e) => setName(e.target.value)}
              disabled={isLoading}
              required
            />
          </div>

          <div
            className={`form-group drop-zone ${dragActive ? 'drag-active' : ''}`}
            onDragEnter={onDragEnter}
            onDragOver={onDragOver}
            onDragLeave={onDragLeave}
            onDrop={onDrop}
          >
            <label>Image</label>
            <div className="drop-zone-inner">
              {imagePreview ? (
                <div className="preview-wrapper">
                  <img src={imagePreview} alt="Preview" className="image-preview" />
                  <div className="preview-actions">
                    <button
                      type="button"
                      onClick={triggerFileDialog}
                      className="icon-btn"
                    >
                      Change
                    </button>
                    <button type="button" onClick={removeImage} className="icon-btn danger">
                      Remove
                    </button>
                  </div>
                </div>
              ) : (
                <div
                  className="placeholder"
                  role="button"
                  tabIndex={0}
                  onClick={triggerFileDialog}
                  onKeyDown={onKeyDownUpload}
                >
                  <FiImage />
                  <p>Drag & drop or click to upload</p>
                </div>
              )}
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={onFileInputChange}
                disabled={isLoading}
              />
            </div>
          </div>

          {errorMsg && <div className="form-error" role="alert">{errorMsg}</div>}

          <div className="dialog-actions">
            <button
              type="button"
              className="btn-secondary"
              onClick={onClose}
              disabled={isLoading}
            >Cancel</button>
            <button
              type="submit"
              className="btn-primary"
              disabled={isLoading}
            >
              {isLoading ? 'Saving...' : 'Save'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default ProductForm;