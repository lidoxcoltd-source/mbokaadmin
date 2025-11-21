import { useState, useEffect } from 'react';
import { db } from '../firebaseConfig';
import { doc, getDoc } from 'firebase/firestore';
import { useAuthContext } from '../auth/AuthContext';

const SETTINGS_COLL = 'settings';
const PERMISSIONS_DOC = 'admin_permissions';

// Default permissions if none are set
const DEFAULT_PERMISSIONS = {
  superadmin: {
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

export function usePermissions() {
  const { user } = useAuthContext();
  const [permissions, setPermissions] = useState({});
  const [userRole, setUserRole] = useState('editor'); // Default role
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (user) {
      fetchPermissions();
    } else {
      setLoading(false);
    }
  }, [user]);

  const fetchPermissions = async () => {
    try {
      const docRef = doc(db, SETTINGS_COLL, PERMISSIONS_DOC);
      const docSnap = await getDoc(docRef);

      let permissionsData = DEFAULT_PERMISSIONS;

      if (docSnap.exists()) {
        permissionsData = { ...DEFAULT_PERMISSIONS, ...docSnap.data() };
      }

      // Get user role from user object (should be set in user document)
      let role = user.role || 'editor'; // Default to editor if no role set

      // Ensure role is one of the valid roles, default to editor if invalid
      if (!['superadmin', 'admin', 'editor'].includes(role)) {
        // Map common variations to correct role names
        if (role === 'super_admin') role = 'superadmin';
        else if (role === 'user' || role === 'viewer') role = 'editor';
        else role = 'editor'; // Default fallback
      }

      setUserRole(role);
      setPermissions(permissionsData[role] || DEFAULT_PERMISSIONS.editor);
    } catch (error) {
      console.error('Error fetching permissions:', error);
      setPermissions(DEFAULT_PERMISSIONS.editor);
    } finally {
      setLoading(false);
    }
  };

  const hasPermission = (permission) => {
    // Super admin always has all permissions
    if (userRole === 'superadmin') return true;
    
    if (!permissions) return false;
    return permissions[permission] === true;
  };

  const isSuperAdmin = () => userRole === 'superadmin';
  const isAdmin = () => userRole === 'admin' || userRole === 'superadmin';
  const isEditor = () => userRole === 'editor' || userRole === 'admin' || userRole === 'superadmin';

  return {
    permissions,
    userRole,
    loading,
    hasPermission,
    isSuperAdmin,
    isAdmin,
    isEditor
  };
}