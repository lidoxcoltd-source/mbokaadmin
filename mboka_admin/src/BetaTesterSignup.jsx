import React, { useState } from 'react';
import { db } from './firebaseConfig';
import { collection, addDoc, serverTimestamp } from 'firebase/firestore';
import { FiMail, FiUser, FiPhone, FiMapPin, FiCheckCircle, FiLoader, FiShoppingBag, FiStar, FiZap } from 'react-icons/fi';
import './BetaTesterSignup.css';

function BetaTesterSignup() {
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    phone: ''
  });
  const [loading, setLoading] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState('');

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: value
    }));
    setError('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!formData.name || !formData.email || !formData.phone) {
      setError('Tafadhali jaza sehemu zote');
      return;
    }

    if (!/\S+@\S+\.\S+/.test(formData.email)) {
      setError('Tafadhali ingiza anwani ya barua pepe sahihi');
      return;
    }

    setLoading(true);
    setError('');

    try {
      await addDoc(collection(db, 'beta_testers'), {
        ...formData,
        submittedAt: serverTimestamp(),
        status: 'pending'
      });

      setSubmitted(true);
    } catch (error) {
      console.error('Error adding beta tester:', error);
      setError('Imeshindikana kutuma. Tafadhali jaribu tena.');
    } finally {
      setLoading(false);
    }
  };

  if (submitted) {
    return (
      <div className="beta-signup-container">
        <div className="success-animation">
          <div className="success-icon">
            <FiCheckCircle />
          </div>
          <h1 className="success-title">Karibu Kujaribu App!</h1>
          <p className="success-message">
            Asante kwa kupendezwa na Kujaribu Mboka Online Shopping!
            Tutakutumia barua pepe ya mwaliko na maagizo ya kupakua hivi karibuni.
          </p>
          <div className="success-features">
            <div className="feature-item">
              <FiStar />
              <span>Kuwa miongoni mwa wa kwanza kujaribu programu yetu</span>
            </div>
            <div className="feature-item">
              <FiZap />
              <span>Saidia kuunda mustakabali wa ununuzi mtandaoni</span>
            </div>
            <div className="feature-item">
              <FiShoppingBag />
              <span>Pata huduma za upatikanaji wa mapema za kipekee</span>
            </div>
          </div>
        </div>
      </div>
    );
  }

return (
    <div className="beta-signup-container">
        <div className="hero-section">
            <div className="hero-content">
                <div className="hero-text">
                    <h1 className="hero-title">
                      <span className="hero-kick">KARIBU</span>
                      <br />
                      Kujaribu Mboka Online Shopping
                    </h1>
                    <p className="hero-subtitle">
                        Kuwa miongoni mwa watu wa kwanza kupata uzoefu wa mustakabali wa ununuzi mtandaoni Mkoa wa Tabora.
                        Saidia kujaribu fetures zote za App ya Mboka Online Shopping!
                    </p>
                    
                </div>
            </div>
        </div>

        <div className="signup-section">
            <div className="signup-card">
                <div className="card-header">
                  <div className="header-left">
                   
                    <div className="header-body">
                    
                      <p className="header-sub">Jaza fomu hapa chini ili kujiunga na programu yetu ya kujaribu Fetures za App </p>
                    </div>
                  </div>
               
                </div>

                <form onSubmit={handleSubmit} className="signup-form">
                    <div className="form-group">
                        <label htmlFor="name" style={{ color: '#fff', fontWeight: 600 }}>
                            <FiUser />
                            Jina Kamili
                        </label>
                        <input
                            id="name"
                            name="name"
                            type="text"
                            value={formData.name}
                            onChange={handleInputChange}
                            placeholder="Ingiza jina lako kamili"
                            required
                        />
                    </div>

                    <div className="form-group">
                        <label htmlFor="email" style={{ color: '#fff', fontWeight: 600 }}>
                            <FiMail />
                            Anwani ya Barua Pepe
                        </label>
                        <input
                            id="email"
                            name="email"
                            type="email"
                            value={formData.email}
                            onChange={handleInputChange}
                            placeholder="barua.pepe@yako.com"
                            required
                        />
                    </div>

                    <div className="form-group">
                        <label htmlFor="phone" style={{ color: '#fff', fontWeight: 600 }}>
                            <FiPhone />
                            Namba ya Simu
                        </label>
                        <input
                            id="phone"
                            name="phone"
                            type="tel"
                            value={formData.phone}
                            onChange={handleInputChange}
                            placeholder="+255 XXX XXX XXX"
                            required
                        />
                    </div>

                    {error && (
                        <div className="error-message">
                            {error}
                        </div>
                    )}

                    <button
                        type="submit"
                        className="submit-btn"
                        disabled={loading}
                    >
                        {loading ? (
                            <>
                                <FiLoader className="spin" />
                                Inatuma...
                            </>
                        ) : (
                            <>
                                <FiCheckCircle />
                                Jiunge na Programu ya Beta
                            </>
                        )}
                    </button>
                </form>

                <div className="signup-footer">
                    <p style={{ color: '#fff', fontWeight: 500 }}>Kwa kujiunga, unakubali kupokea sasisho kuhusu Mboka Online Shopping na kushiriki katika programu yetu ya kupima beta.</p>
                </div>
            </div>
        </div>

        <div className="stats-section">
          <div className="stats-container">
            <div className="stat-item">
              <div className="stat-icon"><FiShoppingBag /></div>
              <div className="stat-number">1000+</div>
              <div className="stat-label">Bidhaa Zinazopatikana</div>
            </div>

            <div className="stat-item">
              <div className="stat-icon"><FiStar /></div>
              <div className="stat-number">50+</div>
              <div className="stat-label">Wauzaji wa Ndani</div>
            </div>

            <div className="stat-item">
              <div className="stat-icon"><FiZap /></div>
              <div className="stat-number">24/7</div>
              <div className="stat-label">Msaada wa Wateja</div>
            </div>
          </div>
        </div>

        <footer className="site-footer">
          <div className="footer-container">
            <div className="contact-item">
              <FiPhone />
              <a href="tel:+255712345678">+255 655 900 595</a>
            </div>
            <div className="contact-item">
              <FiMail />
              <a href="mailto:contact@mboka.co.tz">lidoxcoltd@gmail.com</a>
            </div>
            <div className="contact-item">
              <FiMapPin />
              <span>Tabora, Tanzania</span>
            </div>
          </div>
          <div className="footer-bottom">© {new Date().getFullYear()} Mboka Online Shopping. Haki zote zimehifadhiwa.</div>
        </footer>

    </div>

  );
}

export default BetaTesterSignup;