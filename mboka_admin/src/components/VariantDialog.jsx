import { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import './VariantDialog.css';
import { FiUpload, FiTrash2 } from 'react-icons/fi';
import ImageEditorDialog from './ImageEditorDialog';
import { storage } from '../firebaseConfig';
import { ref as storageRef, uploadBytes, getDownloadURL } from 'firebase/storage';
import { formatNumber } from '../utils/formatters';

function VariantDialog({ isOpen, onClose, onSave, variant, productImages = [] }) {
  const firstInputRef = useRef(null);
  const fileInputRef = useRef(null);
  const [type, setType] = useState('');
  const [value, setValue] = useState('');
  const [stock, setStock] = useState('');
  const [price, setPrice] = useState('0');
    const [formattedPrice, setFormattedPrice] = useState('0');
  const [others, setOthers] = useState('');
  const [image, setImage] = useState(null); // Can be a URL string or a File object
  const [imagePreview, setImagePreview] = useState('');
  const [uploading, setUploading] = useState(false);

  const [isImageEditorOpen, setIsImageEditorOpen] = useState(false);
  const [imageToCompress, setImageToCompress] = useState(null);

  useEffect(() => {
    if (variant) {
      // Find a sensible property to use as the variant 'type' (e.g., color, size, storage)
      const excluded = new Set(['stock', 'others', 'price', 'image']);
      const candidateKeys = Object.keys(variant).filter(k => !excluded.has(k));
      // Prefer short string properties to avoid picking long product descriptions
      let typeKey = candidateKeys.find(k => typeof variant[k] === 'string' && variant[k].length > 0 && variant[k].length < 200);
      if (!typeKey) typeKey = candidateKeys[0] || 'option';
      setType(typeKey || '');
      const fallbackValue = variant.value || variant.name || variant.label || '';
      const chosenValue = (typeKey && variant[typeKey] != null) ? variant[typeKey] : fallbackValue;
      // Avoid assigning very long strings into the value field (likely a description)
      setValue(typeof chosenValue === 'string' && chosenValue.length > 1000 ? '' : chosenValue || '');
      setStock(variant.stock?.toString() || '');
      setOthers(variant.others || '');
      setPrice(variant.price != null ? String(variant.price) : '0');
      setFormattedPrice(formatNumber(variant.price != null ? Number(variant.price) : 0));
      setImage(variant.image || null);
    } else {
      // Reset for new variant
      setType('');
      setValue('');
      setStock('');
      setOthers('');
      setPrice('0');
      setImage(null);
      setFormattedPrice('0');
    }
  }, [variant]);

  useEffect(() => {
    // Update image preview
    if (image instanceof File) {
      setImagePreview(URL.createObjectURL(image));
    } else if (typeof image === 'string') {
      setImagePreview(image);
    } else {
      setImagePreview('');
    }
  }, [image]);

  useEffect(() => {
    if (!isOpen) return undefined;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const t = setTimeout(() => firstInputRef.current?.focus?.(), 40);
    return () => {
      clearTimeout(t);
      document.body.style.overflow = prevOverflow;
    };
  }, [isOpen]);

  if (!isOpen) return null;

  const handleSave = async () => {
    if (!type || !value || !stock) {
      alert('Please fill all variant fields.');
      return;
    }

    setUploading(true);
    try {
      const newVariant = {
        [type]: value,
        stock: parseInt(stock, 10),
        others,
        image: null,
      };

      // If image is a File, upload it to Firebase Storage first and get URL
      if (image instanceof File) {
        const safeName = image.name.replace(/[^a-zA-Z0-9._-]/g, '_');
        const path = `variant_images/${Date.now()}_${safeName}`;
        const sRef = storageRef(storage, path);
        await uploadBytes(sRef, image);
        const url = await getDownloadURL(sRef);
        newVariant.image = url;
      } else if (typeof image === 'string') {
        newVariant.image = image;
      } else {
        newVariant.image = null;
      }

      const parsed = parseFloat(price);
      newVariant.price = !isNaN(parsed) ? parsed : 0;
      onSave(newVariant);
    } catch (err) {
      console.error('Error uploading variant image:', err);
      alert('Failed to upload image. Please try again.');
    } finally {
      setUploading(false);
    }
  };

  const handleFileChange = (e) => {
    const file = e.target.files[0];
    if (!file) return;
    setImageToCompress(file);
    setIsImageEditorOpen(true);
  };

  const handleImageSaveFromEditor = (compressedFile) => {
    setImage(compressedFile);
    setIsImageEditorOpen(false);
    setImageToCompress(null);
  };

  const removeImage = () => {
    setImage(null);
  };

  const dialogContent = (
    <>
      <div className="variant-dialog-overlay" role="dialog" aria-modal="true" onClick={onClose}>
        <div className="variant-dialog" onClick={(e) => e.stopPropagation()}>
          <h2>{variant ? 'Edit Variant' : 'Add Variant'}</h2>
          <div className="form-group">
            <label>Type (e.g., Rangi)</label>
            <input ref={firstInputRef} type="text" value={type} onChange={(e) => setType(e.target.value)} />
          </div>
          <div className="form-group">
            <label>Value (e.g., Red)</label>
            <input type="text" value={value} onChange={(e) => setValue(e.target.value)} />
          </div>
          <div className="form-group">
            <label>Stock</label>
            <input type="number" value={stock} onChange={(e) => setStock(e.target.value)} />
          </div>
          <div className="form-group">
            <label>Price (Tsh) — increments of 100</label>
            <input
              type="text"
              value={formattedPrice}
              onChange={(e) => {
                const raw = String(e.target.value).replace(/[^0-9.-]+/g, '');
                setPrice(raw);
                setFormattedPrice(formatNumber(raw));
              }}
            />
          </div>
          <div className="form-group">
            <label>Others</label>
            <input type="text" value={others} onChange={(e) => setOthers(e.target.value)} />
          </div>

          <div className="form-group">
            <label>Variant Image</label>
            <div className="variant-image-area">
              {imagePreview ? (
                <div className="variant-image-preview">
                  <img src={imagePreview} alt="Variant" />
                  <button onClick={removeImage} className="remove-image-btn" aria-label="Remove Image">
                    <FiTrash2 />
                  </button>
                </div>
              ) : (
                <div className="variant-image-upload" onClick={() => fileInputRef.current?.click()}>
                  <FiUpload />
                  <span>Upload Image</span>
                </div>
              )}
              <input
                type="file"
                ref={fileInputRef}
                onChange={handleFileChange}
                accept="image/*"
                style={{ display: 'none' }}
              />
            </div>
          </div>
          
          {productImages.length > 0 && (
            <div className="form-group">
              <label>Or select from existing product images</label>
              <div className="variant-image-selector">
                {productImages.filter(img => img != null).map((imgObj, idx) => {
                  const imgSrc = typeof imgObj === 'string' ? imgObj : imgObj?.src;
                  const isSelected = typeof image === 'object' && image?.type === 'file' 
                    ? image.src === imgSrc 
                    : image === imgSrc;
                  return (
                    <img
                      key={idx}
                      src={imgSrc}
                      alt={`Product image ${idx + 1}`}
                      className={`variant-image-option ${isSelected ? 'selected' : ''}`}
                      onClick={() => {
                        // If it's a file object with a File, use that; otherwise use the URL string
                        if (typeof imgObj === 'object' && imgObj?.type === 'file' && imgObj?.file) {
                          setImage(imgObj.file);
                        } else {
                          setImage(imgSrc);
                        }
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          if (typeof imgObj === 'object' && imgObj?.type === 'file' && imgObj?.file) {
                            setImage(imgObj.file);
                          } else {
                            setImage(imgSrc);
                          }
                        }
                      }}
                      tabIndex={0}
                    />
                  );
                })}
              </div>
            </div>
          )}

          <div className="dialog-actions">
            <button onClick={onClose} className="btn-cancel" disabled={uploading}>Cancel</button>
            <button onClick={handleSave} className="btn-save" disabled={uploading}>{uploading ? 'Saving...' : 'Save'}</button>
          </div>
        </div>
      </div>
      <ImageEditorDialog
        isOpen={isImageEditorOpen}
        onClose={() => setIsImageEditorOpen(false)}
        onSave={handleImageSaveFromEditor}
        file={imageToCompress}
      />
    </>
  );

  return createPortal(dialogContent, document.body);
}

export default VariantDialog;
