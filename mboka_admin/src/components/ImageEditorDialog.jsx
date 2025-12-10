import { useState, useEffect } from 'react';
import imageCompression from 'browser-image-compression';
import './ImageEditorDialog.css';

function ImageEditorDialog({ isOpen, onClose, onSave, file }) {
  const [originalSize, setOriginalSize] = useState(0);
  const [options, setOptions] = useState([]);
  const [selectedOption, setSelectedOption] = useState(null);
  const [isCompressing, setIsCompressing] = useState(false);

  useEffect(() => {
    if (file) {
      setOriginalSize(file.size);
      generateCompressionOptions(file);
    }
  }, [file]);

  const generateCompressionOptions = async (imageFile) => {
    setIsCompressing(true);
    const qualityOptions = [
      { name: 'High Quality', maxSizeMB: 1, maxWidthOrHeight: 1920 },
      { name: 'Medium Quality', maxSizeMB: 0.5, maxWidthOrHeight: 1280 },
      { name: 'Low Quality', maxSizeMB: 0.2, maxWidthOrHeight: 800 },
      { name: 'Very Low Quality', maxSizeMB: 0.05, maxWidthOrHeight: 480 },
    ];

    const generatedOptions = await Promise.all(
      qualityOptions.map(async (opt) => {
        try {
          const compressedFile = await imageCompression(imageFile, opt);
          return { ...opt, compressedFile, size: compressedFile.size };
        } catch (error) {
          console.error(`Error compressing for ${opt.name}:`, error);
          return { ...opt, compressedFile: null, size: -1 };
        }
      })
    );
    
    // Add original size as first option
    const allOptions = [
      { name: 'Original Size', compressedFile: imageFile, size: imageFile.size, isOriginal: true },
      ...generatedOptions.filter(opt => opt.size !== -1),
    ];
    
    setOptions(allOptions);
    // Pre-select the original size option
    setSelectedOption(allOptions[0]);

    setIsCompressing(false);
  };

  const formatBytes = (bytes, decimals = 2) => {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const dm = decimals < 0 ? 0 : decimals;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(dm)) + ' ' + sizes[i];
  };

  const handleSave = () => {
    if (selectedOption && selectedOption.compressedFile) {
      onSave(selectedOption.compressedFile);
    }
  };

  if (!isOpen) {
    return null;
  }

  return (
    <div className="image-editor-dialog-overlay">
      <div className="image-editor-dialog">
        <h2>Edit and Compress Image</h2>
        <div className="image-preview">
          {file && <img src={URL.createObjectURL(file)} alt="Original Preview" />}
        </div>
        <div className="compression-details">
          <p>Original Size: {formatBytes(originalSize)}</p>
          {isCompressing ? (
            <p>Calculating compression options...</p>
          ) : (
            <div className="options-list">
              <h3>Select image size:</h3>
              {options.map((option) => (
                <div
                  key={option.name}
                  className={`option-item ${selectedOption?.name === option.name ? 'selected' : ''}`}
                  onClick={() => setSelectedOption(option)}
                >
                  <span className="option-name">{option.name}</span>
                  <span className="option-size">{formatBytes(option.size)}</span>
                </div>
              ))}
            </div>
          )}
        </div>
        <div className="dialog-actions">
          <button onClick={onClose} className="btn-secondary">Cancel</button>
          <button onClick={handleSave} className="btn-primary" disabled={isCompressing || !selectedOption}>
            Save
          </button>
        </div>
      </div>
    </div>
  );
}

export default ImageEditorDialog;
