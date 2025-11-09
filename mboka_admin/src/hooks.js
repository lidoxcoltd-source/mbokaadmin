import { useState, useEffect } from 'react';
import { doc, getDoc, collection, getDocs } from 'firebase/firestore';
import { db } from './firebaseConfig';

export const useDocumentData = (collectionName, docId) => {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!docId) {
      setLoading(false);
      return;
    }
    const docRef = doc(db, collectionName, docId);
    getDoc(docRef)
      .then(docSnap => {
        if (docSnap.exists()) {
          setData({ id: docSnap.id, ...docSnap.data() });
        } else {
          console.warn(`Document ${docId} not found in ${collectionName}`);
        }
      })
      .catch(e => console.error(`Failed to fetch doc ${docId}:`, e))
      .finally(() => setLoading(false));
  }, [collectionName, docId]);

  return [data, loading];
};

export const useCollectionData = (collectionName) => {
  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  useEffect(() => {
    setLoading(true);
    getDocs(collection(db, collectionName))
      .then(snapshot => {
        setData(snapshot.docs.map(d => ({ id: d.id, ...d.data() })));
        setLoading(false);
      })
      .catch(e => { console.error(`Failed to fetch collection ${collectionName}:`, e); setError(e); setLoading(false); });
  }, [collectionName]);
  return [data, loading, error];
};