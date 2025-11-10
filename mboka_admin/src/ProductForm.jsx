import { useState, useEffect, useRef } from 'react';

import { useParams, useNavigate } from 'react-router-dom';
import { db, storage } from './firebaseConfig';
import { doc, getDoc, addDoc, updateDoc, collection, serverTimestamp } from 'firebase/firestore';
import { ref, uploadBytesResumable, getDownloadURL } from 'firebase/storage';
import ReactQuill from 'react-quill-new';
import 'react-quill-new/dist/quill.snow.css';
import './ProductForm.css';
import VariantDialog from './components/VariantDialog';
import imageCompression from 'browser-image-compression';
import { useCollectionData } from './hooks';

function ProductForm() {
  const { productId } = useParams();
  const navigate = useNavigate();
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

  const quillRef = useRef(null);

  useEffect(() => {
    if (allCategories) setCategories(allCategories);
    if (tagsData) {
      const dropdowns = tagsData.find(d => d.id === 'dropdown_titles');
      if (dropdowns && dropdowns.titles) setTags([...new Set(dropdowns.titles)]);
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
            const subs = data.subcategories || [];
            setSubcategories(subs);
            setProduct(p => ({ ...p, subcategory: subs.length > 0 ? subs[0] : '' }));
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
          setProduct(p => ({ ...p, ...data, price: data.price?.toString() || '' }));
          setHtmlDescription(data.htmlDescription || '');
          // Read images from 'images' first, then fallback to 'imageUrls'
          const images = data.images || data.imageUrls || [];
          setExistingImageUrls(images);
          setVariants(data.variants || []);
        } else {
          console.error("No such product!");
          navigate('/products');
        }
        setLoading(false);
      };
      fetchProduct();
    }
  }, [productId, isEditMode, navigate]);

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    setProduct(prev => ({ ...prev, [name]: type === 'checkbox' ? checked : value }));
  };

  const handleCategoryChange = (e) => {
    const catId = e.target.value;
    const cat = categories.find(c => c.id === catId);
    setProduct(p => ({ ...p, categoryId: catId, categoryName: cat ? cat.name : '' }));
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
    if (editingVariantIndex !== null) {
      const updatedVariants = [...variants];
      updatedVariants[editingVariantIndex] = newVariant;
      setVariants(updatedVariants);
    } else {
      setVariants([...variants, newVariant]);
    }
    closeVariantDialog();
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
      setVariants(variants.filter((_, i) => i !== index));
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
        await addDoc(collection(db, 'products'), newProductData);
        alert('Product uploaded successfully!');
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
        <h2>{isEditMode ? 'Edit Product' : 'Create New Product'}</h2>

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
                      <select name="categoryId" value={product.categoryId} onChange={handleCategoryChange} required>
                        <option value="">Select Category</option>
                        {categories.map(cat => <option key={cat.id} value={cat.id}>{cat.name}</option>)}
                      </select>
                  </div>
                  <div className="form-group">
                      <label>Subcategory *</label>
                      <select name="subcategory" value={product.subcategory} onChange={handleChange} required disabled={!product.categoryId}>
                      <option value="">Select Subcategory</option>
                      {subcategories.map(sub => <option key={sub} value={sub}>{sub}</option>)}
                      </select>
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
                        {tags.map(tag => <option key={tag} value={tag}>{tag}</option>)}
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
                const typeKey = Object.keys(variant).find(k => k !== 'stock' && k !== 'others');
                return (
                  <div key={index} className="variant-item">
                    <div className="variant-details">
                      <span className="variant-type">{typeKey}:</span>
                      <span className="variant-value">{variant[typeKey]}</span>
                      <span className="variant-stock">(Stock: {variant.stock})</span>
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

      <VariantDialog isOpen={isVariantDialogOpen} onClose={closeVariantDialog} onSave={handleSaveVariant} variant={editingVariant} />
    </div>
  );
}

export default ProductForm;