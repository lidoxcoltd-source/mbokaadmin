import { useState, useEffect } from 'react';
import { onSnapshot } from 'firebase/firestore';

/**
 * Custom hook to subscribe to a Firestore query.
 * @param {import('firebase/firestore').Query} q - The Firestore query to execute.
 * @returns {[Array, boolean, Error|null]} - A tuple of [data, loading, error].
 */
export const useFirestoreQuery = (q) => {
  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (!q) return;
    const unsubscribe = onSnapshot(q,
      (snapshot) => {
        const list = snapshot.docs.map(d => ({ id: d.id, ...d.data() }));
        setData(list);
        setLoading(false);
      },
      (err) => {
        console.error(err);
        setError(err);
        setLoading(false);
      }
    );
    return () => unsubscribe();
  }, [q]);

  return [data, loading, error];
};