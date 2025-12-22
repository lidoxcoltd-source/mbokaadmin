import { useState, useEffect, useRef, useMemo } from 'react';

import { useParams, useNavigate, useLocation } from 'react-router-dom';
import { db, storage } from './firebaseConfig';
import { doc, getDoc, addDoc, updateDoc, collection, serverTimestamp, arrayUnion } from 'firebase/firestore';
import { ref, uploadBytesResumable, getDownloadURL, uploadBytes } from 'firebase/storage';
import ReactQuill from 'react-quill-new';
import 'react-quill-new/dist/quill.snow.css';
import './ProductForm.css';
import { formatNumber } from './utils/formatters';
import VariantDialog from './components/VariantDialog';
import ImageEditorDialog from './components/ImageEditorDialog';
import imageCompression from 'browser-image-compression';
import { useCollectionData } from './hooks';
import { useAuthContext } from './auth/AuthContext';
import { DragDropContext, Droppable, Draggable } from '@hello-pangea/dnd';
import { FiPlus, FiImage, FiTrash2 } from 'react-icons/fi';
import CategoryFormDialog from './components/CategoryFormDialog.jsx';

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
    transportFeeLocal: '',
    transportFeeOther: '',
    deliveryTimeOther: '',
    availability: 'both',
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
  const [uploadProgress, setUploadProgress] = useState(0);

  const [isVariantDialogOpen, setIsVariantDialogOpen] = useState(false);
  const [editingVariant, setEditingVariant] = useState(null);
  const [editingVariantIndex, setEditingVariantIndex] = useState(null);

  const [imageQueue, setImageQueue] = useState([]);
  const [isImageEditorOpen, setIsImageEditorOpen] = useState(false);
  const [editingImageFile, setEditingImageFile] = useState(null);
  const [editingImageTarget, setEditingImageTarget] = useState(null); // {type:'existing'|'new', index}

  const [allCategories, categoriesLoading] = useCollectionData('categories');
  const [tagsData, tagsLoading] = useCollectionData('settings');

  const [categorySearchTerm, setCategorySearchTerm] = useState('');
  const [subcategorySearchTerm, setSubcategorySearchTerm] = useState('');

  const { user: currentUser } = useAuthContext();

  const filteredCategories = categories.filter(cat =>
    (cat.name || '').toLowerCase().includes(categorySearchTerm.toLowerCase())
  );

  const filteredSubcategories = subcategories.filter(sub => {
    const subName = typeof sub === 'object' && sub?.name ? sub.name : String(sub || '');
    return subName.toLowerCase().includes(subcategorySearchTerm.toLowerCase());
  });
  const [isCategoryDialogOpen, setIsCategoryDialogOpen] = useState(false);
  const [categoryDialogData, setCategoryDialogData] = useState(null);
  const [formattedPrice, setFormattedPrice] = useState('');
  const [formattedDiscount, setFormattedDiscount] = useState('');
  const [formattedStock, setFormattedStock] = useState('');
  const [formattedTransportFee, setFormattedTransportFee] = useState('');
  const [formattedTransportFeeLocal, setFormattedTransportFeeLocal] = useState('');
  const [formattedTransportFeeOther, setFormattedTransportFeeOther] = useState('');
  

  const handleThousandSeparator = (value) => {
    return formatNumber(value);
  };

  const quillRef = useRef(null);

  const makeStableId = (prefix, str, idx) => {
    // Create a stable id based on the string content (URL or src). Avoid using index
    // because index can change across renders and break drag ids.
    if (!str) return `${prefix}_${idx ?? Date.now()}`;
    let h = 0;
    for (let i = 0; i < str.length; i++) {
      h = ((h << 5) - h) + str.charCodeAt(i);
      h |= 0;
    }
    return `${prefix}_${Math.abs(h).toString(36)}`;
  };

  const productImagesForVariantDialog = useMemo(() => [
    ...existingImageUrls.map(url => ({ src: url, type: 'url' })),
    ...newImages.map(f => ({ src: f.src, type: 'file', file: f.file }))
  ], [existingImageUrls, newImages]);

  // Effect to process the image queue
  useEffect(() => {
    if (imageQueue.length > 0 && !isImageEditorOpen && !editingImageTarget) {
      setEditingImageFile(imageQueue[0]);
      setIsImageEditorOpen(true);
    }
  }, [imageQueue, isImageEditorOpen, editingImageTarget]);

  const combinedImages = [
    ...existingImageUrls.map((url) => ({ type: 'existing', src: url, id: makeStableId('existing', url) })),
    ...newImages.map((n) => ({ type: 'new', src: n.src, fileObject: n.file, id: n.id || makeStableId('new', n.src) }))
  ];

  const handleDeleteImage = (indexToDelete, imageType) => {
    if (imageType === 'existing') {
      setExistingImageUrls(prev => prev.filter((_, i) => i !== indexToDelete));
    } else {
      // For 'new' images, the index needs to be adjusted
      const adjustedIndex = indexToDelete - existingImageUrls.length;
      setNewImages(prev => {
        const removed = prev[adjustedIndex];
        if (removed && removed.src) {
          try { URL.revokeObjectURL(removed.src); } catch(e) { /* ignore */ }
        }
        return prev.filter((_, i) => i !== adjustedIndex);
      });
    }
  };
  
  const onDragEnd = (result) => {
    if (!result.destination) return;
  
    const items = Array.from(combinedImages);
    const [reorderedItem] = items.splice(result.source.index, 1);
    items.splice(result.destination.index, 0, reorderedItem);
  
    const newExisting = items
      .filter(item => item.type === 'existing')
      .map(item => item.src);
  
    const newNew = items
      .filter(item => item.type === 'new')
      .map(item => ({ file: item.fileObject, src: item.src, id: item.id }));
  
    setExistingImageUrls(newExisting);
    setNewImages(newNew);
  };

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
          setFormattedPrice(handleThousandSeparator(data.price?.toString() || ''));
          setFormattedDiscount(handleThousandSeparator(data.discount?.toString() || ''));
          setFormattedStock(handleThousandSeparator(data.stock?.toString() || ''));
          // Backwards compatibility: if product stored a single transportFee, map it to both local/other
          const tfLocal = data.transportFeeLocal ?? data.transportFee ?? '';
          const tfOther = data.transportFeeOther ?? data.transportFee ?? '';
          setFormattedTransportFee(handleThousandSeparator(data.transportFee?.toString() || ''));
          setFormattedTransportFeeLocal(handleThousandSeparator(tfLocal?.toString() || ''));
          setFormattedTransportFeeOther(handleThousandSeparator(tfOther?.toString() || ''));
          setProduct(p => ({
            ...p,
            transportFeeLocal: tfLocal?.toString() || '',
            transportFeeOther: tfOther?.toString() || '',
            availability: data.availability || 'both',
            deliveryTimeOther: data.deliveryTimeOther || ''
          }));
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
    if (name === 'price') {
      const rawValue = String(value).replace(/[^0-9.-]+/g, '');
      if (!isNaN(rawValue)) {
        setProduct(prev => ({ ...prev, [name]: rawValue }));
        setFormattedPrice(handleThousandSeparator(rawValue));
      } else if (value === '') {
        setProduct(prev => ({ ...prev, [name]: '' }));
        setFormattedPrice('');
      }
    } else if (name === 'discount') {
      const rawValue = String(value).replace(/[^0-9.-]+/g, '');
      if (!isNaN(rawValue) || rawValue === '') {
        setProduct(prev => ({ ...prev, [name]: rawValue }));
        setFormattedDiscount(handleThousandSeparator(rawValue));
      }
    } else if (name === 'transportFee') {
      const rawValue = String(value).replace(/[^0-9.-]+/g, '');
      if (!isNaN(rawValue) || rawValue === '') {
        setProduct(prev => ({ ...prev, [name]: rawValue }));
        setFormattedTransportFee(handleThousandSeparator(rawValue));
      }
    } else if (name === 'transportFeeLocal') {
      const rawValue = String(value).replace(/[^0-9.-]+/g, '');
      if (!isNaN(rawValue) || rawValue === '') {
        setProduct(prev => ({ ...prev, transportFeeLocal: rawValue }));
        setFormattedTransportFeeLocal(handleThousandSeparator(rawValue));
      }
    } else if (name === 'transportFeeOther') {
      const rawValue = String(value).replace(/[^0-9.-]+/g, '');
      if (!isNaN(rawValue) || rawValue === '') {
        setProduct(prev => ({ ...prev, transportFeeOther: rawValue }));
        setFormattedTransportFeeOther(handleThousandSeparator(rawValue));
      }
    } else if (name === 'stock') {
      const rawValue = String(value).replace(/[^0-9.-]+/g, '');
      if (!isNaN(rawValue) || rawValue === '') {
        setProduct(prev => ({ ...prev, [name]: rawValue }));
        setFormattedStock(handleThousandSeparator(rawValue));
      }
    } else {
      setProduct(prev => ({ ...prev, [name]: type === 'checkbox' ? checked : value }));
    }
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

  const handleImageChange = (e) => {
    const files = Array.from(e.target.files);
    if (files.length > 0) {
      setImageQueue(prev => [...prev, ...files]);
    }
    e.target.value = null; // Reset file input
  };
  
  const openEditorForImage = async (index) => {
    // index relates to combinedImages order (existing first, then new)
    if (index < existingImageUrls.length) {
      // existing image: fetch as blob and open editor
      const url = existingImageUrls[index];
      try {
        const res = await fetch(url);
        const blob = await res.blob();
        const filename = (url.split('/').pop() || `image_${Date.now()}`).split('?')[0];
        const fileObj = new File([blob], filename, { type: blob.type || 'image/jpeg' });
        setEditingImageTarget({ type: 'existing', index });
        setEditingImageFile(fileObj);
        setIsImageEditorOpen(true);
      } catch (err) {
        console.error('Failed to load image for editing', err);
        alert('Failed to load image for editing.');
      }
    } else {
      const newIndex = index - existingImageUrls.length;
      const entry = newImages[newIndex];
      if (entry && entry.file) {
        setEditingImageTarget({ type: 'new', index: newIndex });
        setEditingImageFile(entry.file);
        setIsImageEditorOpen(true);
      }
    }
  };

  const handleImageSave = (compressedFile) => {
    const obj = { file: compressedFile, src: URL.createObjectURL(compressedFile), id: `${Date.now()}_${compressedFile.name}` };
    if (editingImageTarget) {
      if (editingImageTarget.type === 'existing') {
        // remove the existing URL and add as a new image to be uploaded on save
        setExistingImageUrls(prev => prev.filter((_, i) => i !== editingImageTarget.index));
        setNewImages(prev => [...prev, obj]);
      } else if (editingImageTarget.type === 'new') {
        setNewImages(prev => {
          const copy = [...prev];
          copy[editingImageTarget.index] = obj;
          return copy;
        });
      }
      setEditingImageTarget(null);
      setEditingImageFile(null);
      setIsImageEditorOpen(false);
    } else {
      // queued mode
      setNewImages(prev => [...prev, obj]);
      // Dequeue the processed image and close the dialog
      setImageQueue(prev => prev.slice(1));
      setIsImageEditorOpen(false);
    }
  };

  const handleCloseImageEditor = () => {
    // Close the editor. If this was an ad-hoc edit (editingImageTarget), clear it.
    if (editingImageTarget) {
      setEditingImageTarget(null);
      setEditingImageFile(null);
      setIsImageEditorOpen(false);
    } else {
      // Dequeue the image without saving and close the dialog
      setImageQueue(prev => prev.slice(1));
      setIsImageEditorOpen(false);
    }
  };

  const uploadImageAndGetURL = async (imageFile) => {
    // This function can be used for any ad-hoc image upload
    setLoading(true);
    try {
      const compressed = await imageCompression(imageFile, {
        maxSizeMB: 1,
        maxWidthOrHeight: 1280,
        useWebWorker: true,
      });
      const storageRef = ref(storage, `variant_images/${Date.now()}_${compressed.name}`);
      await uploadBytes(storageRef, compressed);
      const downloadURL = await getDownloadURL(storageRef);
      return downloadURL;
    } catch (error) {
      console.error("Error uploading image:", error);
      alert("Failed to upload variant image.");
      return null;
    } finally {
      setLoading(false);
    }
  };

  const handleSaveVariant = async (newVariant) => {
    let finalVariant = { ...newVariant };
    
    // Check if the image is a new file that needs uploading
    if (finalVariant.image && finalVariant.image instanceof File) {
      const imageUrl = await uploadImageAndGetURL(finalVariant.image);
      if (imageUrl) {
        finalVariant.image = imageUrl;
      } else {
        // Handle upload failure, maybe by not closing the dialog
        return; 
      }
    }
  
    const save = async () => {
      let updatedVariants;
      if (editingVariantIndex !== null) {
        updatedVariants = [...variants];
        updatedVariants[editingVariantIndex] = finalVariant;
      } else {
        // Add a stable ID to new variants for proper React key management
        finalVariant._id = finalVariant._id || `variant_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
        updatedVariants = [...variants, finalVariant];
      }
      setVariants(updatedVariants);

      if (isEditMode) {
        try {
          // Remove _id before saving to Firebase (it's only for React rendering)
          const variantsToSave = updatedVariants.map(({ _id, ...rest }) => rest);
          await updateDoc(doc(db, 'products', productId), { variants: variantsToSave, timestamp: serverTimestamp() });
        } catch (err) {
          console.error('Failed to update variants in Firestore:', err);
          alert('Variant saved locally but failed to update on server.');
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
            const file = image.file;
            if (!file || !(file instanceof File)) {
              console.error('Invalid file object in newImages:', image);
              // Immediately reject if the file is missing or not a File object
              return reject(new Error(`An image is invalid and could not be uploaded.`));
            }
            const storageRef = ref(storage, `product_images/${Date.now()}_${file.name}`);
            const metadata = {
              contentType: file.type,
            };
            const uploadTask = uploadBytesResumable(storageRef, file, metadata);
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
                try {
                  const downloadURL = await getDownloadURL(uploadTask.snapshot.ref);
                  resolve(downloadURL);
                } catch (error) {
                  console.error("Failed to get download URL:", error);
                  reject(error);
                }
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
          transportFeeLocal: parseFloat(product.transportFeeLocal) || parseFloat(product.transportFee) || 0,
          transportFeeOther: parseFloat(product.transportFeeOther) || parseFloat(product.transportFee) || 0,
          // keep legacy field for compatibility
          transportFee: parseFloat(product.transportFeeLocal) || parseFloat(product.transportFeeOther) || parseFloat(product.transportFee) || 0,
          deliveryTimeOther: product.deliveryTimeOther || '',
          globe: product.globe ?? true,
          sold: product.sold ?? 0,
          rating: product.rating ?? 4.5,
          // Write to both fields for cross-app compatibility
          imageUrls: finalImageUrls,
          images: finalImageUrls,
          // Remove _id before saving to Firebase (it's only for React rendering)
          variants: variants.map(({ _id, ...rest }) => rest),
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
          transportFeeLocal: parseFloat(product.transportFeeLocal) || parseFloat(product.transportFee) || 0,
          transportFeeOther: parseFloat(product.transportFeeOther) || parseFloat(product.transportFee) || 0,
          // keep legacy field for compatibility
          transportFee: parseFloat(product.transportFeeLocal) || parseFloat(product.transportFeeOther) || parseFloat(product.transportFee) || 0,
          deliveryTimeOther: product.deliveryTimeOther || '',
          htmlDescription,
          // Write to both fields for cross-app compatibility
          imageUrls: finalImageUrls,
          images: finalImageUrls,
          // Remove _id before saving to Firebase (it's only for React rendering)
          variants: variants.map(({ _id, ...rest }) => rest),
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
                <input type="text" name="price" value={formattedPrice} onChange={handleChange} required />
              </div>
              <div className="form-group">
                <label>Discount (%)</label>
                <input type="text" name="discount" value={formattedDiscount} onChange={handleChange} />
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
                <input type="text" name="stock" value={formattedStock} onChange={handleChange} required />
              </div>
              <div className="form-group">
                <label>Availability</label>
                <select name="availability" value={product.availability} onChange={handleChange}>
                  <option value="both">Both (local & other)</option>
                  <option value="local">Local only</option>
                  <option value="other">Other locations</option>
                </select>
              </div>
              <div className="form-group">
                <label>Transport Fee (Local)</label>
                <input type="text" name="transportFeeLocal" value={formattedTransportFeeLocal} onChange={handleChange} required={product.availability === 'local'} />
              </div>
              <div className="form-group">
                <label>Transport Fee (Other)</label>
                <input type="text" name="transportFeeOther" value={formattedTransportFeeOther} onChange={handleChange} required={product.availability === 'other'} />
              </div>
              <div className="form-group">
                <label>Delivery Time (Other)</label>
                <input
                  type="text"
                  name="deliveryTimeOther"
                  value={product.deliveryTimeOther || ''}
                  onChange={handleChange}
                  placeholder="e.g. 2-3 days or 48 hours"
                  required={product.availability === 'other'}
                />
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
                      <input
                        type="text"
                        placeholder="Search categories..."
                        value={categorySearchTerm}
                        onChange={e => setCategorySearchTerm(e.target.value)}
                        className="category-search-input"
                      />
                      <div className="input-with-button">
                        <select name="categoryId" value={product.categoryId} onChange={handleCategoryChange} required>
                          <option value="">Select Category</option>
                          {filteredCategories.map(cat => {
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
                      <input
                        type="text"
                        placeholder="Search subcategories..."
                        value={subcategorySearchTerm}
                        onChange={e => setSubcategorySearchTerm(e.target.value)}
                        className="category-search-input"
                        disabled={!product.categoryId}
                      />
                      <div className="input-with-button">
                        <select name="subcategory" value={product.subcategory} onChange={handleChange} required disabled={!product.categoryId}>
                        <option value="">Select Subcategory</option>
                        {filteredSubcategories.map((sub, index) => {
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
                <input id="image-upload" type="file" multiple onChange={handleImageChange} accept="image/*" />
              </label>
              <DragDropContext onDragEnd={onDragEnd}>
                <Droppable droppableId="image-previews" direction="horizontal">
                  {(provided) => (
                    <div className="image-previews" {...provided.droppableProps} ref={provided.innerRef}>
                      {combinedImages.map((img, i) => (
                        <Draggable key={img.id} draggableId={img.id} index={i}>
                          {(provided, snapshot) => (
                            <div
                              ref={provided.innerRef}
                              {...provided.draggableProps}
                              {...provided.dragHandleProps}
                              className={`img-preview ${snapshot.isDragging ? 'dragging' : ''}`}
                            >
                              <img src={img.src} alt="Product" />
                              <button
                                type="button"
                                className="edit-img-btn"
                                onClick={() => openEditorForImage(i)}
                                title="Edit image"
                              >
                                <FiImage />
                              </button>
                              <button
                                type="button"
                                className="delete-img-btn"
                                onClick={() => handleDeleteImage(i, img.type)}
                                title="Delete image"
                              >
                                <FiTrash2 />
                              </button>
                            </div>
                          )}
                        </Draggable>
                      ))}
                      {provided.placeholder}
                    </div>
                  )}
                </Droppable>
              </DragDropContext>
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
                const typeKey = Object.keys(variant).find(k => k !== 'stock' && k !== 'others' && k !== 'price' && k !== 'image' && k !== '_id');
                const variantKey = variant._id || `variant_${index}`;
                return (
                  <div key={variantKey} className="variant-item">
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
                        const display = formatNumber(raw);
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
          <button type="submit" className="btn-primary submit-btn" disabled={loading || uploadProgress > 0}>
            {loading ? 'Saving...' : (isEditMode ? 'Update Product' : 'Upload Product')}
          </button>
        </div>
      </form>

      <VariantDialog
        isOpen={isVariantDialogOpen}
        onClose={closeVariantDialog}
        onSave={handleSaveVariant}
        variant={editingVariant}
        productImages={productImagesForVariantDialog}
      />

      <ImageEditorDialog
        isOpen={isImageEditorOpen}
        onClose={handleCloseImageEditor}
        onSave={handleImageSave}
        file={editingImageFile}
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



export default ProductForm;