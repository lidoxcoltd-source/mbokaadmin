import React, { useState, useEffect } from 'react';
import { db } from './firebaseConfig';
import { doc, getDoc, setDoc, serverTimestamp } from 'firebase/firestore';
import { toast, ToastContainer } from 'react-toastify';
import 'react-toastify/dist/ReactToastify.css';
import { FiSave, FiLoader, FiShield, FiUsers, FiSettings, FiPackage, FiShoppingCart, FiBarChart2, FiSpeaker, FiLock } from 'react-icons/fi';
import { useAuthContext } from './auth/AuthContext';
import './AdminPermissions.css';

const SETTINGS_COLL = 'settings';
const PERMISSIONS_DOC = 'admin_permissions';

// Default permissions structure
const DEFAULT_PERMISSIONS = {
  superadmin: {
    // All permissions enabled
    canManageUsers: true,
    canManageProducts: true,
    canManageOrders: true,
    canManageCategories: true,
    canManageSections: true,
    canManageCoupons: true,
    canManageAuctions: true,
    canManageMedia: true,
    canManageRewards: true,
    canViewReports: true,
    canManageAnnouncements: true,
    canBlockApp: true,
    canManagePermissions: true,
    canManageDropdownTitles: true,
    manage_sellers: true,
    manage_seller_accounts: true
  },
  admin: {
    canManageUsers: false,
    canManageProducts: true,
    canManageOrders: true,
    canManageCategories: true,
    canManageSections: true,
    canManageCoupons: true,
    canManageAuctions: true,
    canManageMedia: true,
    canManageRewards: true,
    canViewReports: true,
    canManageAnnouncements: true,
    canBlockApp: false,
    canManagePermissions: false,
    canManageDropdownTitles: true,
    manage_sellers: true,
    manage_seller_accounts: true
  },
  editor: {
    canManageUsers: false,
    canManageProducts: true,
    canManageOrders: false,
    canManageCategories: false,
    canManageSections: true,
    canManageCoupons: false,
    canManageAuctions: false,
    canManageMedia: true,
    canManageRewards: false,
    canViewReports: false,
    canManageAnnouncements: false,
    canBlockApp: false,
    canManagePermissions: false,
    canManageDropdownTitles: false,
    manage_sellers: false,
    manage_seller_accounts: false
  }
};

const PERMISSION_LABELS = {
  canManageUsers: 'Manage Users',
  canManageProducts: 'Manage Products',
  canManageOrders: 'Manage Orders',
  canManageCategories: 'Manage Categories',
  canManageSections: 'Manage Homepage Sections',
  canManageCoupons: 'Manage Coupons',
  canManageAuctions: 'Manage Auctions',
  canManageMedia: 'Manage Media',
  canManageRewards: 'Manage Rewards',
  canViewReports: 'View Reports',
  canManageAnnouncements: 'Manage Announcements',
  canBlockApp: 'Block App Access',
  canManagePermissions: 'Manage Admin Permissions',
  canManageDropdownTitles: 'Manage Dropdown Titles',
  manage_sellers: 'Manage Sellers',
  manage_seller_accounts: 'Manage Seller Accounts'
};

const PERMISSION_ICONS = {
  canManageUsers: <FiUsers />,
  canManageProducts: <FiPackage />,
  canManageOrders: <FiShoppingCart />,
  canManageCategories: <FiPackage />,
  canManageSections: <FiSettings />,
  canManageCoupons: <FiPackage />,
  canManageAuctions: <FiPackage />,
  canManageMedia: <FiSettings />,
  canManageRewards: <FiShield />,
  canViewReports: <FiBarChart2 />,
  canManageAnnouncements: <FiSpeaker />,
  canBlockApp: <FiLock />,
  canManagePermissions: <FiShield />,
  canManageDropdownTitles: <FiSettings />,
  manage_sellers: <FiUsers />,
  manage_seller_accounts: <FiUsers />
};

function AdminPermissions() {
  const { user } = useAuthContext();
  const [permissions, setPermissions] = useState(DEFAULT_PERMISSIONS);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    fetchPermissions();
  }, []);

  const fetchPermissions = async () => {
    try {
      const docRef = doc(db, SETTINGS_COLL, PERMISSIONS_DOC);
      const docSnap = await getDoc(docRef);

      if (docSnap.exists()) {
        const data = docSnap.data();
        setPermissions({ ...DEFAULT_PERMISSIONS, ...data });
      } else {
        setPermissions(DEFAULT_PERMISSIONS);
      }
    } catch (error) {
      console.error('Error fetching permissions:', error);
      toast.error('Failed to load permissions. Please refresh the page.');
    } finally {
      setLoading(false);
    }
  };

  const handlePermissionChange = (role, permission, value) => {
    setPermissions(prev => ({
      ...prev,
      [role]: {
        ...prev[role],
        [permission]: value
      }
    }));
  };

  const handleSave = async () => {
    if (!user) {
      toast.error('You must be logged in to save permissions.');
      return;
    }

    setSaving(true);

    try {
      const docRef = doc(db, SETTINGS_COLL, PERMISSIONS_DOC);
      await setDoc(docRef, {
        ...permissions,
        updatedAt: serverTimestamp(),
        updatedBy: user.uid
      });

      toast.success('Admin permissions saved successfully!');
    } catch (error) {
      console.error('Error saving permissions:', error);
      toast.error('Failed to save permissions. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  const resetToDefaults = () => {
    setPermissions(DEFAULT_PERMISSIONS);
    toast.info('Permissions reset to defaults. Click Save to apply.');
  };

  if (loading) {
    return (
      <div className="admin-permissions">
        <div className="loading-state">
          <FiLoader className="loading-spinner" />
          <p>Loading permissions...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="admin-permissions">
      <header className="page-header">
        <div className="header-content">
          <h1>Admin Permissions</h1>
          <p>Control feature access for different admin roles</p>
        </div>
      </header>

      <div className="permissions-content">
        <div className="permissions-card">
          <div className="permissions-header">
            <h2>Role-Based Access Control</h2>
            <p>Configure which features each role can access</p>
          </div>

          <div className="permissions-grid">
            {/* Header Row */}
            <div className="permissions-row header-row">
              <div className="permission-name">Feature</div>
              <div className="role-column">
                <FiShield />
                <span>Super Admin</span>
              </div>
              <div className="role-column">
                <FiUsers />
                <span>Admin</span>
              </div>
              <div className="role-column">
                <FiSettings />
                <span>Editor</span>
              </div>
            </div>

            {/* Permission Rows */}
            {Object.entries(PERMISSION_LABELS).map(([key, label]) => (
              <div key={key} className="permissions-row">
                <div className="permission-name">
                  <span className="permission-icon">{PERMISSION_ICONS[key]}</span>
                  <span className="permission-label">{label}</span>
                </div>
                <div className="role-column">
                  <label className="permission-toggle">
                    <input
                      type="checkbox"
                      checked={permissions.superadmin[key]}
                      onChange={(e) => handlePermissionChange('superadmin', key, e.target.checked)}
                      disabled={key === 'canManagePermissions'} // Super admin always has this
                    />
                    <span className="toggle-slider"></span>
                  </label>
                </div>
                <div className="role-column">
                  <label className="permission-toggle">
                    <input
                      type="checkbox"
                      checked={permissions.admin[key]}
                      onChange={(e) => handlePermissionChange('admin', key, e.target.checked)}
                    />
                    <span className="toggle-slider"></span>
                  </label>
                </div>
                <div className="role-column">
                  <label className="permission-toggle">
                    <input
                      type="checkbox"
                      checked={permissions.editor[key]}
                      onChange={(e) => handlePermissionChange('editor', key, e.target.checked)}
                    />
                    <span className="toggle-slider"></span>
                  </label>
                </div>
              </div>
            ))}
          </div>

          <div className="permissions-actions">
            <button
              onClick={resetToDefaults}
              className="reset-btn"
              disabled={saving}
            >
              Reset to Defaults
            </button>
            <button
              onClick={handleSave}
              disabled={saving}
              className="save-btn"
            >
              {saving ? (
                <>
                  <FiLoader className="loading-spinner" />
                  Saving...
                </>
              ) : (
                <>
                  <FiSave />
                  Save Permissions
                </>
              )}
            </button>
          </div>
        </div>

        <div className="permissions-info">
          <div className="info-card">
            <h3>Role Descriptions</h3>
            <div className="role-info">
              <div className="role-item">
                <div className="role-header">
                  <FiShield />
                  <strong>Super Admin</strong>
                </div>
                <p>Full access to all features and settings. Can manage other admins and permissions.</p>
              </div>
              <div className="role-item">
                <div className="role-header">
                  <FiUsers />
                  <strong>Admin</strong>
                </div>
                <p>Can manage most content and operations but cannot block the app or manage permissions.</p>
              </div>
              <div className="role-item">
                <div className="role-header">
                  <FiSettings />
                  <strong>Editor</strong>
                </div>
                <p>Limited access focused on content creation and basic management tasks.</p>
              </div>
            </div>
          </div>
        </div>
      </div>

      <ToastContainer
        position="top-right"
        autoClose={5000}
        hideProgressBar={false}
        newestOnTop
        closeOnClick
        rtl={false}
        pauseOnFocusLoss
        draggable
        pauseOnHover
      />
    </div>
  );
}

export default AdminPermissions;