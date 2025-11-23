import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { FiShoppingBag, FiPackage, FiTrendingUp, FiLock, FiArrowRight, FiCheckCircle, FiStar, FiUsers, FiAward, FiSmartphone } from 'react-icons/fi';
import mbokaIcon from './assets/mbokaicon.png';
import './SellerWelcome.css';
import { collection, query, where, getDocs } from 'firebase/firestore';
import { db } from './firebaseConfig';

function SellerWelcome() {
  const [shopName, setShopName] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [hasAccount, setHasAccount] = useState(false);
  const [phoneInput, setPhoneInput] = useState('');
  const navigate = useNavigate();

  useEffect(() => {
    // Check if seller is already logged in
    const storedPhone = localStorage.getItem('sellerPhone');
    const storedPassword = localStorage.getItem('sellerPassword');
    if (storedPhone && storedPassword) {
      navigate('/seller-dashboard');
    }
  }, [navigate]);

  // Check if account exists in DB but not logged in
  useEffect(() => {
    const checkIfAccountExists = async () => {
      if (!phoneInput) return;
      const accountsRef = collection(db, 'seller_accounts');
      const q = query(accountsRef, where('phone', '==', phoneInput.trim()));
      const querySnapshot = await getDocs(q);
      setHasAccount(!querySnapshot.empty && !localStorage.getItem('sellerPhone'));
    };
    checkIfAccountExists();
  }, [phoneInput]);

  const handleGetStarted = () => {
    if (!shopName.trim()) {
      alert('Tafadhali ingiza jina la duka lako');
      return;
    }

    setIsLoading(true);

    // Store shop name for later use
    localStorage.setItem('sellerShopName', shopName.trim());

    // Navigate to account creation
    setTimeout(() => {
      navigate('/seller-create-account');
    }, 1000);
  };

  const features = [
    {
      icon: <FiPackage />,
      title: 'Wasilisha Bidhaa',
      description: 'Wasilisha bidhaa zako kwa urahisi kupitia fomu rahisi na ya kisasa',
      color: 'var(--seller-primary)'
    },
    {
      icon: <FiTrendingUp />,
      title: 'Fuatilia Maendeleo',
      description: 'Angalia hali ya wasilisho lako na maoni ya wakaguzi kwa wakati halisi',
      color: 'var(--seller-accent)'
    },
    {
      icon: <FiLock />,
      title: 'Usalama na Uaminifu',
      description: 'Taarifa zako ziko salama na zinafanyiwa ukaguzi wa kina na wataalamu',
      color: 'var(--seller-primary)'
    }
  ];

  const benefits = [
    { icon: <FiStar />, text: 'Bure kabisa - Hakuna ada za kujiunga' },
    { icon: <FiUsers />, text: 'Wateja wengi - Fikia maelfu ya wateja' },
    { icon: <FiAward />, text: 'Ubora - Bidhaa zako zinakaguliwa' },
    { icon: <FiSmartphone />, text: 'Mobile-friendly - Sogeza kila mahali' }
  ];

  return (
    <div className="seller-welcome-page">
      {/* Hero Section */}
      <div className="welcome-hero">
        <div className="hero-background">
          <div className="hero-shapes">
            <div className="shape shape-1"></div>
            <div className="shape shape-2"></div>
            <div className="shape shape-3"></div>
          </div>
        </div>
        <div className="hero-content">
          <div className="hero-logo">
            <img src={mbokaIcon} alt="Mboka Logo" />
            <div className="logo-glow"></div>
          </div>
          <h1 className="hero-title">
            <span className="hero-title-main">Karibu Mboka</span>
            <span className="hero-title-sub">Online Sellers</span>
          </h1>
          <p className="hero-subtitle">
            Jukwaa la kuuza bidhaa zako mtandaoni. Wasilisha bidhaa zako na ufikie wateja wengi zaidi.
          </p>
          <div className="hero-stats">
            <div className="stat">
              <span className="stat-number">10K+</span>
              <span className="stat-label">Wauzaji</span>
            </div>
            <div className="stat">
              <span className="stat-number">50K+</span>
              <span className="stat-label">Bidhaa</span>
            </div>
            <div className="stat">
              <span className="stat-number">100K+</span>
              <span className="stat-label">Wateja</span>
            </div>
          </div>
        </div>
      </div>

      {/* Main Content */}
      <div className="welcome-content">
        {/* Login Card - always shown */}
        <div className="shop-setup-card" style={{ marginBottom: 32 }}>
          <div className="card-header">
            <div className="card-icon">
              <FiLock />
            </div>
            <h2>Ingia kwenye Akaunti Yako</h2>
            <p>Umesajiliwa tayari? Ingia moja kwa moja kwenye akaunti yako ya muuzaji.</p>
          </div>
          <div className="shop-form">
            <form action="/seller-login" method="get" style={{ width: '100%' }}>
              <div className="form-group">
                <label htmlFor="loginPhone">
                  <FiSmartphone />
                  Namba ya Simu
                </label>
                <input
                  type="tel"
                  id="loginPhone"
                  name="phone"
                  placeholder="Ingiza namba ya simu"
                  required
                />
              </div>
              <div className="form-group">
                <label htmlFor="loginPassword">
                  <FiLock />
                  Nenosiri
                </label>
                <input
                  type="password"
                  id="loginPassword"
                  name="password"
                  placeholder="Ingiza nenosiri"
                  required
                />
              </div>
              <button type="submit" className="btn-primary" style={{ width: '100%' }}>
                <FiLock /> Login to Your Seller Account
              </button>
            </form>
          </div>
        </div>
        {/* Account Creation Card - always shown */}
        <div className="shop-setup-card">
          <div className="card-header">
            <div className="card-icon">
              <FiShoppingBag />
            </div>
            <h2>Anza kwa Kuingiza Taarifa za Duka Lako</h2>
            <p>Ingiza jina la duka lako ili tuweze kukutambulisha vizuri</p>
          </div>
          <div className="shop-form">
            <div className="form-group">
              <label htmlFor="shopName">
                <FiShoppingBag />
                Jina la Duka
              </label>
              <input
                type="text"
                id="shopName"
                value={shopName}
                onChange={(e) => setShopName(e.target.value)}
                placeholder="Mfano: Duka la Electronics XYZ"
                maxLength={100}
                required
              />
              <div className="input-footer">
                <small>{shopName.length}/100 herufi</small>
                {shopName.trim() && <FiCheckCircle className="input-check" />}
              </div>
            </div>

            <button
              className="btn-primary"
              onClick={handleGetStarted}
              disabled={isLoading || !shopName.trim()}
            >
              {isLoading ? (
                <>
                  <div className="spinner"></div>
                  Inaandaliwa...
                </>
              ) : (
                <>
                  Anza Sasa
                  <FiArrowRight />
                </>
              )}
            </button>
          </div>
        </div>

        {/* Benefits Section */}
        <div className="benefits-section">
          <h2>Faida za Kujiunga na Mboka</h2>
          <div className="benefits-grid">
            {benefits.map((benefit, index) => (
              <div key={index} className="benefit-item">
                <div className="benefit-icon" style={{ color: index % 2 === 0 ? 'var(--seller-primary)' : 'var(--seller-accent)' }}>
                  {benefit.icon}
                </div>
                <span className="benefit-text">{benefit.text}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Features Section */}
        <div className="features-section">
          <div className="section-header">
            <h2>Huduma zetu</h2>
            <p>Tuna kila kitu unachohitaji kuuza bidhaa zako mtandaoni</p>
          </div>
          <div className="features-grid">
            {features.map((feature, index) => (
              <div key={index} className="feature-card">
                <div className="feature-icon" style={{ background: `linear-gradient(135deg, ${feature.color}, ${feature.color}dd)` }}>
                  {feature.icon}
                </div>
                <h3>{feature.title}</h3>
                <p>{feature.description}</p>
                <div className="feature-arrow">
                  <FiArrowRight />
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Steps Section */}
        <div className="steps-section">
          <div className="section-header">
            <h2>Jinsi ya Kuanza</h2>
            <p>Hatuwezi kusubiri kuona bidhaa zako kwenye jukwaa letu!</p>
          </div>
          <div className="steps-container">
            <div className="step">
              <div className="step-number">1</div>
              <div className="step-connector"></div>
              <div className="step-content">
                <h4>Ingiza Taarifa za Duka</h4>
                <p>Toa jina la duka lako na maelezo muhimu</p>
              </div>
            </div>
            <div className="step">
              <div className="step-number">2</div>
              <div className="step-connector"></div>
              <div className="step-content">
                <h4>Wasilisha Bidhaa</h4>
                <p>Pakia picha na maelezo ya bidhaa zako</p>
              </div>
            </div>
            <div className="step">
              <div className="step-number">3</div>
              <div className="step-content">
                <h4>Fuatilia na Uza</h4>
                <p>Fuatilia wasilisho lako na uanze kuuza</p>
              </div>
            </div>
          </div>
        </div>

        {/* CTA Section */}
        <div className="cta-section">
          <div className="cta-content">
            <div className="cta-icon">
              <FiAward />
            </div>
            <h2>Tayari Kuanza?</h2>
            <p>Ingiza jina la duka lako hapo juu na uanze safari yako ya uuzaji mtandaoni</p>
            <div className="cta-features">
              {benefits.slice(0, 3).map((benefit, index) => (
                <div key={index} className="cta-feature">
                  {benefit.icon}
                  <span>{benefit.text.split(' - ')[1]}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default SellerWelcome;