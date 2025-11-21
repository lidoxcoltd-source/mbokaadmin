import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { FiShoppingBag, FiPackage, FiTrendingUp, FiLock, FiArrowRight, FiCheckCircle } from 'react-icons/fi';
import mbokaIcon from './assets/mbokaicon.png';
import './SellerWelcome.css';

function SellerWelcome() {
  const [shopName, setShopName] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const navigate = useNavigate();

  useEffect(() => {
    // Check if seller is already logged in
    const storedPhone = localStorage.getItem('sellerPhone');
    const storedPassword = localStorage.getItem('sellerPassword');
    if (storedPhone && storedPassword) {
      navigate('/seller-dashboard');
    }
  }, [navigate]);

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
      description: 'Wasilisha bidhaa zako kwa urahisi kupitia fomu rahisi'
    },
    {
      icon: <FiTrendingUp />,
      title: 'Fuatilia Maendeleo',
      description: 'Angalia hali ya wasilisho lako na maoni ya wakaguzi'
    },
    {
      icon: <FiLock />,
      title: 'Usalama na Uaminifu',
      description: 'Taarifa zako ziko salama na zinafanyiwa ukaguzi wa kina'
    }
  ];

  return (
    <div className="seller-welcome-page seller-theme">
      <div className="welcome-hero">
        <div className="hero-content">
          <div className="hero-logo">
            <img src={mbokaIcon} alt="Mboka Logo" style={{ width: '100%', height: '100%', objectFit: 'cover', borderRadius: '50%' }} />
          </div>
          <h1>Karibu Mboka Online</h1>
          <p className="hero-subtitle">
            Jukwaa la kuuza bidhaa zako mtandaoni. Wasilisha bidhaa zako na ufikie wateja wengi zaidi.
          </p>
        </div>
      </div>

      <div className="welcome-content">
        <div className="shop-setup-card">
          <div className="card-header">
            <h2><FiShoppingBag /> Anza kwa Kuingiza Taarifa za Duka Lako</h2>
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
              <small>{shopName.length}/100 herufi</small>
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

        <div className="features-section">
          <h2>Faida za Kujiunga na Mboka</h2>
          <div className="features-grid">
            {features.map((feature, index) => (
              <div key={index} className="feature-card">
                <div className="feature-icon">
                  {feature.icon}
                </div>
                <h3>{feature.title}</h3>
                <p>{feature.description}</p>
              </div>
            ))}
          </div>
        </div>

        <div className="steps-section">
          <h2>Jinsi ya Kuanza</h2>
          <div className="steps-container">
            <div className="step">
              <div className="step-number">1</div>
              <div className="step-content">
                <h4>Ingiza Taarifa za Duka</h4>
                <p>Toa jina la duka lako na maelezo muhimu</p>
              </div>
            </div>
            <div className="step">
              <div className="step-number">2</div>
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

        <div className="cta-section">
          <div className="cta-content">
            <h2>Tayari Kuanza?</h2>
            <p>Ingiza jina la duka lako hapo juu na uanze safari yako ya uuzaji mtandaoni</p>
            <div className="cta-features">
              <div className="cta-feature">
                <FiCheckCircle />
                <span>Bure kabisa</span>
              </div>
              <div className="cta-feature">
                <FiCheckCircle />
                <span>Hakuna ada za kujiunga</span>
              </div>
              <div className="cta-feature">
                <FiCheckCircle />
                <span>Msaada 24/7</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default SellerWelcome;