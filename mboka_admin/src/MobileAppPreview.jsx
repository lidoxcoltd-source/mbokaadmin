import React from 'react';
import { useNavigate } from 'react-router-dom';
import './MobileAppPreview.css';
import { FiSearch, FiShoppingCart, FiHome, FiUser, FiMenu } from 'react-icons/fi';

function MobileAppPreview() {
  const navigate = useNavigate();

  const openBeta = () => navigate('/beta-signup');

  return (
    <div className="mobile-preview-root">
      <div className="device-frame">
        <header className="mobile-topbar">
          <div className="search-wrap">
            <input placeholder="Tafuta" aria-label="search" />
            <button className="search-btn"><FiSearch /></button>
          </div>
        </header>

        <main className="mobile-content">
          <nav className="category-row">
            <button className="cat-btn"><FiMenu /><span>Categor</span></button>
            <div className="cat-scroll">
              <div className="cat-item">Vifaa vya Ndani</div>
              <div className="cat-item">Nguo/Viatu</div>
              <div className="cat-item">Simu na Vifaa</div>
              <div className="cat-item">Furniture</div>
              <div className="cat-item">More</div>
            </div>
          </nav>

          <section className="hero-banner">
            <div className="hero-title">MnadaUmeisha</div>
            <div className="hero-image" />
            <div className="hero-cta">
              <button className="cta-btn" onClick={openBeta}>Jiunge na Beta</button>
            </div>
          </section>

          <section className="category-cards">
            <h4>Category Zinazotrend</h4>
            <div className="cards-row">
              <div className="card">Viatu</div>
              <div className="card">Yebo Shoes</div>
              <div className="card">Mchanganyiko</div>
              <div className="card">Flat Shoes</div>
            </div>
          </section>

          <section className="product-list">
            <h4>Vili Vonunuliwa Zaidi</h4>
            <div className="products">
              <div className="product">
                <div className="thumb" />
                <div className="p-info">
                  <div className="p-title">Viatu vya Kike</div>
                  <div className="p-price">Tsh 40,000</div>
                </div>
              </div>
              <div className="product">
                <div className="thumb" />
                <div className="p-info">
                  <div className="p-title">Viatu Vya Kike</div>
                  <div className="p-price">Tsh 12,000</div>
                </div>
              </div>
            </div>
          </section>
        </main>

          <footer className="mobile-nav">
          <button onClick={() => navigate('/')}><FiHome />Home</button>
          <button onClick={() => navigate('/beta-signup')}><FiShoppingCart />Tuagize</button>
          <button className="central" onClick={openBeta}><FiShoppingCart /></button>
          <button onClick={() => navigate('/cart')}><FiUser />Kikapu</button>
          <button onClick={() => navigate('/account')}><FiUser />Account</button>
        </footer>
      </div>
    </div>
  );
}

export default MobileAppPreview;
