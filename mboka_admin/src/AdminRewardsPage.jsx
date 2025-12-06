import React, { useState, useEffect } from "react";
import useAdminRewards from "./hooks/useAdminRewards";
import { auth, db } from "./firebaseConfig";
import { doc, getDoc } from "firebase/firestore";
import './AdminRewardsPage.css';
import { formatNumber } from './utils/formatters';

const AdminRewardsPage = () => {
  const {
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
  } = useAdminRewards();

  const [role, setRole] = useState('user');
  const [uid, setUid] = useState(null);
  const [tabIndex, setTabIndex] = useState(0);
  const [searchTerm, setSearchTerm] = useState('');
  const [methodFilter, setMethodFilter] = useState('All');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [sort, setSort] = useState('Newest');
  const [showAdjustDialog, setShowAdjustDialog] = useState(false);
  const [showSettingsDialog, setShowSettingsDialog] = useState(false);
  const [showRestrictionsDialog, setShowRestrictionsDialog] = useState(false);
  const [restrictionsUid, setRestrictionsUid] = useState('');
  const [adjustForm, setAdjustForm] = useState({ uid: '', points: '', note: '' });
  const [settingsForm, setSettingsForm] = useState({
    pointsPerReferral: '',
    valuePerPointTZS: '',
    minWithdrawalPoints: '',
    minWithdrawalAmountTZS: '',
    allowSpendPoints: true,
    allowWithdrawals: true,
    allowedRegions: [],
    disabledNote: '',
  });
  const [newRegion, setNewRegion] = useState('');
  const [userNames, setUserNames] = useState({});

  const fetchUserName = async (userId) => {
    if (!userId || userNames[userId]) return userNames[userId];
    try {
      const userDoc = await getDoc(doc(db, 'users', userId));
      if (userDoc.exists()) {
        const userData = userDoc.data();
        const name = userData.name || userData.displayName || userData.email || `User ${userId.substring(0, 8)}`;
        setUserNames(prev => ({ ...prev, [userId]: name }));
        return name;
      }
    } catch (error) {
      console.error('Error fetching user name:', error);
    }
    return `User ${userId.substring(0, 8)}`;
  };

  useEffect(() => {
    const loadUserNames = async () => {
      const uniqueUserIds = new Set();
      referrals.forEach(r => {
        if (r.referred_by) uniqueUserIds.add(r.referred_by);
        if (r.user_id) uniqueUserIds.add(r.user_id);
      });

      const promises = Array.from(uniqueUserIds).map(userId => fetchUserName(userId));
      await Promise.all(promises);
    };

    if (referrals.length > 0) {
      loadUserNames();
    }
  }, [referrals]);

  useEffect(() => {
    const user = auth.currentUser;
    if (user) {
      setUid(user.uid);
      const unsubscribe = auth.onAuthStateChanged(async (user) => {
        if (user) {
          const userDoc = await getDoc(doc(db, 'users', user.uid));
          setRole(userDoc.data()?.role || 'user');
        } else {
          setRole('user');
        }
      });
      return unsubscribe;
    }
  }, []);

  const isPrivileged = role === 'admin' || role === 'superadmin';

  if (!isPrivileged) {
    return (
      <div>
        <h1>Admin • Rewards</h1>
        <p>You do not have access.</p>
      </div>
    );
  }

  const tabs = ['Pending', 'Approved', 'Rejected', 'Referrals'];

  const filteredWithdrawals = withdrawals.filter(w => {
    const status = w.status || 'pending';
    if (tabIndex === 0 && status !== 'pending') return false;
    if (tabIndex === 1 && status !== 'approved') return false;
    if (tabIndex === 2 && status !== 'rejected') return false;
    if (searchTerm) {
      const term = searchTerm.toLowerCase();
      if (!w.user_id?.toLowerCase().includes(term) &&
          !w.account?.toLowerCase().includes(term) &&
          !w.method?.toLowerCase().includes(term)) return false;
    }
    if (methodFilter !== 'All' && w.method?.toLowerCase() !== methodFilter.toLowerCase()) return false;
    if (fromDate && new Date(w.created_at?.toDate()) < new Date(fromDate)) return false;
    if (toDate && new Date(w.created_at?.toDate()) > new Date(toDate)) return false;
    return true;
  }).sort((a, b) => {
    switch (sort) {
      case 'Oldest':
        return new Date(a.created_at?.toDate()) - new Date(b.created_at?.toDate());
      case 'Amount (High→Low)':
        return (b.amount_tzs || 0) - (a.amount_tzs || 0);
      case 'Amount (Low→High)':
        return (a.amount_tzs || 0) - (b.amount_tzs || 0);
      case 'Points (High→Low)':
        return (b.points || 0) - (a.points || 0);
      case 'Points (Low→High)':
        return (a.points || 0) - (b.points || 0);
      default:
        return new Date(b.created_at?.toDate()) - new Date(a.created_at?.toDate());
    }
  });

  const globalSummary = () => {
    const pending = withdrawals.filter(w => (w.status || 'pending') === 'pending').length;
    const approved = withdrawals.filter(w => w.status === 'approved').length;
    const rejected = withdrawals.filter(w => w.status === 'rejected').length;
    const totalPts = withdrawals.reduce((sum, w) => sum + (w.points || 0), 0);
    const totalAmt = withdrawals.reduce((sum, w) => sum + (w.amount_tzs || 0), 0);
    return { pending, approved, rejected, totalPts, totalAmt };
  };

  const { pending, approved, rejected, totalPts, totalAmt } = globalSummary();

  const statusColor = (status) => {
    switch (status) {
      case 'approved': return 'green';
      case 'rejected': return 'red';
      default: return 'orange';
    }
  };

  const formatDate = (date) => {
    if (!date) return '—';
    return new Date(date.toDate()).toLocaleString();
  };

  const maskAccount = (account) => {
    if (!account || account.length < 7) return account || '—';
    return account.substring(0, 3) + '*'.repeat(account.length - 7) + account.substring(account.length - 4);
  };

  const handleApprove = (id) => approveWithdrawal(id);
  const handleReject = (id) => {
    const reason = prompt('Reason (optional):');
    const refund = confirm('Refund points to user?');
    rejectWithdrawal(id, { reason, refund });
  };

  const handleAdjust = () => {
    if (!adjustForm.uid || !adjustForm.points) return;
    adjustUserPoints({
      uid: adjustForm.uid,
      adjustmentPoints: parseInt(adjustForm.points, 10),
      note: adjustForm.note,
    });
    setShowAdjustDialog(false);
    setAdjustForm({ uid: '', points: '', note: '' });
  };

  const handleSettings = async () => {
    await updateRewardsConfig({
      pointsPerReferral: parseInt(settingsForm.pointsPerReferral, 10),
      valuePerPointTZS: parseInt(settingsForm.valuePerPointTZS, 10),
      minWithdrawalPoints: parseInt(settingsForm.minWithdrawalPoints, 10),
      minWithdrawalAmountTZS: parseInt(settingsForm.minWithdrawalAmountTZS, 10),
      allowSpendPoints: settingsForm.allowSpendPoints,
      allowWithdrawals: settingsForm.allowWithdrawals,
      allowedRegions: settingsForm.allowedRegions,
      disabledNote: settingsForm.disabledNote,
    });
    setShowSettingsDialog(false);
  };

  const handleRestrictions = async () => {
    await updateUserRestrictions({
      uid: restrictionsUid,
      blockSpend: restrictionsForm.blockSpend,
      blockWithdrawals: restrictionsForm.blockWithdrawals,
      note: restrictionsForm.note,
    });
    setShowRestrictionsDialog(false);
  };

  const openRestrictions = async (userId) => {
    try {
      setRestrictionsUid(userId);
      const res = await getUserRestrictions(userId);
      setRestrictionsForm({
        blockSpend: res.block_spend || false,
        blockWithdrawals: res.block_withdrawals || false,
        note: '',
      });
      setShowRestrictionsDialog(true);
    } catch (error) {
      console.error('Error loading user restrictions:', error);
      alert('Error loading user restrictions. Please try again.');
    }
  };

  const loadSettings = async () => {
    const config = await fetchRewardsConfig();
    setSettingsForm({
      pointsPerReferral: config.points_per_referral || 10,
      valuePerPointTZS: config.value_per_point_tzs || 1,
      minWithdrawalPoints: config.min_withdrawal_points || 0,
      minWithdrawalAmountTZS: config.min_withdrawal_amount_tzs || 0,
      allowSpendPoints: config.allow_spend_points ?? true,
      allowWithdrawals: config.allow_withdrawals ?? true,
      allowedRegions: config.allowed_regions || [],
      disabledNote: config.disabled_note || '',
    });
    setShowSettingsDialog(true);
  };

  return (
    <div className="admin-rewards-page">
      <div className="page-header">
        <h1>Admin • Rewards & Withdrawals</h1>
        <div className="header-actions">
          <button className="btn btn-secondary" onClick={() => setSort('Newest')}>Sort: {sort}</button>
          <button className="btn btn-primary" onClick={loadSettings}>Rewards Settings</button>
        </div>
      </div>
      <div className="global-summary">
        <div className="summary-item">
          <span>All {withdrawals.length}</span>
        </div>
        <div className="summary-item">
          <span>Pending {pending}</span>
        </div>
        <div className="summary-item">
          <span>Approved {approved}</span>
        </div>
        <div className="summary-item">
          <span>Rejected {rejected}</span>
        </div>
          <div className="summary-item">
            <span>Pts {formatNumber(totalPts)}</span>
          </div>
          <div className="summary-item">
            <span>Tsh {formatNumber(totalAmt)}</span>
          </div>
      </div>
      <div className="tabs">
        {tabs.map((tab, index) => (
          <button
            key={tab}
            className={`tab-btn ${tabIndex === index ? 'active' : ''}`}
            onClick={() => setTabIndex(index)}
          >
            {tab}
          </button>
        ))}
      </div>
      <div className="filters">
        <input
          type="text"
          placeholder="Search by user, account or method"
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
        />
        <div className="chip-group">
          <button className={`chip ${methodFilter === 'All' ? 'selected' : ''}`} onClick={() => setMethodFilter('All')}>All</button>
          <button className={`chip ${methodFilter === 'Mobile Money' ? 'selected' : ''}`} onClick={() => setMethodFilter('Mobile Money')}>Mobile Money</button>
          <button className={`chip ${methodFilter === 'Bank' ? 'selected' : ''}`} onClick={() => setMethodFilter('Bank')}>Bank</button>
        </div>
        <input type="date" value={fromDate} onChange={(e) => setFromDate(e.target.value)} />
        <input type="date" value={toDate} onChange={(e) => setToDate(e.target.value)} />
      </div>
      {tabIndex < 3 ? (
        <div>
          <div className="list-header">
            <span>{filteredWithdrawals.length} {tabs[tabIndex]}</span>
            <span>Pts {formatNumber(filteredWithdrawals.reduce((sum, w) => sum + (w.points || 0), 0))} • Tsh {formatNumber(filteredWithdrawals.reduce((sum, w) => sum + (w.amount_tzs || 0), 0))}</span>
          </div>
          <div className="withdrawal-list">
            {filteredWithdrawals.map((w) => (
              <div key={w.id} className="withdrawal-card">
                <div className="card-main">
                  <div className="card-amount">Tsh {formatNumber(w.amount_tzs || 0)} • {formatNumber(w.points || 0)} pts</div>
                  <div className="card-details">{w.method || '—'}</div>
                  <div className="card-details">{w.account || '—'}</div>
                  <div className="card-details">Created: {formatDate(w.created_at)}</div>
                  {w.reason && <div className="card-details">Reason: {w.reason}</div>}
                </div>
                <div className="card-status">
                  <span className={`status-chip status-${w.status || 'pending'}`}>{w.status || 'pending'}</span>
                  <div className="card-actions">
                    {tabIndex === 0 && (
                      <>
                        <button className="btn btn-small btn-primary" onClick={() => handleApprove(w.id)}>Approve</button>
                        <button className="btn btn-small btn-secondary" onClick={() => handleReject(w.id)}>Reject</button>
                      </>
                    )}
                    <button className="btn btn-small btn-outline" onClick={() => openRestrictions(w.user_id)}>Restrictions</button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : (
        <div className="referrals-list">
          {referrals.map((r) => (
            <div key={r.id} className="referral-card">
              <div className="referral-info">
                <div className="referral-detail">
                  <span className="label">Referred by:</span>
                  <span className="value">{userNames[r.referred_by] || `Loading...`}</span>
                </div>
                <div className="referral-detail">
                  <span className="label">New user:</span>
                  <span className="value">{userNames[r.user_id] || `Loading...`}</span>
                </div>
                <div className="referral-detail">
                  <span className="label">Timestamp:</span>
                  <span className="value">{formatDate(r.timestamp)}</span>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
      <button className="btn btn-primary" onClick={() => setShowAdjustDialog(true)}>Adjust Points</button>
      {showAdjustDialog && (
        <div className="modal-overlay">
          <div className="modal">
            <h2>Adjust User Points</h2>
            <div className="modal-form">
              <input
                type="text"
                placeholder="User ID"
                value={adjustForm.uid}
                onChange={(e) => setAdjustForm({ ...adjustForm, uid: e.target.value })}
              />
              <input
                type="number"
                placeholder="Adjustment (+/- points)"
                value={adjustForm.points}
                onChange={(e) => setAdjustForm({ ...adjustForm, points: e.target.value })}
              />
              <textarea
                placeholder="Note (optional)"
                value={adjustForm.note}
                onChange={(e) => setAdjustForm({ ...adjustForm, note: e.target.value })}
                rows={2}
              />
            </div>
            <div className="modal-actions">
              <button className="btn btn-secondary" onClick={() => setShowAdjustDialog(false)}>Cancel</button>
              <button className="btn btn-primary" onClick={handleAdjust}>Save</button>
            </div>
          </div>
        </div>
      )}
      {showSettingsDialog && (
        <div className="modal-overlay">
          <div className="modal settings-modal">
            <h2>Rewards Settings (Global)</h2>
            <div className="modal-form">
              <div className="settings-section">
                <h3>Reward Configuration</h3>
                <div className="form-row">
                  <div className="form-group">
                    <label>Points per Referral</label>
                    <input
                      type="number"
                      value={settingsForm.pointsPerReferral}
                      onChange={(e) => setSettingsForm({ ...settingsForm, pointsPerReferral: e.target.value })}
                    />
                  </div>
                  <div className="form-group">
                    <label>TZS per Point</label>
                    <input
                      type="number"
                      value={settingsForm.valuePerPointTZS}
                      onChange={(e) => setSettingsForm({ ...settingsForm, valuePerPointTZS: e.target.value })}
                    />
                  </div>
                </div>
                <p className="form-note">
                  Note: Changes affect only future withdrawals and orders. Existing requests keep their recorded amount.
                </p>
              </div>

              <div className="settings-section">
                <h3>Withdrawal Limits</h3>
                <div className="form-row">
                  <div className="form-group">
                    <label>Minimum Withdrawal Points</label>
                    <input
                      type="number"
                      value={settingsForm.minWithdrawalPoints}
                      onChange={(e) => setSettingsForm({ ...settingsForm, minWithdrawalPoints: e.target.value })}
                    />
                  </div>
                  <div className="form-group">
                    <label>Minimum Withdrawal Amount (TZS)</label>
                    <input
                      type="number"
                      value={settingsForm.minWithdrawalAmountTZS}
                      onChange={(e) => setSettingsForm({ ...settingsForm, minWithdrawalAmountTZS: e.target.value })}
                    />
                  </div>
                </div>
              </div>

              <div className="settings-section">
                <h3>System Controls</h3>
                <div className="checkbox-group">
                  <label className="checkbox-label">
                    <input
                      type="checkbox"
                      checked={settingsForm.allowSpendPoints}
                      onChange={(e) => setSettingsForm({ ...settingsForm, allowSpendPoints: e.target.checked })}
                    />
                    <span className="checkmark"></span>
                    Allow using points at checkout
                  </label>
                  <label className="checkbox-label">
                    <input
                      type="checkbox"
                      checked={settingsForm.allowWithdrawals}
                      onChange={(e) => setSettingsForm({ ...settingsForm, allowWithdrawals: e.target.checked })}
                    />
                    <span className="checkmark"></span>
                    Allow withdrawals
                  </label>
                </div>
                {(!settingsForm.allowSpendPoints || !settingsForm.allowWithdrawals) && (
                  <div className="form-group">
                    <label>User note when disabled (optional)</label>
                    <textarea
                      value={settingsForm.disabledNote}
                      onChange={(e) => setSettingsForm({ ...settingsForm, disabledNote: e.target.value })}
                      rows={2}
                      placeholder="Enter a message to show users when features are disabled..."
                    />
                  </div>
                )}
              </div>

              <div className="settings-section">
                <h3>Allowed Locations</h3>
                <p className="section-description">Region/city keywords for location-based restrictions</p>
                <div className="regions-container">
                  <div className="regions-chips">
                    {settingsForm.allowedRegions.map((region, i) => (
                      <span key={i} className="region-chip">
                        {region}
                        <button
                          type="button"
                          className="chip-remove"
                          onClick={() => setSettingsForm({
                            ...settingsForm,
                            allowedRegions: settingsForm.allowedRegions.filter((_, idx) => idx !== i)
                          })}
                        >
                          ×
                        </button>
                      </span>
                    ))}
                  </div>
                  <div className="add-region">
                    <input
                      type="text"
                      placeholder="Add location (e.g., Tabora)"
                      value={newRegion}
                      onChange={(e) => setNewRegion(e.target.value)}
                      onKeyPress={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          if (newRegion.trim() && !settingsForm.allowedRegions.includes(newRegion.trim())) {
                            setSettingsForm({
                              ...settingsForm,
                              allowedRegions: [...settingsForm.allowedRegions, newRegion.trim()]
                            });
                            setNewRegion('');
                          }
                        }
                      }}
                    />
                    <button
                      type="button"
                      className="btn btn-small btn-primary"
                      onClick={() => {
                        if (newRegion.trim() && !settingsForm.allowedRegions.includes(newRegion.trim())) {
                          setSettingsForm({
                            ...settingsForm,
                            allowedRegions: [...settingsForm.allowedRegions, newRegion.trim()]
                          });
                          setNewRegion('');
                        }
                      }}
                      disabled={!newRegion.trim()}
                    >
                      Add
                    </button>
                  </div>
                </div>
              </div>
            </div>
            <div className="modal-actions">
              <button className="btn btn-secondary" onClick={() => setShowSettingsDialog(false)}>Cancel</button>
              <button className="btn btn-primary" onClick={handleSettings}>Save Settings</button>
            </div>
          </div>
        </div>
      )}
      {showRestrictionsDialog && (
        <div className="modal-overlay">
          <div className="modal">
            <h2>User Restrictions</h2>
            <div className="modal-form">
              <label>
                <input
                  type="checkbox"
                  checked={restrictionsForm.blockSpend}
                  onChange={(e) => setRestrictionsForm({ ...restrictionsForm, blockSpend: e.target.checked })}
                />
                Block using points at checkout
              </label>
              <label>
                <input
                  type="checkbox"
                  checked={restrictionsForm.blockWithdrawals}
                  onChange={(e) => setRestrictionsForm({ ...restrictionsForm, blockWithdrawals: e.target.checked })}
                />
                Block withdrawals
              </label>
              <textarea
                placeholder="Admin note (optional)"
                value={restrictionsForm.note}
                onChange={(e) => setRestrictionsForm({ ...restrictionsForm, note: e.target.value })}
                rows={2}
              />
            </div>
            <div className="modal-actions">
              <button className="btn btn-secondary" onClick={() => setShowRestrictionsDialog(false)}>Cancel</button>
              <button className="btn btn-primary" onClick={handleRestrictions}>Save</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default AdminRewardsPage;