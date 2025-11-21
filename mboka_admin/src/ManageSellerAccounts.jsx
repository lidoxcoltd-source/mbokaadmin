import React, { useState, useEffect } from 'react';
import { db } from './firebaseConfig';
import { collection, getDocs, doc, updateDoc, deleteDoc, setDoc } from 'firebase/firestore';
import { FiUsers, FiEdit, FiTrash2, FiKey, FiSearch, FiUserPlus } from 'react-icons/fi';
import './ManageSellerAccounts.css';

function ManageSellerAccounts() {
  const [accounts, setAccounts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [showAddModal, setShowAddModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [selectedAccount, setSelectedAccount] = useState(null);
  const [formData, setFormData] = useState({
    phone: '',
    password: '',
    shopName: '',
    email: ''
  });

  useEffect(() => {
    fetchAccounts();
  }, []);

  const fetchAccounts = async () => {
    try {
      const querySnapshot = await getDocs(collection(db, 'seller_accounts'));
      const accountsData = querySnapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      }));
      setAccounts(accountsData);
    } catch (error) {
      console.error('Error fetching accounts:', error);
      alert('Imeshindikana kupata akaunti.');
    } finally {
      setLoading(false);
    }
  };

  const handleAddAccount = async (e) => {
    e.preventDefault();
    try {
      const newAccount = {
        ...formData,
        createdAt: new Date(),
        lastLogin: null
      };
      
      await setDoc(doc(db, 'seller_accounts', formData.phone), newAccount);
      setShowAddModal(false);
      setFormData({ phone: '', password: '', shopName: '', email: '' });
      fetchAccounts();
      alert('Akaunti imeongezwa kikamilifu.');
    } catch (error) {
      console.error('Error adding account:', error);
      alert('Imeshindikana kuongeza akaunti.');
    }
  };

  const handleEditAccount = async (e) => {
    e.preventDefault();
    try {
      await updateDoc(doc(db, 'seller_accounts', selectedAccount.id), {
        password: formData.password,
        shopName: formData.shopName,
        email: formData.email,
        updatedAt: new Date()
      });
      setShowEditModal(false);
      setSelectedAccount(null);
      setFormData({ phone: '', password: '', shopName: '', email: '' });
      fetchAccounts();
      alert('Akaunti imebadilishwa kikamilifu.');
    } catch (error) {
      console.error('Error updating account:', error);
      alert('Imeshindikana kubadilisha akaunti.');
    }
  };

  const handleDeleteAccount = async (accountId) => {
    if (!window.confirm('Je, una uhakika unataka kufuta akaunti hii?')) return;
    
    try {
      await deleteDoc(doc(db, 'seller_accounts', accountId));
      fetchAccounts();
      alert('Akaunti imefutwa kikamilifu.');
    } catch (error) {
      console.error('Error deleting account:', error);
      alert('Imeshindikana kufuta akaunti.');
    }
  };

  const handleResetPassword = async (account) => {
    const newPassword = prompt('Ingiza nenosiri mpya:');
    if (!newPassword) return;
    
    try {
      await updateDoc(doc(db, 'seller_accounts', account.id), {
        password: newPassword,
        updatedAt: new Date()
      });
      fetchAccounts();
      alert('Nenosiri limebadilishwa kikamilifu.');
    } catch (error) {
      console.error('Error resetting password:', error);
      alert('Imeshindikana kubadilisha nenosiri.');
    }
  };

  const openEditModal = (account) => {
    setSelectedAccount(account);
    setFormData({
      phone: account.phone,
      password: account.password,
      shopName: account.shopName || '',
      email: account.email || ''
    });
    setShowEditModal(true);
  };

  const filteredAccounts = accounts.filter(account =>
    account.phone.includes(searchTerm) ||
    (account.shopName && account.shopName.toLowerCase().includes(searchTerm.toLowerCase()))
  );

  if (loading) {
    return (
      <div className="manage-accounts-page">
        <div className="loading">Inapakia...</div>
      </div>
    );
  }

  return (
    <div className="manage-accounts-page">
      <header className="page-header">
        <div>
          <h1><FiUsers /> Usimamizi wa Akaunti za Wauzaji</h1>
          <p>Dhibiti akaunti za wauzaji na nenosiri zao</p>
        </div>
        <button className="btn-primary" onClick={() => setShowAddModal(true)}>
          <FiUserPlus /> Ongeza Akaunti
        </button>
      </header>

      <div className="dashboard-controls">
        <div className="search-box">
          <FiSearch />
          <input
            type="text"
            placeholder="Tafuta kwa namba au jina la duka..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>
      </div>

      <div className="accounts-table-container">
        <table className="accounts-table">
          <thead>
            <tr>
              <th>Namba ya Simu</th>
              <th>Jina la Duka</th>
              <th>Email</th>
              <th>Tarehe ya Kuunda</th>
              <th>Kitendo</th>
            </tr>
          </thead>
          <tbody>
            {filteredAccounts.map(account => (
              <tr key={account.id}>
                <td>{account.phone}</td>
                <td>{account.shopName || '-'}</td>
                <td>{account.email || '-'}</td>
                <td>{account.createdAt ? new Date(account.createdAt.seconds * 1000).toLocaleDateString('sw-TZ') : '-'}</td>
                <td>
                  <div className="action-buttons">
                    <button 
                      className="btn-icon edit"
                      onClick={() => openEditModal(account)}
                      title="Badilisha"
                    >
                      <FiEdit />
                    </button>
                    <button 
                      className="btn-icon reset"
                      onClick={() => handleResetPassword(account)}
                      title="Reset Nenosiri"
                    >
                      <FiKey />
                    </button>
                    <button 
                      className="btn-icon delete"
                      onClick={() => handleDeleteAccount(account.id)}
                      title="Futa"
                    >
                      <FiTrash2 />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Add Account Modal */}
      {showAddModal && (
        <div className="modal-overlay">
          <div className="modal">
            <div className="modal-header">
              <h2>Ongeza Akaunti Mpya</h2>
              <button className="close-btn" onClick={() => setShowAddModal(false)}>×</button>
            </div>
            <form onSubmit={handleAddAccount}>
              <div className="form-group">
                <label>Namba ya Simu *</label>
                <input
                  type="tel"
                  value={formData.phone}
                  onChange={(e) => setFormData({...formData, phone: e.target.value})}
                  placeholder="0755 123 456"
                  required
                />
              </div>
              <div className="form-group">
                <label>Nenosiri *</label>
                <input
                  type="password"
                  value={formData.password}
                  onChange={(e) => setFormData({...formData, password: e.target.value})}
                  placeholder="Nenosiri"
                  required
                />
              </div>
              <div className="form-group">
                <label>Jina la Duka</label>
                <input
                  type="text"
                  value={formData.shopName}
                  onChange={(e) => setFormData({...formData, shopName: e.target.value})}
                  placeholder="Jina la duka"
                />
              </div>
              <div className="form-group">
                <label>Email</label>
                <input
                  type="email"
                  value={formData.email}
                  onChange={(e) => setFormData({...formData, email: e.target.value})}
                  placeholder="email@example.com"
                />
              </div>
              <div className="modal-actions">
                <button type="button" className="btn-secondary" onClick={() => setShowAddModal(false)}>
                  Ghairi
                </button>
                <button type="submit" className="btn-primary">
                  Ongeza Akaunti
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit Account Modal */}
      {showEditModal && (
        <div className="modal-overlay">
          <div className="modal">
            <div className="modal-header">
              <h2>Badilisha Akaunti</h2>
              <button className="close-btn" onClick={() => setShowEditModal(false)}>×</button>
            </div>
            <form onSubmit={handleEditAccount}>
              <div className="form-group">
                <label>Namba ya Simu</label>
                <input
                  type="tel"
                  value={formData.phone}
                  disabled
                />
              </div>
              <div className="form-group">
                <label>Nenosiri Mpya</label>
                <input
                  type="password"
                  value={formData.password}
                  onChange={(e) => setFormData({...formData, password: e.target.value})}
                  placeholder="Nenosiri mpya"
                  required
                />
              </div>
              <div className="form-group">
                <label>Jina la Duka</label>
                <input
                  type="text"
                  value={formData.shopName}
                  onChange={(e) => setFormData({...formData, shopName: e.target.value})}
                  placeholder="Jina la duka"
                />
              </div>
              <div className="form-group">
                <label>Email</label>
                <input
                  type="email"
                  value={formData.email}
                  onChange={(e) => setFormData({...formData, email: e.target.value})}
                  placeholder="email@example.com"
                />
              </div>
              <div className="modal-actions">
                <button type="button" className="btn-secondary" onClick={() => setShowEditModal(false)}>
                  Ghairi
                </button>
                <button type="submit" className="btn-primary">
                  Badilisha
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

export default ManageSellerAccounts;