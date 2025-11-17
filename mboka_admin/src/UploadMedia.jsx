import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { db, storage } from './firebaseConfig'; // assumes initialized
import {
  collection,
  addDoc,
  serverTimestamp,
  query,
  orderBy,
  onSnapshot,
  updateDoc,
  doc,
  deleteDoc,
  getDoc,
  setDoc,
  arrayUnion,
  arrayRemove
} from 'firebase/firestore';
import { ref, uploadBytesResumable, getDownloadURL, deleteObject } from 'firebase/storage';
import Cropper from 'react-easy-crop';
// FIX: use legacy css path (dist path not exported in your version)
// import 'react-easy-crop/dist/react-easy-crop.css';
import 'react-easy-crop/react-easy-crop.css';
import { FiX, FiUpload, FiImage, FiEdit2, FiTrash2, FiCopy, FiSearch, FiGrid, FiList, FiRefreshCcw } from 'react-icons/fi';
import './UploadMedia.css';

const RECOMMENDED_ASPECT = 2;      // slider recommended ratio W/H (≈2:1)
const RECOMMENDED_MIN_WIDTH = 1200;
const MEDIA_COLL = 'media_items';  // collection name you want to use
// Add an aggregate target compatible with Flutter controller:
const AGG_COLL = 'media';
const AGG_DOC_ID = 'mediaList';

function UploadMedia() {
  // Tag management
  const [tags, setTags] = useState([]);
  const [selectedTag, setSelectedTag] = useState('');
  const [creatingTag, setCreatingTag] = useState(false);

  // Media list
  const [media, setMedia] = useState([]);
  const [mediaLoading, setMediaLoading] = useState(true);

  // Filters
  const [tagFilter, setTagFilter] = useState(null);
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounce(search, 300);

  // View mode
  const [grid, setGrid] = useState(true);

  // Upload state
  const [file, setFile] = useState(null);
  const [fileURL, setFileURL] = useState('');
  const [rawImg, setRawImg] = useState(null); // Image object for dims
  const [dims, setDims] = useState({ w: null, h: null, aspect: null });
  const [isSlider, setIsSlider] = useState(true);
  const [progress, setProgress] = useState(null);
  const [uploading, setUploading] = useState(false);

  // Crop state
  const [showCropper, setShowCropper] = useState(false);
  const [crop, setCrop] = useState({ x: 0, y: 0 });
  const [zoom, setZoom] = useState(1);
  const [croppedAreaPixels, setCroppedAreaPixels] = useState(null);
  const imgRef = useRef(null);

  // Preview dialog
  const [previewUrl, setPreviewUrl] = useState('');

  // Track both sources and merge
  const [collMedia, setCollMedia] = useState([]);
  const [aggMedia, setAggMedia] = useState([]);
  const [collLoaded, setCollLoaded] = useState(false);
  const [aggLoaded, setAggLoaded] = useState(false);

  // + hold applied crop
  const [croppedBlob, setCroppedBlob] = useState(null);
  // + preview applied crop
  const [croppedURL, setCroppedURL] = useState('');

  useEffect(() => {
    // Fetch tag doc (settings/dropdown_titles) + dedupe
    const loadTags = async () => {
      const tagDocRef = doc(db, 'settings', 'dropdown_titles');
      const snap = await getDoc(tagDocRef);
      const titles = snap.exists() ? snap.data().titles || [] : [];
      const unique = Array.from(new Set(Array.isArray(titles) ? titles : []));
      setTags(unique);
      // Optional: persist deduped list back if changed
      if (snap.exists() && titles.length !== unique.length) {
        try {
          await updateDoc(tagDocRef, { titles: unique });
        } catch {}
      }
    };
    loadTags();
  }, []);

  useEffect(() => {
    // Live media list (collection)
    const q = query(collection(db, MEDIA_COLL), orderBy('createdAt', 'desc'));
    const unsub = onSnapshot(
      q,
      (snap) => {
        const items = snap.docs.map((d) => ({ id: d.id, ...d.data(), source: 'coll' }));
        setCollMedia(items);
        setCollLoaded(true);
      },
      () => setCollLoaded(true)
    );
    return () => unsub();
  }, []);

  useEffect(() => {
    // Live aggregate media array (media/mediaList)
    const aggRef = doc(db, AGG_COLL, AGG_DOC_ID);
    const unsub = onSnapshot(
      aggRef,
      (snap) => {
        const data = snap.data();
        const list = Array.isArray(data?.mediaUrls) ? data.mediaUrls : [];
        const items = list.map((it, idx) => ({
          id: `agg:${it.url}:${idx}`,
          url: it.url,
          tagName: it.tagName,
          source: 'agg'
        }));
        setAggMedia(items);
        setAggLoaded(true);
      },
      () => setAggLoaded(true)
    );
    return () => unsub();
  }, []);

  useEffect(() => {
    // Merge by URL, prefer collection items
    const byUrl = new Map();
    [...aggMedia, ...collMedia].forEach((item) => {
      if (!item?.url) return;
      if (!byUrl.has(item.url) || item.source === 'coll') byUrl.set(item.url, item);
    });
    setMedia(Array.from(byUrl.values()));
    setMediaLoading(!(collLoaded && aggLoaded));
  }, [aggMedia, collMedia, collLoaded, aggLoaded]);

  // Read selected file
  const handleFile = async (e) => {
    const f = e.target.files?.[0];
    if (!f) return;

    // Revoke any existing blob URLs and reset crop state
    if (fileURL) URL.revokeObjectURL(fileURL);
    if (croppedURL) URL.revokeObjectURL(croppedURL);
    setCroppedBlob(null);
    setCroppedURL('');
    setShowCropper(false);
    setCrop({ x: 0, y: 0 });
    setZoom(1);

    setFile(f);
    const url = URL.createObjectURL(f);
    setFileURL(url);

    // Load image for dimensions (do NOT revoke object URL here)
    const img = new Image();
    img.onload = () => {
      const w = img.naturalWidth;
      const h = img.naturalHeight;
      setDims({ w, h, aspect: +(w / h).toFixed(2) });
      setRawImg(img);
      // URL.revokeObjectURL(img.src); // removed: keep for preview/cropper
    };
    img.src = url;
  };

  const aspectOk = useMemo(() => {
    if (!dims.w || !dims.h) return false;
    const ratioDiff = Math.abs(dims.aspect - RECOMMENDED_ASPECT);
    const sizeOk = dims.w >= RECOMMENDED_MIN_WIDTH;
    return ratioDiff <= 0.15 && sizeOk;
  }, [dims]);

  // Create new tag
  const createTag = async () => {
    const t = prompt('Enter new tag name')?.trim();
    if (!t) return;
    if (tags.includes(t)) {
      setSelectedTag(t);
      return;
    }
    setCreatingTag(true);
    const tagDocRef = doc(db, 'settings', 'dropdown_titles');
    const snap = await getDoc(tagDocRef);
    if (!snap.exists()) {
      await setDoc(tagDocRef, { titles: [t] });
    } else {
      await updateDoc(tagDocRef, { titles: arrayUnion(t) });
    }
    setTags(prev => prev.includes(t) ? prev : [...prev, t]);
    setSelectedTag(t);
    setCreatingTag(false);
  };

  const onCropComplete = useCallback((_, croppedPixels) => {
    setCroppedAreaPixels(croppedPixels);
  }, []);

  const getCroppedBlob = async () => {
    if (!fileURL || !croppedAreaPixels) return null;
    const img = await createImage(fileURL);
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');

    // Round values for canvas drawing
    const cw = Math.round(croppedAreaPixels.width);
    const ch = Math.round(croppedAreaPixels.height);
    const cx = Math.round(croppedAreaPixels.x);
    const cy = Math.round(croppedAreaPixels.y);

    canvas.width = cw;
    canvas.height = ch;
    if (ctx) {
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(img, cx, cy, cw, ch, 0, 0, cw, ch);
    }

    // toBlob fallback for browsers that return null
    const mime = file?.type || 'image/jpeg';
    const quality = mime.includes('png') ? undefined : 0.95;
    return await new Promise((res) => {
      canvas.toBlob((blob) => {
        if (blob) return res(blob);
        // Fallback via dataURL
        const dataUrl = canvas.toDataURL(mime, quality);
        const arr = dataUrl.split(',');
        const bstr = atob(arr[1]);
        const m = arr[0].match(/:(.*?);/)[1] || mime;
        const n = bstr.length;
        const u8arr = new Uint8Array(n);
        for (let i = 0; i < n; i++) u8arr[i] = bstr.charCodeAt(i);
        res(new Blob([u8arr], { type: m }));
      }, mime, quality);
    });
  };

  // Apply crop -> set croppedBlob and preview URL, update dims, close cropper
  const applyCrop = async () => {
    if (!croppedAreaPixels) return;
    const blob = await getCroppedBlob();
    if (!blob) return;
    if (croppedURL) URL.revokeObjectURL(croppedURL);
    setCroppedBlob(blob);
    const url = URL.createObjectURL(blob);
    setCroppedURL(url);
    const dimsNew = await computeBlobDims(blob);
    setDims({ w: dimsNew.w, h: dimsNew.h, aspect: +(dimsNew.w / dimsNew.h).toFixed(2) });
    setShowCropper(false);
  };

  // Reset applied crop -> restore original preview/dims
  const resetAppliedCrop = () => {
    if (croppedURL) URL.revokeObjectURL(croppedURL);
    setCroppedBlob(null);
    setCroppedURL('');
    if (rawImg) {
      const w = rawImg.naturalWidth;
      const h = rawImg.naturalHeight;
      setDims({ w, h, aspect: +(w / h).toFixed(2) });
    }
  };

  const upload = async () => {
    if (!file) return;
    if (!selectedTag) {
      alert('Select a tag.');
      return;
    }
    setUploading(true);
    setProgress(0);
    try {
      // Prefer applied crop; if cropper is open and no applied crop, crop on-the-fly
      let uploadBlob = croppedBlob || file;
      if (!croppedBlob && showCropper && croppedAreaPixels) {
        const blob = await getCroppedBlob();
        if (blob) uploadBlob = blob;
      }

      const ext = (file.name.split('.').pop() || 'jpg').toLowerCase();
      const name = `media_${Date.now()}.${ext}`;
      const path = `${isSlider ? 'slider' : 'images'}/${name}`;
      const storageRef = ref(storage, path);
      const task = uploadBytesResumable(storageRef, uploadBlob);
      task.on('state_changed', (snap) => {
        setProgress(snap.bytesTransferred / snap.totalBytes);
      });
      await task;
      const url = await getDownloadURL(storageRef);
      const dimsToStore = await computeBlobDims(uploadBlob);
      await addDoc(collection(db, MEDIA_COLL), {
        url,
        tagName: selectedTag,
        isSlider,
        width: dimsToStore.w,
        height: dimsToStore.h,
        aspect: +(dimsToStore.w / dimsToStore.h).toFixed(2),
        createdAt: serverTimestamp()
      });

      // Mirror to Flutter-friendly aggregate: media/mediaList.mediaUrls = [{ url, tagName }]
      const aggRef = doc(db, AGG_COLL, AGG_DOC_ID);
      await setDoc(
        aggRef,
        {
          mediaUrls: arrayUnion({ url, tagName: selectedTag }),
          timestamp: serverTimestamp()
        },
        { merge: true }
      );

      resetFile();
    } catch (e) {
      console.error(e);
      alert('Upload failed.');
    } finally {
      setUploading(false);
      setProgress(null);
    }
  };

  const resetFile = () => {
    // Revoke any blob URLs
    if (fileURL) URL.revokeObjectURL(fileURL);
    if (croppedURL) URL.revokeObjectURL(croppedURL);
    setCroppedBlob(null);
    setCroppedURL('');
    setFile(null);
    setFileURL('');
    setRawImg(null);
    setDims({ w: null, h: null, aspect: null });
    setShowCropper(false);
    setCrop({ x: 0, y: 0 });
    setZoom(1);
    setCroppedAreaPixels(null);
  };

  const filtered = useMemo(() => {
    const term = debouncedSearch.trim().toLowerCase();
    return media.filter(m => {
      const tagOk = tagFilter == null || m.tagName === tagFilter;
      const searchOk =
        !term ||
        (m.tagName || '').toLowerCase().includes(term) ||
        (m.url || '').toLowerCase().includes(term);
      return tagOk && searchOk;
    });
  }, [media, tagFilter, debouncedSearch]);

  const editTag = async (m) => {
    const newTag = prompt('Update tag name', m.tagName)?.trim();
    if (!newTag || newTag === m.tagName) return;

    if (m.source === 'agg') {
      // Aggregate-only: update array values
      try {
        const aggRef = doc(db, AGG_COLL, AGG_DOC_ID);
        await updateDoc(aggRef, { mediaUrls: arrayRemove({ url: m.url, tagName: m.tagName }) });
        await updateDoc(aggRef, { mediaUrls: arrayUnion({ url: m.url, tagName: newTag }) });
        if (!tags.includes(newTag)) setTags((prev) => [...prev, newTag]);
      } catch {}
      return;
    }

    // Collection-backed: update doc + mirror aggregate
    await updateDoc(doc(db, MEDIA_COLL, m.id), { tagName: newTag });
    if (!tags.includes(newTag)) setTags((prev) => [...prev, newTag]);
    try {
      const aggRef = doc(db, AGG_COLL, AGG_DOC_ID);
      await updateDoc(aggRef, { mediaUrls: arrayRemove({ url: m.url, tagName: m.tagName }) });
      await updateDoc(aggRef, { mediaUrls: arrayUnion({ url: m.url, tagName: newTag }) });
    } catch {}
  };

  const deleteMedia = async (m) => {
    if (!window.confirm('Delete media permanently?')) return;

    // Best-effort delete storage file by URL path
    try {
      const pathMatch = /\/o\/([^?]+)\?/.exec(m.url || '');
      if (pathMatch) {
        const pathDecoded = decodeURIComponent(pathMatch[1]);
        await deleteObject(ref(storage, pathDecoded));
      }
    } catch (e) {
      console.warn('Storage delete failed (continuing):', e);
    }

    if (m.source === 'agg') {
      // Aggregate-only: remove from array
      try {
        const aggRef = doc(db, AGG_COLL, AGG_DOC_ID);
        await updateDoc(aggRef, { mediaUrls: arrayRemove({ url: m.url, tagName: m.tagName || '' }) });
      } catch {}
      return;
    }

    // Collection-backed: delete doc + mirror aggregate
    await deleteDoc(doc(db, MEDIA_COLL, m.id));
    try {
      const aggRef = doc(db, AGG_COLL, AGG_DOC_ID);
      await updateDoc(aggRef, { mediaUrls: arrayRemove({ url: m.url, tagName: m.tagName || '' }) });
    } catch {}
  };

  const copyUrl = (url) => {
    navigator.clipboard.writeText(url).then(() => {
      alert('Copied URL');
    });
  };

  // Memoized uniqueTags for rendering safeguards (in case tags mutated elsewhere)
  const uniqueTags = useMemo(() => Array.from(new Set(tags)), [tags]);

  return (
    <div className="upload-media-page">
      <header className="page-header slim">
        <h1>Upload Media</h1>
        <div style={{ display: 'flex', gap: 8 }}>
          <button
            className="btn-ghost small"
            onClick={() => setGrid(g => !g)}
            title="Toggle layout"
          >
            {grid ? <FiList /> : <FiGrid />} {grid ? 'List' : 'Grid'}
          </button>
          <button
            className="btn-ghost small"
            onClick={() => {
              setSearch('');
              setTagFilter(null);
            }}
            title="Clear filters"
          >
            <FiRefreshCcw /> Reset
          </button>
        </div>
      </header>

      {/* Tag + file picker */}
      <div className="panel-block" style={{ padding: 24 }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 20, marginBottom: 20 }}>
          <div style={{ minWidth: 200, flex: '1 1 240px' }}>
            <label className="form-label">Tag</label>
            <div style={{ display: 'flex', gap: 8 }}>
              <select
                value={selectedTag}
                onChange={e => setSelectedTag(e.target.value)}
                className="form-select"
                style={{ flex: 1 }}
              >
                <option value="">Select tag</option>
                {uniqueTags.map(t => <option key={t} value={t}>{t}</option>)}
              </select>
              <button
                className="btn-primary"
                disabled={creatingTag}
                onClick={createTag}
                type="button"
                style={{ padding: '12px 16px' }}
              >
                + Tag
              </button>
            </div>
          </div>

          <div style={{ flex: '1 1 280px' }}>
            <label className="form-label">Image File</label>
            <input
              type="file"
              accept="image/*"
              onChange={handleFile}
              className="form-input"
            />
          </div>

          <div style={{ minWidth: 160 }}>
            <label className="form-label">Slider Banner</label>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 8 }}>
              <input
                type="checkbox"
                checked={isSlider}
                onChange={e => setIsSlider(e.target.checked)}
                id="sliderToggle"
                style={{ width: 18, height: 18 }}
              />
              <label htmlFor="sliderToggle" style={{ fontSize: 14, cursor: 'pointer' }}>
                Recommended 2:1 aspect ratio
              </label>
            </div>
          </div>
        </div>

        {file && (
          <div style={{ marginTop: 24, padding: 20, background: 'rgba(0,123,255,0.02)', borderRadius: 12, border: '1px solid rgba(0,123,255,0.1)' }}>
            <div style={{ display: 'flex', gap: 20, alignItems: 'flex-start' }}>
              <div
                style={{
                  width: 180,
                  height: 120,
                  border: '2px solid var(--border-color)',
                  borderRadius: 12,
                  overflow: 'hidden',
                  position: 'relative',
                  boxShadow: '0 4px 12px rgba(0,0,0,0.1)'
                }}
              >
                <img
                  src={croppedURL || fileURL}
                  alt="preview"
                  style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                />
              </div>
              <div style={{ flex: 1 }}>
                <div style={{ fontSize: 14, marginBottom: 8 }}>
                  <strong>Dimensions:</strong> {dims.w}×{dims.h} • <strong>Aspect:</strong> {dims.aspect || '—'}
                </div>
                {isSlider && (
                  <div
                    className={`aspect-indicator ${aspectOk ? 'aspect-good' : 'aspect-warning'}`}
                    style={{ marginBottom: 12 }}
                  >
                    {aspectOk
                      ? '✓ Perfect for slider'
                      : `⚠️ Use ~${RECOMMENDED_MIN_WIDTH}x${Math.round(RECOMMENDED_MIN_WIDTH / RECOMMENDED_ASPECT)} (2:1)`}
                  </div>
                )}
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    className="btn-ghost"
                    onClick={() => setShowCropper(c => !c)}
                  >
                    {showCropper ? 'Cancel Crop' : 'Crop Image'}
                  </button>
                  <button
                    type="button"
                    className="btn-ghost"
                    onClick={applyCrop}
                    disabled={!croppedAreaPixels}
                    title="Apply current crop"
                  >
                    Apply Crop
                  </button>
                  <button
                    type="button"
                    className="btn-ghost"
                    onClick={resetAppliedCrop}
                    disabled={!croppedURL}
                    title="Reset applied crop"
                  >
                    Reset Crop
                  </button>
                  <button
                    type="button"
                    className="btn-danger"
                    onClick={resetFile}
                  >
                    <FiX /> Remove
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {showCropper && fileURL && (
          <div className="cropper-container" style={{ marginTop: 20 }}>
            <Cropper
              image={fileURL}
              crop={crop}
              zoom={zoom}
              aspect={isSlider ? RECOMMENDED_ASPECT : 16 / 9}
              onCropChange={setCrop}
              onZoomChange={setZoom}
              onCropComplete={onCropComplete}
              objectFit="contain"
            />
            <div style={{ position: 'absolute', bottom: 16, left: 16, display: 'flex', gap: 12, alignItems: 'center' }}>
              <input
                type="range"
                min={1}
                max={3}
                step={0.01}
                value={zoom}
                onChange={e => setZoom(+e.target.value)}
                style={{ width: 120 }}
              />
              <span style={{ fontSize: 13, color: 'white', fontWeight: 500 }}>Zoom: {zoom.toFixed(2)}</span>
            </div>
          </div>
        )}

        <div style={{ marginTop: 24, display: 'flex', justifyContent: 'center' }}>
          <button
            className="btn-primary"
            disabled={!file || uploading || !selectedTag}
            onClick={upload}
            style={{ minWidth: 180, fontSize: 16 }}
          >
            {uploading ? (
              <>
                <FiUpload className="spin" /> Uploading {progress != null ? Math.round(progress * 100) + '%' : ''}
              </>
            ) : (
              <>
                <FiUpload /> Upload Image
              </>
            )}
          </button>
          {uploading && progress != null && (
            <div className="progress-bar" style={{ width: 200, marginLeft: 16 }}>
              <div className="progress-fill" style={{ width: `${progress * 100}%` }}></div>
            </div>
          )}
        </div>
      </div>

      {/* Filters */}
      <div className="panel-block" style={{ padding: 20, display: 'flex', gap: 16, alignItems: 'center' }}>
        <div className="search-container" style={{ flex: 1, position: 'relative' }}>
          <FiSearch style={{ position: 'absolute', top: 14, left: 12, opacity: 0.6 }} />
          <input
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Search by tag or URL..."
            className="form-input"
            style={{ paddingLeft: 40 }}
          />
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
          <span style={{ fontSize: 14, fontWeight: 500, color: 'var(--muted-text-color)' }}>Filter:</span>
          <button
            className={tagFilter == null ? 'mini-link active' : 'mini-link'}
            onClick={() => setTagFilter(null)}
          >
            All
          </button>
          {uniqueTags.map(t => (
            <button
              key={t}
              className={tagFilter === t ? 'mini-link active' : 'mini-link'}
              onClick={() => setTagFilter(t)}
            >
              {t}
            </button>
          ))}
        </div>
      </div>

      {/* Media list */}
      <div className="panel-block" style={{ padding: 0 }}>
        {mediaLoading ? (
          <div className="loading-screen">
            <FiImage className="spin" />
            Loading media...
          </div>
        ) : filtered.length === 0 ? (
          <div style={{ padding: 60, fontSize: 16, opacity: 0.7, textAlign: 'center', color: 'var(--muted-text-color)' }}>
            <FiImage size={48} style={{ marginBottom: 16, opacity: 0.3, display: 'block', marginLeft: 'auto', marginRight: 'auto' }} />
            <div>No media found.</div>
          </div>
        ) : grid ? (
          <div className="media-grid" style={{ padding: 24 }}>
            {filtered.map((m) => (
              <MediaCard
                key={m.id}
                media={m}
                onPreview={() => setPreviewUrl(m.url)}
                onCopy={() => copyUrl(m.url)}
                onEdit={() => editTag(m)}
                onDelete={() => deleteMedia(m)}
              />
            ))}
          </div>
        ) : (
          <div style={{ padding: 24 }}>
            <table className="mini-table">
              <thead>
                <tr>
                  <th style={{ width: 60 }}>Image</th>
                  <th>Tag</th>
                  <th>URL</th>
                  <th style={{ width: 80 }}>Aspect</th>
                  <th style={{ width: 140 }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((m) => (
                  <tr key={m.id}>
                    <td>
                      <img
                        src={m.url}
                        alt=""
                        style={{
                          width: 48,
                          height: 48,
                          objectFit: 'cover',
                          borderRadius: 8,
                          border: '1px solid var(--border-color)'
                        }}
                        loading="lazy"
                      />
                    </td>
                    <td>
                      <span className="tag-pill">{m.tagName || '—'}</span>
                    </td>
                    <td
                      style={{
                        maxWidth: 280,
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        whiteSpace: 'nowrap'
                      }}
                      title={m.url}
                    >
                      {m.url}
                    </td>
                    <td>{m.aspect ?? '—'}</td>
                    <td>
                      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                        <button className="btn-ghost small" onClick={() => setPreviewUrl(m.url)} title="Preview">
                          <FiImage />
                        </button>
                        <button className="btn-ghost small" onClick={() => copyUrl(m.url)} title="Copy URL">
                          <FiCopy />
                        </button>
                        <button className="btn-ghost small" onClick={() => editTag(m)} title="Edit tag">
                          <FiEdit2 />
                        </button>
                        <button className="btn-danger small" onClick={() => deleteMedia(m)} title="Delete">
                          <FiTrash2 />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {previewUrl && (
        <div className="modal-backdrop" onClick={() => setPreviewUrl('')}>
          <div
            className="modal-content"
            onClick={e => e.stopPropagation()}
            style={{
              maxWidth: '90vw',
              maxHeight: '90vh',
              background: 'var(--surface-color)',
              padding: 20,
              borderRadius: 16,
              position: 'relative',
              boxShadow: '0 20px 60px rgba(0,0,0,0.3)'
            }}
          >
            <button
              className="btn-ghost small"
              style={{ position: 'absolute', top: 12, right: 12, zIndex: 10 }}
              onClick={() => setPreviewUrl('')}
            >
              <FiX size={20} />
            </button>
            <div style={{ overflow: 'auto', maxHeight: '80vh', borderRadius: 8 }}>
              <img
                src={previewUrl}
                alt="preview-large"
                style={{ maxWidth: '100%', height: 'auto', display: 'block', margin: '0 auto', borderRadius: 8 }}
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function MediaCard({ media, onPreview, onCopy, onEdit, onDelete }) {
  return (
    <div className="media-card">
      <div style={{ position: 'relative', flex: 1 }}>
        <img
          src={media.url}
          alt=""
          style={{ width: '100%', height: 160, objectFit: 'cover' }}
          loading="lazy"
        />
        <div
          style={{
            position: 'absolute',
            top: 8,
            left: 8,
            background: 'rgba(0,0,0,0.7)',
            color: '#fff',
            padding: '4px 8px',
            borderRadius: 12,
            fontSize: 11,
            fontWeight: 500
          }}
        >
          {media.tagName || '—'}
        </div>
        <div
          style={{
            position: 'absolute',
            bottom: 8,
            left: 8,
            background: 'rgba(0,0,0,0.6)',
            color: '#fff',
            padding: '4px 8px',
            borderRadius: 12,
            fontSize: 10
          }}
        >
          {media.aspect || '—'}
        </div>
      </div>
      <div style={{ padding: 12, fontSize: 12 }}>
        <div
          style={{
            maxWidth: '100%',
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            whiteSpace: 'nowrap',
            marginBottom: 8,
            color: 'var(--muted-text-color)'
          }}
          title={media.url}
        >
          {media.url}
        </div>
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          <button className="btn-ghost small" onClick={onPreview} title="Preview">
            <FiImage />
          </button>
          <button className="btn-ghost small" onClick={onCopy} title="Copy URL">
            <FiCopy />
          </button>
          <button className="btn-ghost small" onClick={onEdit} title="Edit tag">
            <FiEdit2 />
          </button>
          <button className="btn-danger small" onClick={onDelete} title="Delete">
            <FiTrash2 />
          </button>
        </div>
      </div>
    </div>
  );
}

function useDebounce(val, ms) {
  const [v, setV] = useState(val);
  useEffect(() => {
    const id = setTimeout(() => setV(val), ms);
    return () => clearTimeout(id);
  }, [val, ms]);
  return v;
}

// Helpers
function createImage(url) {
  return new Promise((res, rej) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => res(img);
    img.onerror = (e) => rej(e);
    img.src = url;
  });
}

async function computeBlobDims(blob) {
  return await new Promise((res) => {
    const reader = new FileReader();
    reader.onload = ev => {
      const img = new Image();
      img.onload = () => res({ w: img.width, h: img.height });
      img.src = ev.target.result;
    };
    reader.readAsDataURL(blob);
  });
}

export default UploadMedia;