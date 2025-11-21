import React, { useState } from 'react';
import { FiLink, FiCopy, FiCheck, FiExternalLink, FiUsers, FiPackage, FiSettings, FiShoppingCart } from 'react-icons/fi';
import './UrlManager.css';

function UrlManager() {
  const [copiedStates, setCopiedStates] = useState({});

  const copyToClipboard = async (text, buttonId) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedStates(prev => ({ ...prev, [buttonId]: true }));
      setTimeout(() => {
        setCopiedStates(prev => ({ ...prev, [buttonId]: false }));
      }, 2000);
    } catch (err) {
      console.error('Failed to copy: ', err);
      // Fallback for older browsers
      const textArea = document.createElement('textarea');
      textArea.value = text;
      document.body.appendChild(textArea);
      textArea.select();
      document.execCommand('copy');
      document.body.removeChild(textArea);
      setCopiedStates(prev => ({ ...prev, [buttonId]: true }));
      setTimeout(() => {
        setCopiedStates(prev => ({ ...prev, [buttonId]: false }));
      }, 2000);
    }
  };

  const routeCategories = [
    {
      title: 'Public Routes',
      icon: <FiUsers />,
      routes: [
        { name: 'Home/Beta Signup', path: '/beta-signup', description: 'Public beta tester registration' },
        { name: 'Mobile App Preview', path: '/mobile-home', description: 'Mobile app home preview' },
        { name: 'Privacy Policy', path: '/privacy-policy', description: 'Privacy policy page' },
        { name: 'Terms of Service', path: '/terms-of-service', description: 'Terms and conditions' },
      ]
    },
    {
      title: 'Seller Routes',
      icon: <FiPackage />,
      routes: [
        { name: 'Seller Welcome', path: '/seller', description: 'Seller onboarding and shop setup' },
        { name: 'Product Submission', path: '/seller-submit', description: 'Seller product submission form' },
        { name: 'Seller Dashboard', path: '/seller-dashboard', description: 'Seller submissions management' },
      ]
    },
    {
      title: 'Admin Routes',
      icon: <FiSettings />,
      routes: [
        { name: 'Dashboard', path: '/dashboard', description: 'Main admin dashboard' },
        { name: 'Manage Products', path: '/manage-products', description: 'Product inventory management' },
        { name: 'Manage Orders', path: '/manage-orders', description: 'Order processing and management' },
        { name: 'Manage Users', path: '/manage-users', description: 'User account management' },
        { name: 'Categories', path: '/manage-categories', description: 'Product category management' },
        { name: 'Homepage Sections', path: '/manage-homepage-sections', description: 'Homepage content management' },
        { name: 'Coupons', path: '/coupons', description: 'Coupon and discount management' },
        { name: 'Create Coupon', path: '/create-coupon', description: 'New coupon creation' },
        { name: 'Auctions', path: '/manage-auctions', description: 'Auction management' },
        { name: 'Create Auction', path: '/create-auction', description: 'New auction creation' },
        { name: 'Auction Details', path: '/auction/:id', description: 'Individual auction details' },
        { name: 'Dropdown Titles', path: '/manage-dropdown-titles', description: 'Dropdown menu management' },
        { name: 'Rewards', path: '/admin-rewards', description: 'Admin rewards management' },
        { name: 'Reports', path: '/reports', description: 'Analytics and reporting' },
        { name: 'Announcements', path: '/announcements', description: 'System announcements' },
        { name: 'Seller Submissions', path: '/manage-seller-submissions', description: 'Review seller product submissions' },
        { name: 'Media Upload', path: '/upload-media', description: 'File and media management' },
        { name: 'Beta Testers', path: '/beta-testers-admin', description: 'Beta tester management' },
        { name: 'Mobile Preview', path: '/mobile-app-preview', description: 'Mobile app preview' },
        { name: 'Privacy Policy Editor', path: '/privacy-policy-editor', description: 'Edit privacy policy' },
        { name: 'Terms Editor', path: '/terms-of-service-editor', description: 'Edit terms of service' },
        { name: 'Contact Info Editor', path: '/contact-info-editor', description: 'Edit contact information' },
        { name: 'App Settings', path: '/app-block-settings', description: 'Application settings' },
        { name: 'Permissions', path: '/admin-permissions', description: 'Admin permission management' },
        { name: 'URL Manager', path: '/url-manager', description: 'Application URL management' },
      ]
    }
  ];

  const getFullUrl = (path) => {
    return `${window.location.origin}${path}`;
  };

  return (
    <div className="url-manager-page">
      <header className="page-header">
        <h1><FiLink /> URL Manager</h1>
        <p className="page-header .subtle">Manage and copy all application URLs</p>
      </header>

      <div className="url-stats">
        <div className="stat-card">
          <FiLink />
          <div className="stat-info">
            <span className="stat-number">
              {routeCategories.reduce((total, category) => total + category.routes.length, 0)}
            </span>
            <span className="stat-label">Total URLs</span>
          </div>
        </div>
        <div className="stat-card">
          <FiUsers />
          <div className="stat-info">
            <span className="stat-number">{routeCategories[0].routes.length}</span>
            <span className="stat-label">Public Routes</span>
          </div>
        </div>
        <div className="stat-card">
          <FiPackage />
          <div className="stat-info">
            <span className="stat-number">{routeCategories[1].routes.length}</span>
            <span className="stat-label">Seller Routes</span>
          </div>
        </div>
        <div className="stat-card">
          <FiSettings />
          <div className="stat-info">
            <span className="stat-number">{routeCategories[2].routes.length}</span>
            <span className="stat-label">Admin Routes</span>
          </div>
        </div>
      </div>

      <div className="url-categories">
        {routeCategories.map((category, categoryIndex) => (
          <div key={categoryIndex} className="category-section">
            <div className="category-header">
              {category.icon}
              <h2>{category.title}</h2>
              <span className="route-count">{category.routes.length} routes</span>
            </div>

            <div className="routes-grid">
              {category.routes.map((route, routeIndex) => (
                <div key={routeIndex} className="route-card">
                  <div className="route-info">
                    <h3>{route.name}</h3>
                    <p>{route.description}</p>
                    <code className="route-path">{route.path}</code>
                  </div>

                  <div className="route-actions">
                    <button
                      className="action-btn copy-btn"
                      onClick={() => copyToClipboard(getFullUrl(route.path), `${route.path}-full`)}
                      title="Copy full URL"
                    >
                      {copiedStates[`${route.path}-full`] ? <FiCheck /> : <FiCopy />}
                      {copiedStates[`${route.path}-full`] ? 'Copied!' : 'Copy URL'}
                    </button>

                    <button
                      className="action-btn copy-path-btn"
                      onClick={() => copyToClipboard(route.path, `${route.path}-path`)}
                      title="Copy path only"
                    >
                      {copiedStates[`${route.path}-path`] ? <FiCheck /> : <FiCopy />}
                      {copiedStates[`${route.path}-path`] ? 'Copied!' : 'Copy Path'}
                    </button>

                    <a
                      href={route.path}
                      className="action-btn visit-btn"
                      target="_blank"
                      rel="noopener noreferrer"
                      title="Open in new tab"
                    >
                      <FiExternalLink />
                      Visit
                    </a>
                  </div>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>

      <div className="url-info">
        <div className="info-card">
          <h3><FiLink /> URL Information</h3>
          <ul>
            <li><strong>Full URL:</strong> Includes domain and path (e.g., https://example.com/dashboard)</li>
            <li><strong>Path Only:</strong> Relative path for routing (e.g., /dashboard)</li>
            <li><strong>Dynamic Routes:</strong> Routes with :param are placeholders for actual values</li>
            <li><strong>Admin Routes:</strong> Require authentication and admin privileges</li>
            <li><strong>Public Routes:</strong> Accessible without authentication</li>
          </ul>
        </div>
      </div>
    </div>
  );
}

export default UrlManager;