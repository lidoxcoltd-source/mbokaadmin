import React, { useState, useEffect } from 'react';
import { db } from './firebaseConfig';
import { collection, getDocs, orderBy, query, doc, updateDoc } from 'firebase/firestore';
import { FiMail, FiUser, FiPhone, FiCalendar, FiCheckCircle, FiXCircle, FiLoader, FiDownload } from 'react-icons/fi';
import './BetaTestersAdmin.css';

function BetaTestersAdmin() {
  const [testers, setTesters] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState('all'); // all, pending, invited, completed
  const [updating, setUpdating] = useState(null);

  useEffect(() => {
    loadBetaTesters();
  }, []);

  const loadBetaTesters = async () => {
    try {
      const q = query(collection(db, 'beta_testers'), orderBy('submittedAt', 'desc'));
      const querySnapshot = await getDocs(q);

      const testersData = querySnapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data(),
        submittedAt: doc.data().submittedAt?.toDate() || new Date()
      }));

      setTesters(testersData);
    } catch (error) {
      console.error('Error loading beta testers:', error);
    } finally {
      setLoading(false);
    }
  };

  const updateTesterStatus = async (testerId, newStatus) => {
    setUpdating(testerId);
    try {
      const testerRef = doc(db, 'beta_testers', testerId);
      await updateDoc(testerRef, {
        status: newStatus,
        invitedAt: newStatus === 'invited' ? new Date() : null,
        completedAt: newStatus === 'completed' ? new Date() : null
      });

      // Update local state
      setTesters(prev => prev.map(tester =>
        tester.id === testerId
          ? {
              ...tester,
              status: newStatus,
              invitedAt: newStatus === 'invited' ? new Date() : tester.invitedAt,
              completedAt: newStatus === 'completed' ? new Date() : tester.completedAt
            }
          : tester
      ));
    } catch (error) {
      console.error('Error updating tester status:', error);
    } finally {
      setUpdating(null);
    }
  };

  const exportEmails = () => {
    const filteredTesters = getFilteredTesters();
    const emails = filteredTesters.map(tester => tester.email).join('\n');
    const blob = new Blob([emails], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'beta-tester-emails.txt';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const getFilteredTesters = () => {
    if (filter === 'all') return testers;
    return testers.filter(tester => tester.status === filter);
  };

  const getStatusColor = (status) => {
    switch (status) {
      case 'pending': return '#ffc107';
      case 'invited': return '#17a2b8';
      case 'completed': return '#28a745';
      default: return '#6c757d';
    }
  };

  const getStatusIcon = (status) => {
    switch (status) {
      case 'pending': return <FiLoader className="spin" />;
      case 'invited': return <FiCheckCircle />;
      case 'completed': return <FiCheckCircle />;
      default: return <FiXCircle />;
    }
  };

  const filteredTesters = getFilteredTesters();

  if (loading) {
    return (
      <div className="beta-admin-loading">
        <FiLoader className="spin" />
        <p>Loading Beta Testers...</p>
      </div>
    );
  }

  return (
    <div className="beta-testers-admin">
      <header className="page-header">
        <div className="header-content">
          <h1>Beta Testers Management</h1>
          <p>Manage your beta testing program and track invitations</p>
        </div>
        <div className="header-actions">
          <button
            className="btn-secondary"
            onClick={exportEmails}
            disabled={filteredTesters.length === 0}
          >
            <FiDownload />
            Export Emails ({filteredTesters.length})
          </button>
        </div>
      </header>

      <div className="stats-overview">
        <div className="stat-card">
          <div className="stat-number">{testers.length}</div>
          <div className="stat-label">Total Signups</div>
        </div>
        <div className="stat-card">
          <div className="stat-number">{testers.filter(t => t.status === 'pending').length}</div>
          <div className="stat-label">Pending</div>
        </div>
        <div className="stat-card">
          <div className="stat-number">{testers.filter(t => t.status === 'invited').length}</div>
          <div className="stat-label">Invited</div>
        </div>
        <div className="stat-card">
          <div className="stat-number">{testers.filter(t => t.status === 'completed').length}</div>
          <div className="stat-label">Completed</div>
        </div>
      </div>

      <div className="filters-section">
        <div className="filter-buttons">
          <button
            className={`filter-btn ${filter === 'all' ? 'active' : ''}`}
            onClick={() => setFilter('all')}
          >
            All ({testers.length})
          </button>
          <button
            className={`filter-btn ${filter === 'pending' ? 'active' : ''}`}
            onClick={() => setFilter('pending')}
          >
            Pending ({testers.filter(t => t.status === 'pending').length})
          </button>
          <button
            className={`filter-btn ${filter === 'invited' ? 'active' : ''}`}
            onClick={() => setFilter('invited')}
          >
            Invited ({testers.filter(t => t.status === 'invited').length})
          </button>
          <button
            className={`filter-btn ${filter === 'completed' ? 'active' : ''}`}
            onClick={() => setFilter('completed')}
          >
            Completed ({testers.filter(t => t.status === 'completed').length})
          </button>
        </div>
      </div>

      <div className="testers-list">
        {filteredTesters.length === 0 ? (
          <div className="empty-state">
            <FiUser />
            <h3>No beta testers found</h3>
            <p>{filter === 'all' ? 'No one has signed up for beta testing yet.' : `No testers with status "${filter}".`}</p>
          </div>
        ) : (
          filteredTesters.map((tester) => (
            <div key={tester.id} className="tester-card">
              <div className="tester-info">
                <div className="tester-avatar">
                  <FiUser />
                </div>
                <div className="tester-details">
                  <h3>{tester.name}</h3>
                  <div className="tester-meta">
                    <span className="meta-item">
                      <FiMail />
                      {tester.email}
                    </span>
                    <span className="meta-item">
                      <FiPhone />
                      {tester.phone}
                    </span>
                    <span className="meta-item">
                      <FiCalendar />
                      {tester.submittedAt.toLocaleDateString()}
                    </span>
                  </div>
                </div>
              </div>

              <div className="tester-status">
                <div
                  className="status-badge"
                  style={{ backgroundColor: getStatusColor(tester.status) }}
                >
                  {getStatusIcon(tester.status)}
                  <span>{tester.status || 'pending'}</span>
                </div>

                <div className="status-actions">
                  {tester.status === 'pending' && (
                    <button
                      className="status-btn invite"
                      onClick={() => updateTesterStatus(tester.id, 'invited')}
                      disabled={updating === tester.id}
                    >
                      {updating === tester.id ? <FiLoader className="spin" /> : <FiCheckCircle />}
                      Invite
                    </button>
                  )}

                  {tester.status === 'invited' && (
                    <button
                      className="status-btn complete"
                      onClick={() => updateTesterStatus(tester.id, 'completed')}
                      disabled={updating === tester.id}
                    >
                      {updating === tester.id ? <FiLoader className="spin" /> : <FiCheckCircle />}
                      Mark Complete
                    </button>
                  )}

                  {tester.status === 'completed' && (
                    <span className="completed-text">Testing Completed</span>
                  )}
                </div>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}

export default BetaTestersAdmin;