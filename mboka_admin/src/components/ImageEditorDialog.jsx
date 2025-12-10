import { useState, useEffect, useRef } from 'react';
import imageCompression from 'browser-image-compression';
import './ImageEditorDialog.css';

function ImageEditorDialog({ isOpen, onClose, onSave, file }) {
  const [originalSize, setOriginalSize] = useState(0);
  const [options, setOptions] = useState([]);
  const [selectedOption, setSelectedOption] = useState(null);
  const [isProcessing, setIsProcessing] = useState(false);

  // Crop & transform state
  const [cropEnabled, setCropEnabled] = useState(false);
  const [cropLeft, setCropLeft] = useState(0);
  const [cropTop, setCropTop] = useState(0);
  const [cropWidth, setCropWidth] = useState(100);
  const [cropHeight, setCropHeight] = useState(100);
  const [rotation, setRotation] = useState(0);
  const [previewDataUrl, setPreviewDataUrl] = useState(null);
  const [dragMode, setDragMode] = useState(null); // 'move' | 'resize-se' | null
  const [dragStart, setDragStart] = useState(null);
  const [lockedAspectRatio, setLockedAspectRatio] = useState(null); // null | ratio number
  const imgRef = useRef(null);
  const previewCanvasRef = useRef(null);

  useEffect(() => {
    if (file) {
      setOriginalSize(file.size);
      // reset transforms
      setCropEnabled(false);
      setCropLeft(0); setCropTop(0); setCropWidth(100); setCropHeight(100); setRotation(0);
      setPreviewDataUrl(null);
      // generate compression options from the original (or processed) file
      generateCompressionOptions();
    } else {
      setOptions([]);
      setSelectedOption(null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [file]);

  const formatBytes = (bytes, decimals = 2) => {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const dm = decimals < 0 ? 0 : decimals;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(dm)) + ' ' + sizes[i];
  };

  const loadImageElement = (src) => new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = (e) => reject(e);
    img.src = src;
  });

  // Produce an edited File (crop/rotate applied) — if no edits, returns original file
  const produceEditedFile = async () => {
    if (!file) return null;
    if (!cropEnabled && rotation === 0) return file;

    const objectUrl = URL.createObjectURL(file);
    const img = await loadImageElement(objectUrl);
    const nw = img.naturalWidth;
    const nh = img.naturalHeight;

    const sx = Math.round((cropLeft / 100) * nw);
    const sy = Math.round((cropTop / 100) * nh);
    const sw = Math.max(1, Math.round((cropWidth / 100) * nw));
    const sh = Math.max(1, Math.round((cropHeight / 100) * nh));

    // draw cropped region to temp canvas
    const tempCanvas = document.createElement('canvas');
    tempCanvas.width = sw;
    tempCanvas.height = sh;
    const tctx = tempCanvas.getContext('2d');
    tctx.drawImage(img, sx, sy, sw, sh, 0, 0, sw, sh);

    // if rotation is 0, return blob from tempCanvas
    const angle = rotation % 360;
    if (angle === 0) {
      const blob = await new Promise(res => tempCanvas.toBlob(res, file.type || 'image/png'));
      return new File([blob], `edited_${file.name}`, { type: blob.type });
    }

    const radians = angle * Math.PI / 180;
    const cos = Math.abs(Math.cos(radians));
    const sin = Math.abs(Math.sin(radians));
    const finalW = Math.ceil(sw * cos + sh * sin);
    const finalH = Math.ceil(sw * sin + sh * cos);

    const finalCanvas = document.createElement('canvas');
    finalCanvas.width = finalW;
    finalCanvas.height = finalH;
    const fctx = finalCanvas.getContext('2d');
    // move to center, rotate, draw
    fctx.translate(finalW / 2, finalH / 2);
    fctx.rotate(radians);
    fctx.drawImage(tempCanvas, -sw / 2, -sh / 2);

    const blob = await new Promise(res => finalCanvas.toBlob(res, file.type || 'image/png'));
    return new File([blob], `edited_${file.name}`, { type: blob.type });
  };

  // Update preview (small) for UI
  const updatePreview = async () => {
    if (!file) return;
    try {
      const edited = await produceEditedFile();
      const url = URL.createObjectURL(edited);
      setPreviewDataUrl(url);
    } catch (err) {
      console.error('Preview generation failed', err);
    }
  };

  // Aspect ratio presets
  const aspectRatioPresets = [
    { label: 'Free', ratio: null },
    { label: '1:1', ratio: 1 },
    { label: '4:3', ratio: 4/3 },
    { label: '16:9', ratio: 16/9 },
    { label: '3:2', ratio: 3/2 },
  ];

  const applyAspectRatio = (ratio) => {
    setLockedAspectRatio(ratio);
    if (ratio) {
      // adjust height to match width and ratio
      const newHeight = Math.round((cropWidth / ratio) * 100) / 100;
      setCropHeight(Math.min(newHeight, 100));
    }
  };

  // Handle drag on crop preview area
  const handleCropPreviewMouseDown = (e) => {
    if (!previewCanvasRef.current) return;
    const rect = previewCanvasRef.current.getBoundingClientRect();
    const x = (e.clientX - rect.left) / rect.width;
    const y = (e.clientY - rect.top) / rect.height;
    
    // Detect if dragging crop box or resize handle
    const resizeHandleSize = 0.08;
    const isNearSE = x > cropLeft + cropWidth - resizeHandleSize && y > cropTop + cropHeight - resizeHandleSize;
    const isInCrop = x >= cropLeft && x <= cropLeft + cropWidth && y >= cropTop && y <= cropTop + cropHeight;

    if (isNearSE) {
      setDragMode('resize-se');
    } else if (isInCrop) {
      setDragMode('move');
    }
    setDragStart({ x, y, cropLeft, cropTop, cropWidth, cropHeight });
  };

  const handleMouseMove = (e) => {
    if (!dragMode || !dragStart || !previewCanvasRef.current) return;

    const rect = previewCanvasRef.current.getBoundingClientRect();
    const x = (e.clientX - rect.left) / rect.width;
    const y = (e.clientY - rect.top) / rect.height;
    const dx = x - dragStart.x;
    const dy = y - dragStart.y;

    if (dragMode === 'move') {
      let newLeft = dragStart.cropLeft + dx * 100;
      let newTop = dragStart.cropTop + dy * 100;
      newLeft = Math.max(0, Math.min(newLeft, 100 - dragStart.cropWidth));
      newTop = Math.max(0, Math.min(newTop, 100 - dragStart.cropHeight));
      setCropLeft(Math.round(newLeft * 100) / 100);
      setCropTop(Math.round(newTop * 100) / 100);
    } else if (dragMode === 'resize-se') {
      let newWidth = dragStart.cropWidth + dx * 100;
      let newHeight = dragStart.cropHeight + dy * 100;
      newWidth = Math.max(10, Math.min(newWidth, 100 - dragStart.cropLeft));
      newHeight = Math.max(10, Math.min(newHeight, 100 - dragStart.cropTop));

      if (lockedAspectRatio && lockedAspectRatio > 0) {
        newHeight = Math.round((newWidth / lockedAspectRatio) * 100) / 100;
      }
      setCropWidth(Math.round(newWidth * 100) / 100);
      setCropHeight(Math.round(newHeight * 100) / 100);
    }
  };

  const handleMouseUp = () => {
    setDragMode(null);
    setDragStart(null);
  };

  useEffect(() => {
    if (dragMode) {
      document.addEventListener('mousemove', handleMouseMove);
      document.addEventListener('mouseup', handleMouseUp);
      return () => {
        document.removeEventListener('mousemove', handleMouseMove);
        document.removeEventListener('mouseup', handleMouseUp);
      };
    }
  }, [dragMode, dragStart, lockedAspectRatio]);

  useEffect(() => {
    // regenerate preview when transforms change
    let cancelled = false;
    (async () => {
      if (!file) return;
      if (!cropEnabled && rotation === 0) {
        setPreviewDataUrl(null);
        return;
      }
      try {
        const edited = await produceEditedFile();
        if (cancelled) return;
        const url = URL.createObjectURL(edited);
        setPreviewDataUrl(url);
      } catch (err) {
        console.error('Preview regen failed', err);
      }
    })();
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cropEnabled, cropLeft, cropTop, cropWidth, cropHeight, rotation]);


  const generateCompressionOptions = async () => {
    if (!file) return;
    setIsProcessing(true);
    try {
      const baseFile = await produceEditedFile();
      const qualityOptions = [
        { name: 'High Quality', maxSizeMB: 1, maxWidthOrHeight: 1920 },
        { name: 'Medium Quality', maxSizeMB: 0.5, maxWidthOrHeight: 1280 },
        { name: 'Low Quality', maxSizeMB: 0.2, maxWidthOrHeight: 800 },
        { name: 'Very Low Quality', maxSizeMB: 0.05, maxWidthOrHeight: 480 },
      ];

      const generatedOptions = await Promise.all(
        qualityOptions.map(async (opt) => {
          try {
            const compressedFile = await imageCompression(baseFile, opt);
            return { ...opt, compressedFile, size: compressedFile.size };
          } catch (error) {
            console.error(`Error compressing for ${opt.name}:`, error);
            return { ...opt, compressedFile: null, size: -1 };
          }
        })
      );

      const allOptions = [
        { name: 'Original / Edited (no compress)', compressedFile: baseFile, size: baseFile.size, isOriginal: true },
        ...generatedOptions.filter(opt => opt.size !== -1),
      ];
      setOptions(allOptions);
      setSelectedOption(allOptions[0]);
    } finally {
      setIsProcessing(false);
    }
  };

  const handleSave = async () => {
    if (!selectedOption) return;
    // selectedOption.compressedFile should be a File
    onSave(selectedOption.compressedFile);
  };

  if (!isOpen) return null;

  return (
    <div className="image-editor-dialog-overlay">
      <div className="image-editor-dialog">
        <div>
          <h2>Crop · Rotate · Compress</h2>
          <p className="dialog-subtitle">Edit, adjust quality, and save your image</p>
        </div>
        <div className="image-editor-main">
          <div className="image-preview">
            {previewDataUrl ? (
              <img src={previewDataUrl} alt="Edited Preview" />
            ) : (
              file && <img src={URL.createObjectURL(file)} alt="Original Preview" />
            )}
          </div>

          <div className="editor-controls">
            <label>
              <input type="checkbox" checked={cropEnabled} onChange={(e) => setCropEnabled(e.target.checked)} /> Enable Crop
            </label>
            {cropEnabled && (
              <>
                <div 
                  className="drag-crop-container"
                  onMouseDown={handleCropPreviewMouseDown}
                  ref={previewCanvasRef}
                  style={{
                    backgroundImage: file ? `url(${URL.createObjectURL(file)})` : 'none',
                    backgroundSize: 'contain',
                    backgroundRepeat: 'no-repeat',
                    backgroundPosition: 'center',
                    cursor: dragMode === 'move' ? 'grab' : dragMode === 'resize-se' ? 'nwse-resize' : 'crosshair',
                  }}
                >
                  <svg
                    className="crop-overlay"
                    viewBox="0 0 100 100"
                    preserveAspectRatio="none"
                  >
                    {/* Darken outside crop area */}
                    <defs>
                      <mask id="cropMask">
                        <rect width="100" height="100" fill="white" />
                        <rect x={cropLeft} y={cropTop} width={cropWidth} height={cropHeight} fill="black" />
                      </mask>
                    </defs>
                    <rect width="100" height="100" fill="rgba(0,0,0,0.5)" mask="url(#cropMask)" />
                    
                    {/* Crop box border */}
                    <rect x={cropLeft} y={cropTop} width={cropWidth} height={cropHeight} fill="none" stroke="#007bff" strokeWidth="0.5" />
                    
                    {/* Resize handle */}
                    <circle cx={cropLeft + cropWidth} cy={cropTop + cropHeight} r="1.5" fill="#007bff" />
                  </svg>
                </div>

                <div className="aspect-ratio-buttons">
                  <label>Aspect Ratio:</label>
                  <div className="ratio-buttons">
                    {aspectRatioPresets.map((preset) => (
                      <button
                        key={preset.label}
                        type="button"
                        className={`ratio-btn ${lockedAspectRatio === preset.ratio ? 'active' : ''}`}
                        onClick={() => applyAspectRatio(preset.ratio)}
                      >
                        {preset.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="control-row">
                  <label>Left: <input type="range" min="0" max="100" value={cropLeft} onChange={(e) => setCropLeft(Number(e.target.value))} /></label>
                  <label>Top: <input type="range" min="0" max="100" value={cropTop} onChange={(e) => setCropTop(Number(e.target.value))} /></label>
                </div>
                <div className="control-row">
                  <label>Width: <input type="range" min="10" max="100" value={cropWidth} onChange={(e) => setCropWidth(Number(e.target.value))} /></label>
                  <label>Height: <input type="range" min="10" max="100" value={cropHeight} onChange={(e) => setCropHeight(Number(e.target.value))} /></label>
                </div>
              </>
            )}

            <div className="control-row">
              <label>Rotation: <input type="range" min="-180" max="180" value={rotation} onChange={(e) => setRotation(Number(e.target.value))} /></label>
            </div>

            <div className="compression-details">
              <p>Original Size: {formatBytes(originalSize)}</p>
              {isProcessing ? (
                <p>Preparing options...</p>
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
            <div style={{marginTop: 8, display: 'flex', gap: '0.5rem'}}>
              <button onClick={updatePreview} className="btn-secondary">Update Preview</button>
              <button onClick={generateCompressionOptions} className="btn-secondary">Recompute Options</button>
            </div>
          </div>
        </div>

        <div className="dialog-actions">
          <div className="left-actions">
            <button onClick={onClose} className="btn-secondary">Cancel</button>
          </div>
          <button onClick={handleSave} className="btn-primary" disabled={isProcessing || !selectedOption}>Save Image</button>
        </div>
      </div>
    </div>
  );
}

export default ImageEditorDialog;
