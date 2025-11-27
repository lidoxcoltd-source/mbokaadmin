import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { db } from './firebaseConfig';
import { collection, addDoc, query, where, getDocs, serverTimestamp } from 'firebase/firestore';
import { FiUser, FiLock, FiPhone, FiArrowRight, FiCheckCircle, FiMapPin } from 'react-icons/fi';
import './SellerAccountCreation.css';

function SellerAccountCreation() {
  const [formData, setFormData] = useState({
    phone: '',
    password: '',
    confirmPassword: '',
    shopLocation: ''
  });
  const [isLoading, setIsLoading] = useState(false);
  const [shopName, setShopName] = useState('');
  const [hasAccount, setHasAccount] = useState(false);
  const navigate = useNavigate();

  useEffect(() => {
    // Check if shop name is set
    const storedShopName = localStorage.getItem('sellerShopName');
    if (!storedShopName) {
      navigate('/seller');
      return;
    }
    setShopName(storedShopName);

    // Check if already has account
    const storedPhone = localStorage.getItem('sellerPhone');
    const storedPassword = localStorage.getItem('sellerPassword');
    if (storedPhone && storedPassword) {
      navigate('/seller-dashboard');
    }

    // Check if already has account in DB but not logged in
    const checkIfAccountExists = async () => {
      if (!formData.phone) return;
      const accountsRef = collection(db, 'seller_accounts');
      const q = query(accountsRef, where('phone', '==', formData.phone.trim()));
      const querySnapshot = await getDocs(q);
      setHasAccount(!querySnapshot.empty && !localStorage.getItem('sellerPhone'));
    };
    checkIfAccountExists();
  }, [formData.phone, navigate]);

  const handleInputChange = (e) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value
    });
  };

  const handleCreateAccount = async (e) => {
    e.preventDefault();

    if (!formData.phone.trim() || !formData.password.trim() || !formData.confirmPassword.trim() || !formData.shopLocation.trim()) {
      alert('Tafadhali jaza sehemu zote, pamoja na Mahali pa Duka/Lango.');
      return;
    }

    if (formData.password !== formData.confirmPassword) {
      alert('Nenosiri halilingani');
      return;
    }

    if (formData.password.length < 6) {
      alert('Nenosiri lazima iwe na angalau herufi 6');
      return;
    }

    setIsLoading(true);

    try {
      // Check if phone number already exists
      const accountsRef = collection(db, 'seller_accounts');
      const q = query(accountsRef, where('phone', '==', formData.phone.trim()));
      const querySnapshot = await getDocs(q);

      if (!querySnapshot.empty) {
        alert('Namba ya simu tayari imesajiliwa. Tafadhali ingia badala yake.');
        navigate('/seller-login');
        return;
      }

      // Create account
      const accountData = {
        phone: formData.phone.trim(),
        password: formData.password.trim(),
        shopName: shopName,
        shopLocation: formData.shopLocation.trim(),
        createdAt: serverTimestamp(),
        lastLogin: null,
        isActive: true,
        isApproved: false, // Requires admin approval
        approvalStatus: 'pending' // pending, approved, rejected
      };

      await addDoc(collection(db, 'seller_accounts'), accountData);

      // Store login credentials
      localStorage.setItem('sellerPhone', formData.phone.trim());
      localStorage.setItem('sellerPassword', formData.password.trim());

      alert('Akaunti imeundwa kikamilifu! Subiri uidhinishaji kutoka kwa msimamizi ili uanze kuwasilisha bidhaa.');

      // Navigate to dashboard (but they won't be able to submit until approved)
      setTimeout(() => {
        navigate('/seller-dashboard');
      }, 1000);

    } catch (error) {
      console.error('Error creating account:', error);
      alert('Imeshindikana kuunda akaunti. Tafadhali jaribu tena.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="seller-account-creation-page seller-theme">
      <div className="account-creation-container">
        {/* Show login button if account exists but not logged in */}
        {hasAccount && (
          <div style={{ marginBottom: 16, textAlign: 'center' }}>
            <a href="/seller-login" className="btn-primary">
              <FiUser /> Login to Your Seller Account
            </a>
          </div>
        )}
        <div className="creation-header">
          <div className="header-icon">
            <FiUser />
          </div>
          <h1>Unda Akaunti Yako</h1>
          <p><strong>Duka:</strong> {shopName}</p>
          <p>Jaza maelezo yako ili uunda akaunti na ufikie dashboard yako</p>
        </div>

        <form onSubmit={handleCreateAccount} className="account-form">
          <div className="form-group">
            <label htmlFor="phone">
              <FiPhone />
              Namba ya Simu
            </label>
            <input
              type="tel"
              id="phone"
              name="phone"
              value={formData.phone}
              onChange={handleInputChange}
              placeholder="0755 123 456"
              required
            />
          </div>

          <div className="form-group">
            <label htmlFor="password">
              <FiLock />
              Nenosiri
            </label>
            <input
              type="password"
              id="password"
              name="password"
              value={formData.password}
              onChange={handleInputChange}
              placeholder="Nenosiri (angalau herufi 6)"
              minLength="6"
              required
            />
          </div>

          <div className="form-group">
            <label htmlFor="confirmPassword">
              <FiLock />
              Thibitisha Nenosiri
            </label>
            <input
              type="password"
              id="confirmPassword"
              name="confirmPassword"
              value={formData.confirmPassword}
              onChange={handleInputChange}
              placeholder="Rudia nenosiri"
              minLength="6"
              required
            />
          </div>

          <div className="form-group">
            <label htmlFor="shopLocation">
              <FiMapPin />
              Mahali pa Duka/Lango
            </label>
            <input
              type="text"
              id="shopLocation"
              name="shopLocation"
              value={formData.shopLocation}
              onChange={handleInputChange}
              placeholder="k.m. Mtaa wa Uhuru, Kariakoo"
              required
            />
          </div>

          <button
            type="submit"
            className="btn-create-account"
            disabled={isLoading}
          >
            {isLoading ? (
              <>
                <div className="spinner"></div>
                Inaunda...
              </>
            ) : (
              <>
                Unda Akaunti
                <FiArrowRight />
              </>
            )}
          </button>
        </form>

        <div className="creation-footer">
          <p>Tayari una akaunti? <a href="/seller-login">Ingia hapa</a></p>
        </div>
      </div>
    </div>
  );
}

export default SellerAccountCreation;