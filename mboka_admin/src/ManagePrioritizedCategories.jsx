import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { db } from './firebaseConfig';
import { doc, getDoc, setDoc, collection, getDocs, query, where, getCountFromServer } from 'firebase/firestore';
import { FiSave, FiLoader, FiSearch } from 'react-icons/fi';
import './ManagePrioritizedCategories.css';

const ManagePrioritizedCategories = () => {
  const [categories, setCategories] = useState([]);
  const [categoryCounts, setCategoryCounts] = useState({});
  const [countsLoading, setCountsLoading] = useState(true);
  const [prioritizedIds, setPrioritizedIds] = useState([]);
  const [limit, setLimit] = useState(3);
  const [initialState, setInitialState] = useState({ ids: [], limit: 3 });
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');

  useEffect(() => {
    const fetchData = async () => {
      setIsLoading(true);
      try {
        const categoriesSnapshot = await getDocs(collection(db, 'categories'));
        const categoriesData = categoriesSnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
        setCategories(categoriesData);

        const settingsRef = doc(db, 'settings', 'prioritized_categories');
        const settingsSnap = await getDoc(settingsRef);
        if (settingsSnap.exists()) {
          const settingsData = settingsSnap.data();
          setPrioritizedIds(settingsData.categoryIds || []);
          setLimit(settingsData.limit || 3);
          setInitialState({ ids: settingsData.categoryIds || [], limit: settingsData.limit || 3 });
        }
        
        // Fetch counts after categories are loaded
        setCountsLoading(true);
        const productCollection = collection(db, 'products');
        const countPromises = categoriesData.map(category => {
          const q = query(
            productCollection,
            where('categoryId', '==', category.id),
            where('isActive', '==', true)
          );
          return getCountFromServer(q).then(snapshot => ({
            id: category.id,
            count: snapshot.data().count
          }));
        });
        const counts = await Promise.all(countPromises);
        const countsMap = counts.reduce((acc, { id, count }) => {
          acc[id] = count;
          return acc;
        }, {});
        setCategoryCounts(countsMap);
        setCountsLoading(false);

      } catch (error) {
        console.error("Error fetching data: ", error);
        setCountsLoading(false);
      } finally {
        setIsLoading(false);
      }
    };
    fetchData();
  }, []);

  const handleCheckboxChange = useCallback((categoryId) => {
    setPrioritizedIds(prevIds =>
      prevIds.includes(categoryId)
        ? prevIds.filter(id => id !== categoryId)
        : [...prevIds, categoryId]
    );
  }, []);

  const hasChanges = useMemo(() => 
    JSON.stringify(prioritizedIds.sort()) !== JSON.stringify(initialState.ids.sort()) || Number(limit) !== Number(initialState.limit),
    [prioritizedIds, limit, initialState]
  );

  const handleSave = async () => {
    if (!hasChanges) return;
    setIsSaving(true);
    try {
      const docRef = doc(db, 'settings', 'prioritized_categories');
      await setDoc(docRef, { categoryIds: prioritizedIds, limit: Number(limit) });
      setInitialState({ ids: prioritizedIds, limit: Number(limit) });
    } catch (error) {
      console.error("Error saving settings: ", error);
    } finally {
      setIsSaving(false);
    }
  };

  const filteredCategories = useMemo(() =>
    categories
      .filter(category =>
        category.name.toLowerCase().includes(searchTerm.toLowerCase())
      )
      .sort((a, b) => a.name.localeCompare(b.name)),
    [categories, searchTerm]
  );

  const filteredIds = useMemo(() => filteredCategories.map(c => c.id), [filteredCategories]);

  const handleSelectAll = useCallback(() => {
    setPrioritizedIds(prevIds => [...new Set([...prevIds, ...filteredIds])]);
  }, [filteredIds]);

  const handleDeselectAll = useCallback(() => {
    setPrioritizedIds(prevIds => prevIds.filter(id => !filteredIds.includes(id)));
  }, [filteredIds]);
  
  const allFilteredSelected = useMemo(() => 
    filteredIds.length > 0 && filteredIds.every(id => prioritizedIds.includes(id)),
    [filteredIds, prioritizedIds]
  );

  const noFilteredSelected = useMemo(() => 
    filteredIds.length > 0 && !filteredIds.some(id => prioritizedIds.includes(id)),
    [filteredIds, prioritizedIds]
  );

  if (isLoading) {
    return (
      <div className="loading-container">
        <FiLoader className="loading-spinner" />
        <span>Loading Settings...</span>
      </div>
    );
  }

  return (
    <div className="prioritized-categories-page">
      <div className="page-header">
        <h1>Prioritized Categories</h1>
        <button 
          onClick={handleSave} 
          disabled={isSaving || !hasChanges} 
          className="btn btn-primary"
        >
          {isSaving ? <><FiLoader className="btn-spinner" /> Saving...</> : <><FiSave /> Save Changes</>}
        </button>
      </div>

      <div className="settings-grid">
        <div className="card">
          <div className="card-header">
            <h2>Settings</h2>
          </div>
          <div className="card-body">
            <div className="form-group">
              <label htmlFor="limit">Prioritization Limit</label>
              <input
                id="limit"
                type="number"
                value={limit}
                onChange={(e) => setLimit(e.target.value)}
                className="form-control"
              />
              <p className="form-helper-text">
                The maximum number of products from prioritized categories to display at the top of the list.
              </p>
            </div>
          </div>
        </div>

        <div className="card">
          <div className="card-header">
            <h2>Select Categories</h2>
          </div>
          <div className="card-body">
            <div className="category-controls">
              <div className="category-search-container">
                <FiSearch className="search-icon" />
                <input
                  type="text"
                  placeholder="Search categories..."
                  className="category-search-input"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                />
              </div>
              <div className="category-actions">
                <button onClick={handleSelectAll} disabled={allFilteredSelected} className="btn-link">Select All</button>
                <button onClick={handleDeselectAll} disabled={noFilteredSelected} className="btn-link">Deselect All</button>
              </div>
            </div>
            <div className="category-selection-grid">
              {filteredCategories.map(category => (
                <label key={category.id} htmlFor={`category-${category.id}`} className="category-checkbox-item">
                  <input
                    type="checkbox"
                    id={`category-${category.id}`}
                    checked={prioritizedIds.includes(category.id)}
                    onChange={() => handleCheckboxChange(category.id)}
                  />
                  <span className="checkbox-custom"></span>
                  <span className="checkbox-label">{category.name}</span>
                  <span className="category-count">
                    {countsLoading ? <FiLoader className="count-spinner" /> : (categoryCounts[category.id] ?? 0)}
                  </span>
                </label>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default ManagePrioritizedCategories;





