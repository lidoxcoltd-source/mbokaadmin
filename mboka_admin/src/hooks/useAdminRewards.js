import { useState, useEffect, useCallback } from 'react';
import { db, auth } from '../firebaseConfig';
import { collection, query, orderBy, onSnapshot, doc, updateDoc, getDoc, runTransaction, addDoc, where, getDocs, setDoc } from 'firebase/firestore';
import { getAuth } from 'firebase/auth';

const useAdminRewards = () => {
  const [withdrawals, setWithdrawals] = useState([]);
  const [referrals, setReferrals] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const q = query(collection(db, 'withdrawals'), orderBy('created_at', 'desc'));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const docs = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
      setWithdrawals(docs);
      setLoading(false);
    });
    return unsubscribe;
  }, []);

  useEffect(() => {
    const q = query(collection(db, 'referrals'), orderBy('timestamp', 'desc'));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const docs = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
      setReferrals(docs);
    });
    return unsubscribe;
  }, []);

  const approveWithdrawal = useCallback(async (docId) => {
    const user = auth.currentUser;
    if (!user) {
      alert('Not signed in');
      return;
    }
    try {
      await runTransaction(db, async (transaction) => {
        const ref = doc(db, 'withdrawals', docId);
        const snap = await transaction.get(ref);
        if (!snap.exists()) {
          throw new Error('Request not found');
        }
        const data = snap.data();
        if ((data.status || 'pending') !== 'pending') {
          throw new Error('Request already processed');
        }
        transaction.update(ref, {
          status: 'approved',
          approved_at: new Date(),
          approved_by: user.uid,
        });
      });
      alert('Withdrawal approved');
    } catch (error) {
      alert(`Error: ${error.message}`);
    }
  }, []);

  const rejectWithdrawal = useCallback(async (docId, { reason, refund = true } = {}) => {
    const user = auth.currentUser;
    if (!user) {
      alert('Not signed in');
      return;
    }
    try {
      await runTransaction(db, async (transaction) => {
        const ref = doc(db, 'withdrawals', docId);
        const snap = await transaction.get(ref);
        if (!snap.exists()) {
          throw new Error('Request not found');
        }
        const data = snap.data();
        if ((data.status || 'pending') !== 'pending') {
          throw new Error('Request already processed');
        }
        const updateData = {
          status: 'rejected',
          rejected_at: new Date(),
          rejected_by: user.uid,
        };
        if (reason && reason.trim()) {
          updateData.reason = reason;
        }
        transaction.update(ref, updateData);

        if (refund) {
          const uid = data.user_id;
          const points = parseInt(data.points || '0', 10) || 0;
          if (uid && points > 0) {
            const userRef = doc(db, 'users', uid);
            const userSnap = await transaction.get(userRef);
            const rewards = userSnap.data()?.rewards || {};
            const currentSpent = parseInt(rewards.points_spent || '0', 10) || 0;
            const newSpent = Math.max(0, currentSpent - points);
            transaction.set(userRef, {
              rewards: {
                ...rewards,
                points_spent: newSpent,
              }
            }, { merge: true });
          }
        }
      });
      alert('Withdrawal rejected');
    } catch (error) {
      alert(`Error: ${error.message}`);
    }
  }, []);

  const userRewardSummary = useCallback(async (uid) => {
    const referralsSnap = await getDocs(query(collection(db, 'referrals'), where('referred_by', '==', uid)));
    const userSnap = await getDoc(doc(db, 'users', uid));
    const rewards = userSnap.data()?.rewards || {};
    const spent = parseInt(rewards.points_spent || '0', 10) || 0;
    const adjustments = parseInt(rewards.adjustments || '0', 10) || 0;
    const ppr = 10; // Assuming default, or fetch from config
    const earned = referralsSnap.docs.length * ppr + adjustments;
    const available = Math.max(0, earned - spent);
    return {
      earned,
      spent,
      adjustments,
      available,
      referrals_count: referralsSnap.docs.length,
    };
  }, []);

  const fetchRewardsConfig = useCallback(async () => {
    // Assuming a config collection or doc
    const configSnap = await getDoc(doc(db, 'config', 'rewards'));
    return configSnap.data() || {};
  }, []);

  const updateRewardsConfig = useCallback(async ({
    pointsPerReferral,
    valuePerPointTZS,
    minWithdrawalPoints,
    minWithdrawalAmountTZS,
    allowSpendPoints,
    allowWithdrawals,
    allowedRegions,
    disabledNote,
  }) => {
    const configRef = doc(db, 'config', 'rewards');
    await setDoc(configRef, {
      points_per_referral: pointsPerReferral,
      value_per_point_tzs: valuePerPointTZS,
      min_withdrawal_points: minWithdrawalPoints,
      min_withdrawal_amount_tzs: minWithdrawalAmountTZS,
      allow_spend_points: allowSpendPoints,
      allow_withdrawals: allowWithdrawals,
      allowed_regions: allowedRegions,
      disabled_note: disabledNote,
    }, { merge: true });
    alert('Global rewards settings updated');
  }, []);

  const fetchAllowedRegions = useCallback(async () => {
    const cfg = await fetchRewardsConfig();
    const list = cfg.allowed_regions;
    if (Array.isArray(list)) {
      return list.map(e => e.toString());
    }
    return [];
  }, [fetchRewardsConfig]);

  const getUserRestrictions = useCallback(async (uid) => {
    const snap = await getDoc(doc(db, 'users', uid));
    const rewards = snap.data()?.rewards || {};
    return {
      block_spend: rewards.block_spend === true,
      block_withdrawals: rewards.block_withdrawals === true,
    };
  }, []);

  const updateUserRestrictions = useCallback(async ({
    uid,
    blockSpend,
    blockWithdrawals,
    note,
  }) => {
    const ref = doc(db, 'users', uid);
    await runTransaction(db, async (transaction) => {
      const snap = await transaction.get(ref);
      const rewards = snap.data()?.rewards || {};
      const update = {
        rewards: {
          ...rewards,
          ...(blockSpend !== undefined && { block_spend: blockSpend }),
          ...(blockWithdrawals !== undefined && { block_withdrawals: blockWithdrawals }),
        }
      };
      transaction.set(ref, update, { merge: true });
    });
    // Audit log
    try {
      await addDoc(collection(db, 'rewards_audit'), {
        user_id: uid,
        by: auth.currentUser?.uid,
        type: 'restriction_update',
        ...(blockSpend !== undefined && { block_spend: blockSpend }),
        ...(blockWithdrawals !== undefined && { block_withdrawals: blockWithdrawals }),
        ...(note && note.trim() && { note }),
        created_at: new Date(),
      });
    } catch (e) {
      console.error(e);
    }
    alert('User restrictions updated');
  }, []);

  const adjustUserPoints = useCallback(async ({
    uid,
    adjustmentPoints,
    note,
  }) => {
    const ref = doc(db, 'users', uid);
    await runTransaction(db, async (transaction) => {
      const snap = await transaction.get(ref);
      const rewards = snap.data()?.rewards || {};
      const currentAdj = parseInt(rewards.adjustments || '0', 10) || 0;
      transaction.set(ref, {
        rewards: {
          ...rewards,
          adjustments: currentAdj + adjustmentPoints,
        }
      }, { merge: true });

      if (note && note.trim()) {
        await addDoc(collection(db, 'rewards_audit'), {
          user_id: uid,
          by: auth.currentUser?.uid,
          points: adjustmentPoints,
          note,
          created_at: new Date(),
          type: 'adjustment',
        });
      }
    });
    alert('Adjustment saved');
  }, []);

  return {
    withdrawals,
    referrals,
    loading,
    approveWithdrawal,
    rejectWithdrawal,
    userRewardSummary,
    fetchRewardsConfig,
    updateRewardsConfig,
    fetchAllowedRegions,
    getUserRestrictions,
    updateUserRestrictions,
    adjustUserPoints,
  };
};

export default useAdminRewards;