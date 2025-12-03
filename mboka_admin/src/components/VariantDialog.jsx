import { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import './VariantDialog.css';

function VariantDialog({ isOpen, onClose, onSave, variant, productImages = [] }) {
  const firstInputRef = useRef(null);
  const [type, setType] = useState('');
  const [value, setValue] = useState('');
  const [stock, setStock] = useState('');
  const [price, setPrice] = useState('0');
  const [others, setOthers] = useState('');
  const [image, setImage] = useState('');

  useEffect(() => {
    if (variant) {
      // This is a simplified assumption. The Flutter code is more complex.
      // We'll assume the variant object has keys like 'type', 'value', 'stock', 'others'.
      // This will need to be adjusted based on the actual data structure.
      const typeKey = Object.keys(variant).find(k => k !== 'stock' && k !== 'others' && k !== 'price' && k !== 'image');
      setType(typeKey || '');
      setValue(variant[typeKey] || '');
      setStock(variant.stock?.toString() || '');
      setOthers(variant.others || '');
      setPrice(variant.price != null ? String(variant.price) : '0');
    } else {
      setType('');
      setValue('');
      setStock('');
      setOthers('');
      setPrice('0');
      setImage('');
    }
  }, [variant]);

  // Focus first input and prevent background scrolling when dialog opens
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

  const handleSave = () => {
    if (!type || !value || !stock) {
      alert('Please fill all variant fields.');
      return;
    }
    // The key of the variant will be the 'type'
    const newVariant = {
      [type]: value,
      stock: parseInt(stock, 10),
      others,
      image,
    };
    // Always include a numeric price (default 0)
    const parsed = parseFloat(price);
    newVariant.price = !isNaN(parsed) ? parsed : 0;
    onSave(newVariant);
  };

  const dialog = (
    <div className="variant-dialog-overlay" role="dialog" aria-modal="true">
      <div className="variant-dialog">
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
          <input type="number" step="100" min="0" value={price} onChange={(e) => setPrice(e.target.value)} />
        </div>
        <div className="form-group">
          <label>Others</label>
          <input type="text" value={others} onChange={(e) => setOthers(e.target.value)} />
        </div>
        {productImages.length > 0 && (
          <div className="form-group">
            <label>Variant Image</label>
            <div className="variant-image-selector">
              {productImages.map((imgUrl, idx) => (
                <img
                  key={idx}
                  src={imgUrl}
                  alt={`Product image ${idx + 1}`}
                  className={`variant-image-option ${image === imgUrl ? 'selected' : ''}`}
                  onClick={() => setImage(imgUrl)}
                  onKeyDown={(e) => e.key === 'Enter' && setImage(imgUrl)}
                  tabIndex={0}
                />
              ))}
            </div>
          </div>
        )}
        <div className="dialog-actions">
          <button onClick={onClose} className="btn-cancel">Cancel</button>
          <button onClick={handleSave} className="btn-save">Save</button>
        </div>
      </div>
    </div>
  );

  return createPortal(dialog, document.body);
}

export default VariantDialog;
