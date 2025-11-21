import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { db } from './firebaseConfig';
import { collection, query, where, getDocs, doc, updateDoc, serverTimestamp } from 'firebase/firestore';
import { FiLogIn, FiLock, FiPhone, FiArrowRight } from 'react-icons/fi';
import './SellerLogin.css';

function SellerLogin() {
  const [formData, setFormData] = useState({
    phone: '',
    password: ''
  });
  const [isLoading, setIsLoading] = useState(false);
  const navigate = useNavigate();

  useEffect(() => {
    // Check if already logged in
    const storedPhone = localStorage.getItem('sellerPhone');
    const storedPassword = localStorage.getItem('sellerPassword');
    if (storedPhone && storedPassword) {
      navigate('/seller-dashboard');
    }
  }, [navigate]);

  const handleInputChange = (e) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value
    });
  };

  const handleLogin = async (e) => {
    e.preventDefault();

    if (!formData.phone.trim() || !formData.password.trim()) {
      alert('Tafadhali ingiza namba ya simu na nenosiri');
      return;
    }

    setIsLoading(true);

    try {
      // Find account
      const accountsRef = collection(db, 'seller_accounts');
      const q = query(
        accountsRef,
        where('phone', '==', formData.phone.trim()),
        where('password', '==', formData.password.trim())
      );
      const querySnapshot = await getDocs(q);

      if (querySnapshot.empty) {
        alert('Namba ya simu au nenosiri sio sahihi');
        return;
      }

      const accountDoc = querySnapshot.docs[0];
      const accountData = accountDoc.data();

      if (!accountData.isActive) {
        alert('Akaunti yako imefungwa. Tafadhali wasiliana na timu ya support.');
        return;
      }

      if (!accountData.isApproved || accountData.approvalStatus !== 'approved') {
        alert('Akaunti yako bado haijaidhinishwa na msimamizi. Tafadhali subiri uidhinishaji kabla ya kuendelea.');
        return;
      }

      // Update last login
      await updateDoc(doc(db, 'seller_accounts', accountDoc.id), {
        lastLogin: serverTimestamp()
      });

      // Store login credentials
      localStorage.setItem('sellerPhone', formData.phone.trim());
      localStorage.setItem('sellerPassword', formData.password.trim());
      localStorage.setItem('sellerShopName', accountData.shopName || '');

      alert('Umefanikiwa kuingia!');

      // Navigate to dashboard
      setTimeout(() => {
        navigate('/seller-dashboard');
      }, 500);

    } catch (error) {
      console.error('Error logging in:', error);
      alert('Imeshindikana kuingia. Tafadhali jaribu tena.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="seller-login-page seller-theme">
      <div className="login-container">
        <div className="login-header">
          <div className="header-icon">
            <FiLogIn />
          </div>
          <h1>Ingia kwenye Akaunti Yako</h1>
          <p>Ingiza namba ya simu na nenosiri ili ufikie dashboard yako</p>
        </div>

        <form onSubmit={handleLogin} className="login-form">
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
              placeholder="Nenosiri"
              required
            />
          </div>

          <button
            type="submit"
            className="btn-login"
            disabled={isLoading}
          >
            {isLoading ? (
              <>
                <div className="spinner"></div>
                Inaingia...
              </>
            ) : (
              <>
                Ingia
                <FiArrowRight />
              </>
            )}
          </button>
        </form>

        <div className="login-footer">
          <p>Huna akaunti? <a href="/seller">Unda akaunti mpya</a></p>
        </div>
      </div>
    </div>
  );
}

export default SellerLogin;