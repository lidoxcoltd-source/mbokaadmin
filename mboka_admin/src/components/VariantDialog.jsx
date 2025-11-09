import { useState, useEffect } from 'react';
import './VariantDialog.css';

function VariantDialog({ isOpen, onClose, onSave, variant }) {
  const [type, setType] = useState('');
  const [value, setValue] = useState('');
  const [stock, setStock] = useState('');
  const [others, setOthers] = useState('');

  useEffect(() => {
    if (variant) {
      // This is a simplified assumption. The Flutter code is more complex.
      // We'll assume the variant object has keys like 'type', 'value', 'stock', 'others'.
      // This will need to be adjusted based on the actual data structure.
      const typeKey = Object.keys(variant).find(k => k !== 'stock' && k !== 'others');
      setType(typeKey || '');
      setValue(variant[typeKey] || '');
      setStock(variant.stock?.toString() || '');
      setOthers(variant.others || '');
    } else {
      setType('');
      setValue('');
      setStock('');
      setOthers('');
    }
  }, [variant]);

  if (!isOpen) {
    return null;
  }

  const handleSave = () => {
    if (!type || !value || !stock) {
      alert('Please fill all variant fields.');
      return;
    }
    // The key of the variant will be the 'type'
    const newVariant = {
      [type]: value,
      stock: parseInt(stock, 10),
      others: others,
    };
    onSave(newVariant);
  };

  return (
    <div className="variant-dialog-overlay">
      <div className="variant-dialog">
        <h2>{variant ? 'Edit Variant' : 'Add Variant'}</h2>
        <div className="form-group">
          <label>Type (e.g., Rangi)</label>
          <input type="text" value={type} onChange={(e) => setType(e.target.value)} />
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
          <label>Others</label>
          <input type="text" value={others} onChange={(e) => setOthers(e.target.value)} />
        </div>
        <div className="dialog-actions">
          <button onClick={onClose} className="btn-cancel">Cancel</button>
          <button onClick={handleSave} className="btn-save">Save</button>
        </div>
      </div>
    </div>
  );
}

export default VariantDialog;
