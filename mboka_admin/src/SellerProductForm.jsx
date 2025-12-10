import React, { useState, useEffect } from 'react';
import { formatNumber } from './utils/formatters';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { db, storage } from './firebaseConfig';
import { collection, addDoc, serverTimestamp, doc, getDoc, updateDoc, query, where, getDocs } from 'firebase/firestore';
import { ref, uploadBytesResumable, getDownloadURL } from 'firebase/storage';
import { FiPackage, FiDollarSign, FiHash, FiMapPin, FiPhone, FiCamera, FiCheckCircle, FiLoader, FiFileText, FiExternalLink, FiLogOut } from 'react-icons/fi';
import './SellerProductForm.css';
import VariantDialog from './components/VariantDialog';

function SellerProductForm() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const editId = searchParams.get('edit');
  const isEditMode = Boolean(editId);

  const [sellerApprovalStatus, setSellerApprovalStatus] = useState(null);

  useEffect(() => {
    // Check if seller is logged in
    const storedPhone = localStorage.getItem('sellerPhone');
    const storedPassword = localStorage.getItem('sellerPassword');
    if (!storedPhone || !storedPassword) {
      navigate('/seller-login');
      return;
    }

    // Check seller approval status
    checkSellerApprovalStatus(storedPhone);
  }, [navigate]);

  const checkSellerApprovalStatus = async (phone) => {
    try {
      const accountsRef = collection(db, 'seller_accounts');
      const q = query(accountsRef, where('phone', '==', phone));
      const querySnapshot = await getDocs(q);

      if (!querySnapshot.empty) {
        const accountData = querySnapshot.docs[0].data();
        const approvalStatus = accountData.approvalStatus || 'pending';
        setSellerApprovalStatus(approvalStatus);

        if (approvalStatus !== 'approved') {
          alert('Akaunti yako bado haijaidhinishwa na msimamizi. Huwezi kuwasilisha bidhaa mpaka uidhinishwe.');
          navigate('/seller-dashboard');
          return;
        } else {
          // Pre-fill form with seller's phone and location if not in edit mode
          if (!isEditMode) {
            setFormData(prev => ({
              ...prev,
              phoneNumber: accountData.phone || '',
              shopLocation: accountData.shopLocation || ''
            }));
          }
        }
      }
    } catch (error) {
      console.error('Error checking seller approval status:', error);
      alert('Imeshindikana kukagua hali ya akaunti yako.');
      navigate('/seller-dashboard');
    }
  };
  const [formData, setFormData] = useState({
    sellerName: '',
    productName: '',
    productDescription: '',
    price: '',
    quantity: '',
    shopLocation: '',
    phoneNumber: '',
    additionalNotes: '',
    agreeToTerms: false
  });

  const [images, setImages] = useState([]);
  const [variants, setVariants] = useState([]);
  const [isVariantDialogOpen, setIsVariantDialogOpen] = useState(false);
  const [editingVariant, setEditingVariant] = useState(null);
  const [editingVariantIndex, setEditingVariantIndex] = useState(null);
  const [loading, setLoading] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    // Load shop name from localStorage if available
    const storedShopName = localStorage.getItem('sellerShopName');
    if (storedShopName) {
      setFormData(prev => ({
        ...prev,
        sellerName: storedShopName
      }));
    }
  }, []);

  useEffect(() => {
    if (isEditMode && editId) {
      const loadSubmission = async () => {
        try {
          const docRef = doc(db, 'seller_submissions', editId);
          const docSnap = await getDoc(docRef);
          
          if (docSnap.exists()) {
            const data = docSnap.data();
            // Check if this submission belongs to the current seller
            const currentPhone = localStorage.getItem('sellerPhone');
            if (data.phoneNumber !== currentPhone) {
              setError('Huna ruhusa ya kuhariri wasilisho hili.');
              return;
            }
            
            // Only allow editing if status is pending_review
            if (data.status !== 'pending_review') {
              setError('Huwezi kuhariri wasilisho lililokwisha kaguliwa.');
              return;
            }
            
            setFormData({
              sellerName: data.sellerName || '',
              productName: data.productName || '',
              productDescription: data.productDescription || '',
              price: data.price?.toString() || '',
              quantity: data.quantity?.toString() || '',
              shopLocation: data.shopLocation || '',
              phoneNumber: data.phoneNumber || '',
              additionalNotes: data.additionalNotes || '',
              agreeToTerms: false // Reset terms for editing
            });
            
            // Set existing images
            if (data.images && Array.isArray(data.images)) {
              setImages(data.images.map(url => ({ url, isExisting: true })));
            }
            // Load variants if present
            setVariants(Array.isArray(data.variants) ? data.variants : []);
          } else {
            setError('Wasilisho halipatikani.');
          }
        } catch (error) {
          console.error('Error loading submission:', error);
          setError('Imeshindikana kupakia wasilisho.');
        }
      };
      
      loadSubmission();
    }
  }, [isEditMode, editId]);

  const handleInputChange = (e) => {
    const { name, value, type, checked } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : value
    }));
    setError('');
  };

  const handleImageUpload = (e) => {
    const files = Array.from(e.target.files);
    if (files.length + images.length > 5) {
      setError('Unaweza kupakia picha 5 tu kwa kila bidhaa');
      return;
    }

    const newImages = files.map(file => ({
      file,
      preview: URL.createObjectURL(file)
    }));

    setImages(prev => [...prev, ...newImages]);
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

  const handleSaveVariant = (newVariant) => {
    if (editingVariantIndex !== null) {
      const updated = [...variants];
      updated[editingVariantIndex] = newVariant;
      setVariants(updated);
    } else {
      setVariants(prev => [...prev, newVariant]);
    }
    closeVariantDialog();
  };

  const handleDeleteVariant = (index) => {
    if (!window.confirm('Are you sure you want to delete this variant?')) return;
    setVariants(prev => prev.filter((_, i) => i !== index));
  };

  const removeImage = (index) => {
    setImages(prev => prev.filter((_, i) => i !== index));
  };

  const uploadImages = async () => {
    if (images.length === 0) return [];

    // Separate existing images (URLs) from new images (files)
    const existingImages = images.filter(img => img.isExisting || typeof img === 'string');
    const newImages = images.filter(img => !img.isExisting && img.file);

    // Upload only new images
    let newImageUrls = [];
    if (newImages.length > 0) {
      const uploadPromises = newImages.map(async (image, index) => {
        const file = image.file;
        const storageRef = ref(storage, `seller_submissions/${Date.now()}_${index}_${file.name}`);
        
        const uploadTask = uploadBytesResumable(storageRef, file);
        
        return new Promise((resolve, reject) => {
          uploadTask.on(
            'state_changed',
            (snapshot) => {
              // Optional: Add upload progress if needed
            },
            (error) => {
              console.error('Upload error:', error);
              reject(error);
            },
            async () => {
              try {
                const downloadURL = await getDownloadURL(uploadTask.snapshot.ref);
                resolve(downloadURL);
              } catch (error) {
                reject(error);
              }
            }
          );
        });
      });

      newImageUrls = await Promise.all(uploadPromises);
    }

    // Combine existing image URLs with new uploaded URLs
    const allImageUrls = [
      ...existingImages.map(img => typeof img === 'string' ? img : img.url),
      ...newImageUrls
    ];

    return allImageUrls;
  };

  const uploadVariantImages = async () => {
    if (variants.length === 0) return [];

    const processedVariants = await Promise.all(
      variants.map(async (variant) => {
        const newVariant = { ...variant };

        // Check if image is a File object (needs uploading)
        if (newVariant.image instanceof File) {
          const file = newVariant.image;
          const storageRef = ref(storage, `variant_images/${Date.now()}_${file.name}`);
          
          const uploadTask = uploadBytesResumable(storageRef, file);
          
          return new Promise((resolve, reject) => {
            uploadTask.on(
              'state_changed',
              (snapshot) => {
                // Optional: Add upload progress if needed
              },
              (error) => {
                console.error('Variant image upload error:', error);
                reject(error);
              },
              async () => {
                try {
                  const downloadURL = await getDownloadURL(uploadTask.snapshot.ref);
                  newVariant.image = downloadURL;
                  resolve(newVariant);
                } catch (error) {
                  reject(error);
                }
              }
            );
          });
        }
        // If it's already a string (URL), keep it as is
        return newVariant;
      })
    );

    return processedVariants;
  };

  const handleLogout = () => {
    if (window.confirm('Are you sure you want to log out?')) {
      localStorage.removeItem('sellerPhone');
      localStorage.removeItem('sellerPassword');
      localStorage.removeItem('sellerShopName');
      navigate('/seller-login');
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!formData.sellerName || !formData.productName || !formData.price || !formData.quantity ||
        !formData.shopLocation || !formData.phoneNumber) {
      setError('Tafadhali jaza sehemu zote zinazohitajika');
      return;
    }

    if (!formData.agreeToTerms) {
      setError('Tafadhali kubali masharti ya kufanya kazi nasi');
      return;
    }

    if (!/^\d+$/.test(formData.quantity)) {
      setError('Idadi ya bidhaa lazima iwe namba');
      return;
    }

    if (!/^\d+(\.\d{1,2})?$/.test(formData.price)) {
      setError('Bei lazima iwe namba sahihi (mfano: 15000 au 15000.50)');
      return;
    }

    setLoading(true);
    setError('');

    try {
      // Upload images to Firebase Storage
      const imageUrls = await uploadImages();
      
      // Upload and process variant images
      const processedVariants = await uploadVariantImages();

      if (isEditMode) {
        // Update existing submission
        const docRef = doc(db, 'seller_submissions', editId);
        await updateDoc(docRef, {
          ...formData,
          images: imageUrls,
          variants: processedVariants,
          updatedAt: serverTimestamp(),
          price: parseFloat(formData.price),
          quantity: parseInt(formData.quantity)
        });
      } else {
        // Create new submission
        await addDoc(collection(db, 'seller_submissions'), {
          ...formData,
          images: imageUrls,
          variants: processedVariants,
          submittedAt: serverTimestamp(),
          status: 'pending_review',
          price: parseFloat(formData.price),
          quantity: parseInt(formData.quantity)
        });
      }

      setSubmitted(true);
    } catch (error) {
      console.error('Error submitting seller form:', error);
      setError('Imeshindikana kutuma. Tafadhali jaribu tena.');
    } finally {
      setLoading(false);
    }
  };

  if (submitted) {
    return (
      <div className="seller-form-container">
        <div className="success-animation">
          <div className="success-icon">
            <FiCheckCircle />
          </div>
          <h1 className="success-title">{isEditMode ? 'Mabadiliko Yamehifadhiwa!' : 'Asante kwa Maoni Yako!'}</h1>
          <p className="success-message">
            {isEditMode 
              ? 'Mabadiliko ya bidhaa yako yamehifadhiwa. Timu yetu itakagua na kuwasiliana nawe hivi karibuni.'
              : 'Tumeipokea maelezo ya bidhaa yako. Timu yetu itakagua na kuwasiliana nawe hivi karibuni kupitia namba ya simu uliyotoa.'
            }
          </p>
          <div className="success-features">
            <div className="feature-item">
              <FiCheckCircle />
              <span>{isEditMode ? 'Mabadiliko yamehifadhiwa' : 'Tutakagua bidhaa yako ndani ya siku 2-3'}</span>
            </div>
            <div className="feature-item">
              <FiPhone />
              <span>Tutawasiliana nawe kupitia namba uliyotoa</span>
            </div>
            <div className="feature-item">
              <FiPackage />
              <span>{isEditMode ? 'Subiri ukaguzi wa mabadiliko' : 'Ukikubali, tutaanza ushirikiano mara moja'}</span>
            </div>
          </div>
          <button
            className="submit-another-btn"
            onClick={() => {
              setSubmitted(false);
              setFormData({
                sellerName: '',
                productName: '',
                productDescription: '',
                price: '',
                quantity: '',
                shopLocation: '',
                phoneNumber: '',
                additionalNotes: '',
                agreeToTerms: false
              });
              setImages([]);
            }}
          >
            Wasilisha Bidhaa Nyingine
          </button>
          <a
            href="/seller-dashboard"
            className="view-submissions-btn"
            onClick={() => {
              // Store phone number for dashboard access
              localStorage.setItem('sellerPhone', formData.phoneNumber);
            }}
          >
            <FiExternalLink />
            Tazama Wasilisho Langu
          </a>
        </div>
      </div>
    );
  }

  return (
    <div className="seller-form-container seller-theme">
      <div className="form-header">
     
        <div className="header-icon">
          <FiPackage />
        </div>
        <h1>{isEditMode ? 'Hariri Wasilisho Lako' : 'Wasilisha Bidhaa Yako'}</h1>
        <p>{isEditMode ? 'Hariri maelezo ya bidhaa yako kabla admin hajakagua' : 'Jaza fomu hapa chini ili tuweze kukagua na kuanza kufanya kazi pamoja'}</p>
      </div>

      <form onSubmit={handleSubmit} className="seller-form">
        <div className="form-section">
          <h3><FiPhone /> Maelezo ya Mfanyabiashara</h3>

          <div className="form-group">
            <label htmlFor="sellerName">
              <FiPackage />
              Jina la Duka *
            </label>
            <input
              id="sellerName"
              name="sellerName"
              type="text"
              value={formData.sellerName}
              onChange={handleInputChange}
              placeholder="Jina la duka lako"
              required
              readOnly
            />
            <small className="field-note">Jina la duka uliloweka katika ukurasa wa kuanza</small>
          </div>

          <div className="form-row">
            <div className="form-group">
              <label htmlFor="phoneNumber">
                <FiPhone />
                Namba ya Simu *
              </label>
              <input
                id="phoneNumber"
                name="phoneNumber"
                type="tel"
                value={formData.phoneNumber}
                onChange={handleInputChange}
                placeholder="0755 123 456"
                required
              />
            </div>

            <div className="form-group">
              <label htmlFor="shopLocation">
                <FiMapPin />
                Mahali pa Duka/Lango *
              </label>
              <input
                id="shopLocation"
                name="shopLocation"
                type="text"
                value={formData.shopLocation}
                onChange={handleInputChange}
                placeholder="Mfano: Sokoni Kuu, Dar es Salaam"
                required
              />
            </div>
          </div>
        </div>

        <div className="form-section">
          <h3><FiPackage /> Maelezo ya Bidhaa</h3>

          <div className="form-group">
            <label htmlFor="productName">
              <FiPackage />
              Jina la Bidhaa *
            </label>
            <input
              id="productName"
              name="productName"
              type="text"
              value={formData.productName}
              onChange={handleInputChange}
              placeholder="Mfano: Sukari ya Kilo, Sabuni ya Aro, dvv."
              required
            />
          </div>

          <div className="form-group">
            <label htmlFor="productDescription">
              <FiFileText />
              Maelezo ya Bidhaa
            </label>
            <textarea
              id="productDescription"
              name="productDescription"
              value={formData.productDescription}
              onChange={handleInputChange}
              placeholder="Elezea bidhaa yako kwa undani (aina, ubora, n.k)"
              rows={3}
            />
          </div>

          <div className="form-row">
            <div className="form-group">
              <label htmlFor="price">
                <FiDollarSign />
                Bei Utakayotoa (TSH) *
              </label>
              <input
                id="price"
                name="price"
                type="number"
                step="0.01"
                min="0"
                value={formData.price}
                onChange={handleInputChange}
                placeholder="15000"
                required
              />
            </div>

            <div className="form-group">
              <label htmlFor="quantity">
                <FiHash />
                Idadi Inayopatikana *
              </label>
              <input
                id="quantity"
                name="quantity"
                type="number"
                min="1"
                value={formData.quantity}
                onChange={handleInputChange}
                placeholder="50"
                required
              />
            </div>
          </div>
        </div>

        <div className="form-section">
          <h3><FiCamera /> Picha za Bidhaa (Hiari)</h3>
          <div className="image-upload-section">
            <input
              type="file"
              id="imageUpload"
              multiple
              accept="image/*"
              onChange={handleImageUpload}
              style={{ display: 'none' }}
            />
            <label htmlFor="imageUpload" className="upload-btn">
              <FiCamera />
              Chagua Picha ({images.length}/5)
            </label>

            {images.length > 0 && (
              <div className="image-preview-grid">
                {images.map((image, index) => (
                  <div key={index} className="image-preview">
                    <img src={image.preview} alt={`Preview ${index + 1}`} />
                    <button
                      type="button"
                      className="remove-image"
                      onClick={() => removeImage(index)}
                    >
                      ×
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="form-section">
          <h3><FiFileText /> Maelezo Ya Ziada</h3>

          <div className="form-group">
            <label htmlFor="additionalNotes">
              <FiFileText />
              Maelezo Ya Ziada
            </label>
            <textarea
              id="additionalNotes"
              name="additionalNotes"
              value={formData.additionalNotes}
              onChange={handleInputChange}
              placeholder="Maelezo yoyote ya ziada kuhusu bidhaa au duka lako"
              rows={2}
            />
          </div>
        </div>

        <div className="form-section">
          <h3><FiPackage /> Aaina na Bei</h3>
          <div className="variants-header">
            <button type="button" className="btn-add-variant" onClick={() => openVariantDialog()}>Ongeza Aina</button>
          </div>
          <div className="variants-list">
            {variants.length === 0 ? <p>Hakuna varianti zilizoongezwa.</p> : variants.map((variant, idx) => {
              const typeKey = Object.keys(variant).find(k => k !== 'stock' && k !== 'others' && k !== 'price');
              const raw = variant.price != null && variant.price !== '' ? Number(variant.price) : 0;
              const display = formatNumber(raw);
              return (
                <div key={idx} className="variant-item">
                  <div className="variant-details">
                    <span className="variant-type">{typeKey}:</span>
                    <span className="variant-value">{variant[typeKey]}</span>
                    <span className="variant-stock">(Stock: {variant.stock})</span>
                    <span className="variant-price">• Price: {display}</span>
                  </div>
                  <div className="variant-actions">
                    <button type="button" className="edit-btn" onClick={() => openVariantDialog(variant, idx)}>Edit</button>
                    <button type="button" className="delete-btn" onClick={() => handleDeleteVariant(idx)}>Delete</button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="form-section terms-section">
          <h3>Masharti ya Ushirikiano</h3>
          <div className="terms-content">
            <div className="terms-text">
              <p><strong>Masharti Muhimu:</strong></p>
              <ul>
                <li>Bei uliyotoa ni ya mwisho na haiwezi kubadilishwa baada ya makubaliano</li>
                <li>Utatoa bidhaa kwa ubora unaofaa na wakati unaohitajika</li>
                <li>Utashirikiana na timu yetu kwa ufanisi na uaminifu</li>
                <li>Utazingatia sheria na kanuni zote za biashara</li>
                <li>Mawasiliano yatakuwa kupitia namba uliyotoa</li>
              </ul>
            </div>

            <div className="terms-agreement">
              <label className="checkbox-label">
                <input
                  type="checkbox"
                  name="agreeToTerms"
                  checked={formData.agreeToTerms}
                  onChange={handleInputChange}
                  required
                />
                <span className="checkmark"></span>
                Ninakubali kufanya kazi na Mboka Online Shopping kwa masharti yaliyo hapo juu
              </label>
            </div>

            
          </div>
        </div>

        {error && (
          <div className="error-message">
            {error}
          </div>
        )}

        <button
          type="submit"
          className="submit-btn"
          disabled={loading}
        >
          {loading ? (
            <>
              <FiLoader className="spin" />
              {isEditMode ? 'Inahifadhi...' : 'Inatuma...'}
            </>
          ) : (
            <>
              <FiCheckCircle />
              {isEditMode ? 'Hifadhi Mabadiliko' : 'Wasilisha Bidhaa'}
            </>
          )}
        </button>
        <VariantDialog 
          isOpen={isVariantDialogOpen} 
          onClose={closeVariantDialog} 
          onSave={handleSaveVariant} 
          variant={editingVariant}
          productImages={images.map(img => {
            if (img.isExisting || typeof img === 'string') {
              return typeof img === 'string' ? img : img.url;
            }
            return img.preview || '';
          }).filter(Boolean)}
        />
      </form>

      
    </div>

    
  );
}

export default SellerProductForm;