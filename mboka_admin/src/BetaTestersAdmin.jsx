import React, { useState, useEffect } from 'react';
import { db } from './firebaseConfig';
import { collection, getDocs, orderBy, query, doc, updateDoc } from 'firebase/firestore';
import { FiMail, FiUser, FiPhone, FiCalendar, FiCheckCircle, FiXCircle, FiLoader, FiDownload, FiMessageSquare, FiEdit2, FiCheck, FiX } from 'react-icons/fi';
import './BetaTestersAdmin.css';

function BetaTestersAdmin() {
  const [testers, setTesters] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState('all'); // all, pending, invited, completed
  const [updating, setUpdating] = useState(null);
  const [showMessageEditor, setShowMessageEditor] = useState(false);
  const [editingPhone, setEditingPhone] = useState(null);
  const [phoneEditValue, setPhoneEditValue] = useState('');
  const [customMessage, setCustomMessage] = useState(() => {
    return localStorage.getItem('whatsappMessage') || `Habari {name}! 👋

Asante sana kwa kujiunga na programu ya majaribio ya Mboka Online Shopping. Msaada wako ni muhimu sana ili tuboreshe app kabla ya kuiachia kwa umma.

Unaweza kupakua au kusasisha toleo la majaribio hapa:
👉 https://play.google.com/store/apps/details?id=com.lidoxcoltd.mbokashopping

Tafadhali jaribu yafuatayo:

Kufungua akaunti na kuingia

Kuangalia bidhaa na categories

Kuongeza bidhaa nyingi

Kupakia picha nyingi kwa bidhaa

Kuweka order

Ukiona changamoto yoyote au una wazo la kuboresha, tafadhali nitumie.
Asante kwa ushirikiano—tujenge app bora ya kununua mtandaoni Tanzania! 🇹🇿🛒`;
  });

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

  const contactViaWhatsApp = (tester) => {
    const message = customMessage.replace('{name}', tester.name);

    // Clean phone number (remove spaces, dashes, etc.)
    const cleanPhone = tester.phone.replace(/[\s\-\(\)]/g, '');
    // Add + if not present
    const phoneNumber = cleanPhone.startsWith('+') ? cleanPhone : `+${cleanPhone}`;

    const encodedMessage = encodeURIComponent(message);
    const whatsappUrl = `https://wa.me/${phoneNumber}?text=${encodedMessage}`;
    window.open(whatsappUrl, '_blank');
  };

  const saveCustomMessage = () => {
    localStorage.setItem('whatsappMessage', customMessage);
    setShowMessageEditor(false);
    alert('Message saved successfully!');
  };

  const resetMessage = () => {
    const defaultMessage = `Habari {name}! 👋

Asante sana kwa kujiunga na programu ya majaribio ya Mboka Online Shopping. Msaada wako ni muhimu sana ili tuboreshe app kabla ya kuiachia kwa umma.

Unaweza kupakua au kusasisha toleo la majaribio hapa:
👉 https://play.google.com/store/apps/details?id=com.lidoxcoltd.mbokashopping

Tafadhali jaribu yafuatayo:

Kufungua akaunti na kuingia

Kuangalia bidhaa na categories

Kuongeza bidhaa nyingi

Kupakia picha nyingi kwa bidhaa

Kuweka order

Ukiona changamoto yoyote au una wazo la kuboresha, tafadhali nitumie.
Asante kwa ushirikiano—tujenge app bora ya kununua mtandaoni Tanzania! 🇹🇿🛒`;
    setCustomMessage(defaultMessage);
    localStorage.setItem('whatsappMessage', defaultMessage);
  };

  const startEditingPhone = (tester) => {
    setEditingPhone(tester.id);
    setPhoneEditValue(tester.phone);
  };

  const cancelEditingPhone = () => {
    setEditingPhone(null);
    setPhoneEditValue('');
  };

  const savePhoneNumber = async (testerId) => {
    if (!phoneEditValue.trim()) {
      alert('Phone number cannot be empty');
      return;
    }

    setUpdating(testerId);
    try {
      const testerRef = doc(db, 'beta_testers', testerId);
      await updateDoc(testerRef, {
        phone: phoneEditValue.trim()
      });

      // Update local state
      setTesters(prev => prev.map(tester =>
        tester.id === testerId
          ? { ...tester, phone: phoneEditValue.trim() }
          : tester
      ));

      setEditingPhone(null);
      setPhoneEditValue('');
    } catch (error) {
      console.error('Error updating phone number:', error);
      alert('Failed to update phone number. Please try again.');
    } finally {
      setUpdating(null);
    }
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
            onClick={() => setShowMessageEditor(!showMessageEditor)}
          >
            <FiMessageSquare />
            {showMessageEditor ? 'Hide' : 'Customize'} Message
          </button>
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

      {showMessageEditor && (
        <div className="message-editor-section">
          <div className="message-editor-card">
            <h3>Customize WhatsApp Message</h3>
            <p>Use <code>{'{name}'}</code> to insert the tester's name automatically.</p>
            <textarea
              value={customMessage}
              onChange={(e) => setCustomMessage(e.target.value)}
              placeholder="Enter your custom WhatsApp message..."
              rows={12}
              className="message-textarea"
            />
            <div className="message-editor-actions">
              <button
                className="btn-primary"
                onClick={saveCustomMessage}
              >
                Save Message
              </button>
              <button
                className="btn-secondary"
                onClick={resetMessage}
              >
                Reset to Default
              </button>
              <button
                className="btn-secondary"
                onClick={() => setShowMessageEditor(false)}
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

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
                      {editingPhone === tester.id ? (
                        <div className="phone-edit-container">
                          <input
                            type="tel"
                            value={phoneEditValue}
                            onChange={(e) => setPhoneEditValue(e.target.value)}
                            placeholder="+255 XXX XXX XXX"
                            className="phone-edit-input"
                            autoFocus
                          />
                          <button
                            className="phone-edit-btn save"
                            onClick={() => savePhoneNumber(tester.id)}
                            disabled={updating === tester.id}
                            title="Save phone number"
                          >
                            {updating === tester.id ? <FiLoader className="spin" /> : <FiCheck />}
                          </button>
                          <button
                            className="phone-edit-btn cancel"
                            onClick={cancelEditingPhone}
                            disabled={updating === tester.id}
                            title="Cancel editing"
                          >
                            <FiX />
                          </button>
                        </div>
                      ) : (
                        <span className="phone-display">
                          {tester.phone}
                          <button
                            className="phone-edit-trigger"
                            onClick={() => startEditingPhone(tester)}
                            title="Edit phone number"
                          >
                            <FiEdit2 />
                          </button>
                        </span>
                      )}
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

                  <button
                    className="status-btn whatsapp"
                    onClick={() => contactViaWhatsApp(tester)}
                    title="Contact via WhatsApp"
                  >
                    <FiMessageSquare />
                    WhatsApp
                  </button>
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