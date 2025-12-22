import React, { useState, useEffect, useMemo, useRef } from 'react';
import { db } from './firebaseConfig';
import {
  collection,
  query,
  orderBy,
  where,
  onSnapshot,
  doc,
  updateDoc,
  deleteDoc,
  limit,
  serverTimestamp,
} from 'firebase/firestore';
import {
  FiUsers,
  FiSearch,
  FiFilter,
  FiChevronDown,
  FiMoreVertical,
  FiEdit,
  FiTrash2,
  FiSlash,
  FiCheckCircle,
} from 'react-icons/fi';
import './ManageUsers.css';
import { useAuthContext } from './auth/AuthContext';
import ConfirmDialog from './components/ConfirmDialog'; // Import the new component

const ROLES = ['superadmin', 'admin', 'editor', 'viewer', 'user'];
const ROLE_HIERARCHY = {
  superadmin: 4,
  admin: 3,
  editor: 2,
  viewer: 1,
  user: 0,
};

const useDebounce = (value, delay) => {
  const [debouncedValue, setDebouncedValue] = useState(value);
  useEffect(() => {
    const handler = setTimeout(() => setDebouncedValue(value), delay);
    return () => clearTimeout(handler);
  }, [value, delay]);
  return debouncedValue;
};

const UserCard = ({ user, currentUserRole, onUpdateRole, onToggleBan, onDeleteUser, onToggleDeactivate }) => {
  const [isExpanded, setIsExpanded] = useState(false);
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const { name, email, photoURL, createdAt, role = 'user', isBanned = false, isDeleted = false, deletedAt } = user;

  const canPerformAction = useMemo(() => {
    const adminLevel = ROLE_HIERARCHY[currentUserRole] || 0;
    const userLevel = ROLE_HIERARCHY[role] || 0;
    return adminLevel > userLevel;
  }, [currentUserRole, role]);
  const roleActionDisabled = !canPerformAction || isDeleted;
  const banActionDisabled = !canPerformAction || isDeleted;

  const handleMenuToggle = (e) => {
    e.stopPropagation();
    setIsMenuOpen(!isMenuOpen);
  };

  return (
    <div className={`user-card ${isBanned ? 'banned' : ''}`}>
      <div className="user-card-header" onClick={() => setIsExpanded(!isExpanded)}>
        <div className="user-avatar">
          {photoURL ? (
            <img src={photoURL} alt={name} />
          ) : (
            <span>{name ? name[0].toUpperCase() : 'U'}</span>
          )}
        </div>
        <div className="user-info">
          <div className="user-name">{name || 'No Name'}</div>
          <div className="user-email">{email || 'No Email'}</div>
        </div>
        <div className="user-role-badge">{role}</div>
        <div className="user-actions">
          <button type="button" className="action-menu-btn" onClick={handleMenuToggle}>
            <FiMoreVertical />
          </button>
          {isMenuOpen && (
            <div className="action-menu">
              <button type="button" onClick={() => onUpdateRole(user)} disabled={roleActionDisabled} title={isDeleted ? 'Disabled for deactivated users' : undefined}>
                <FiEdit /> Change Role
              </button>
              <button type="button" onClick={() => onToggleBan(user)} disabled={banActionDisabled} title={isDeleted ? 'Disabled for deactivated users' : undefined}>
                {isBanned ? <FiCheckCircle /> : <FiSlash />} {isBanned ? 'Unban' : 'Ban'}
              </button>
              <button
                type="button"
                className={isDeleted ? 'restore' : 'delete'}
                onClick={() => onToggleDeactivate(user)}
                disabled={!canPerformAction}
              >
                {isDeleted ? <FiCheckCircle /> : <FiTrash2 />} {isDeleted ? 'Restore' : 'Deactivate'}
              </button>
            </div>
          )}
        </div>
        <FiChevronDown className={`expand-icon ${isExpanded ? 'expanded' : ''}`} />
      </div>
      {isExpanded && (
        <div className="user-card-details">
          <p><strong>Joined:</strong> {createdAt ? new Intl.DateTimeFormat().format(createdAt.toDate()) : 'N/A'}</p>
          <p><strong>User ID:</strong> {user.id}</p>
          {isBanned && <p className="banned-status">This user is currently banned.</p>}
          {isDeleted && (
            <p className="deleted-status">
              Account deactivated{deletedAt ? ` at ${new Intl.DateTimeFormat().format(deletedAt.toDate())}` : ''}.
            </p>
          )}
        </div>
      )}
    </div>
  );
};

const RoleChangeDialog = ({ user, currentUserRole, onSave, onCancel }) => {
  const [newRole, setNewRole] = useState(user.role || 'user');

  const canChangeTo = (targetRole) => {
    const actorLevel = ROLE_HIERARCHY[currentUserRole] || 0;
    const targetLevel = ROLE_HIERARCHY[targetRole] || 0;
    // Admins and superadmins can edit roles. Admin cannot promote to superadmin.
    if (currentUserRole === 'admin' && targetRole === 'superadmin') return false;
    // Allow changing up to your own level (<=), disallow higher (> actorLevel)
    return targetLevel <= actorLevel;
  };

  return (
    <div className="dialog-overlay">
      <div className="dialog-box">
        <h3>Change Role for {user.name}</h3>
        <p>Current Role: <strong>{user.role}</strong></p>
        <select value={newRole} onChange={(e) => setNewRole(e.target.value)}>
          {ROLES.map(r => (
            <option key={r} value={r} disabled={!canChangeTo(r)}>
              {r}
            </option>
          ))}
        </select>
        <div className="dialog-actions">
          <button type="button" className="btn-secondary" onClick={onCancel}>Cancel</button>
          <button type="button" className="btn-primary" onClick={() => onSave(user, newRole)}>Save</button>
        </div>
      </div>
    </div>
  );
};


function ManageUsers() {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [roleFilter, setRoleFilter] = useState('All');
  const [statusFilter, setStatusFilter] = useState('All'); // All | Active | Deactivated
  const [editingUser, setEditingUser] = useState(null);
  const [dialog, setDialog] = useState({ isOpen: false, title: '', message: '', onConfirm: () => {} });
  const [toast, setToast] = useState({ visible: false, message: '', type: 'success' });
  const toastTimer = useRef(null);

  const showToast = (message, type = 'success', duration = 3000) => {
    if (toastTimer.current) clearTimeout(toastTimer.current);
    setToast({ visible: true, message, type });
    toastTimer.current = setTimeout(() => {
      setToast((t) => ({ ...t, visible: false }));
    }, duration);
  };

  const debouncedSearchTerm = useDebounce(searchTerm, 500);
  const { user: currentUser } = useAuthContext();
  const currentUserRole = currentUser?.role || 'user';

  useEffect(() => {
    setLoading(true);
    let q = collection(db, 'users');

    const constraints = [];

    if (roleFilter !== 'All') {
      constraints.push(where('role', '==', roleFilter));
    }

    // Status filter: Deactivated can be filtered server-side; Active is filtered client-side to include docs without isDeleted
    if (statusFilter === 'Deactivated') {
      constraints.push(where('isDeleted', '==', true));
    }

    constraints.push(orderBy('name'));
    constraints.push(limit(100));

    q = query(q, ...constraints);

    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        let fetchedUsers = snapshot.docs.map((d) => ({ id: d.id, ...d.data() }));

        if (debouncedSearchTerm) {
            const searchKeywords = debouncedSearchTerm.toLowerCase().split(' ').filter(kw => kw);
            fetchedUsers = fetchedUsers.filter(user => {
                const searchableString = [
                    user.name || '',
                    user.email || ''
                ].join(' ').toLowerCase();
                
                return searchKeywords.every(keyword => searchableString.includes(keyword));
            });
        }

        if (statusFilter === 'Active') {
          fetchedUsers = fetchedUsers.filter((u) => !u.isDeleted);
        }
        setUsers(fetchedUsers);
        setLoading(false);
      },
      (error) => {
        console.error('Error fetching users in real-time:', error);
        setLoading(false);
      }
    );

    return () => unsubscribe();
  }, [debouncedSearchTerm, roleFilter, statusFilter]);

  const handleUpdateRole = (user, newRole) => {
    // Guardrails: only admin/superadmin can edit; admin cannot promote to superadmin; cannot edit users with equal or higher role
    const actorRole = currentUserRole;
    const actorLevel = ROLE_HIERARCHY[actorRole] || 0;
    const targetCurrentLevel = ROLE_HIERARCHY[user.role || 'user'] || 0;
    const targetNewLevel = ROLE_HIERARCHY[newRole] || 0;

    if (!['admin', 'superadmin'].includes(actorRole)) {
      showToast('You do not have permission to change roles.', 'warn');
      return;
    }
    if (actorRole === 'admin' && newRole === 'superadmin') {
      showToast('Admins cannot promote to superadmin.', 'warn');
      return;
    }
    if (targetCurrentLevel >= actorLevel) {
      showToast('You cannot change the role of a user with an equal or higher role.', 'warn');
      return;
    }
    if (targetNewLevel > actorLevel) {
      showToast('You cannot assign a role higher than your own.', 'warn');
      return;
    }
    setDialog({
      isOpen: true,
      title: 'Change Role',
      message: `Are you sure you want to change the role for "${user.name}" to "${newRole}"?`,
      onConfirm: async () => {
        try {
          await updateDoc(doc(db, 'users', user.id), { role: newRole });
          setEditingUser(null);
          showToast('Role updated successfully.', 'success');
        } catch (error) {
          console.error("Failed to update role:", error);
          showToast('Failed to update role.', 'error');
        }
        setDialog({ isOpen: false });
      },
    });
  };

  const handleToggleBan = (user) => {
    const newBanStatus = !user.isBanned;
    setDialog({
      isOpen: true,
      title: newBanStatus ? 'Ban User' : 'Unban User',
      message: `Are you sure you want to ${newBanStatus ? 'ban' : 'unban'} "${user.name}"?`,
      onConfirm: async () => {
        try {
          await updateDoc(doc(db, 'users', user.id), { isBanned: newBanStatus });
          showToast(newBanStatus ? 'User banned.' : 'User unbanned.', 'success');
        } catch (error) {
          console.error("Failed to update ban status:", error);
          showToast('Failed to update ban status.', 'error');
        }
        setDialog({ isOpen: false });
      },
    });
  };

  const handleToggleDeactivate = (user) => {
    const willDeactivate = !user.isDeleted;
    setDialog({
      isOpen: true,
      title: willDeactivate ? 'Deactivate User' : 'Restore User',
      message: willDeactivate
        ? `Deactivate (soft delete) "${user.name}"? They will be signed out and cannot log in until restored.`
        : `Restore "${user.name}" and allow login access again?`,
      onConfirm: async () => {
        try {
          await updateDoc(doc(db, 'users', user.id), willDeactivate
            ? { isDeleted: true, deletedAt: serverTimestamp(), restoredAt: null }
            : { isDeleted: false, restoredAt: serverTimestamp() });
          showToast(willDeactivate ? 'User deactivated.' : 'User restored.', 'success');
        } catch (error) {
          console.error('Failed to toggle deactivation:', error);
          showToast('Failed to update user deletion state.', 'error');
        }
        setDialog({ isOpen: false });
      },
    });
  };

  return (
    <div className="manage-users-page">
      <header className="page-header">
        <h1><FiUsers /> User Management</h1>
      </header>

      <div className="user-controls panel">
        <div className="panel-body">
          <div className="search-bar">
            <FiSearch className="search-icon" />
            <input
              type="text"
              placeholder="Search by Name or Email..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>
          <div className="filter-control">
            <FiFilter className="filter-icon" />
            <select value={roleFilter} onChange={(e) => setRoleFilter(e.target.value)}>
              <option value="All">All Roles</option>
              {ROLES.map(r => <option key={r} value={r}>{r.charAt(0).toUpperCase() + r.slice(1)}</option>)}
            </select>
            <select style={{ marginLeft: 8 }} value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
              <option value="All">All Statuses</option>
              <option value="Active">Only Active</option>
              <option value="Deactivated">Only Deactivated</option>
            </select>
          </div>
        </div>
      </div>

      <div className="user-list-container">
        {loading ? (
          <div className="loading-state">Loading users...</div>
        ) : users.length === 0 ? (
          <div className="empty-state">
            <h3>No Users Found</h3>
            <p>No users matched your criteria.</p>
          </div>
        ) : (
          <div className="user-list">
            {users.map(user => (
              <UserCard
                key={user.id}
                user={user}
                currentUserRole={currentUserRole}
                onUpdateRole={() => setEditingUser(user)}
                onToggleBan={handleToggleBan}
                onDeleteUser={() => { /* legacy; not used */ }}
                onToggleDeactivate={handleToggleDeactivate}
              />
            ))}
          </div>
        )}
      </div>

      {editingUser && (
        <RoleChangeDialog
          user={editingUser}
          currentUserRole={currentUserRole}
          onSave={(userObj, newRole) => handleUpdateRole(userObj, newRole)}
          onCancel={() => setEditingUser(null)}
        />
      )}

      <ConfirmDialog
        isOpen={dialog.isOpen}
        title={dialog.title}
        message={dialog.message}
        onConfirm={dialog.onConfirm}
        onCancel={() => setDialog({ isOpen: false })}
      />

      {toast.visible && (
        <div
          className={`toast ${toast.type}`}
          style={{
            position: 'fixed',
            right: 16,
            bottom: 16,
            padding: '10px 14px',
            borderRadius: 8,
            color: toast.type === 'error' ? '#721c24' : toast.type === 'warn' ? '#664d03' : '#0f5132',
            backgroundColor: toast.type === 'error' ? '#f8d7da' : toast.type === 'warn' ? '#fff3cd' : '#d1e7dd',
            boxShadow: '0 2px 8px rgba(0,0,0,0.1)',
            zIndex: 1000,
          }}
        >
          {toast.message}
        </div>
      )}
    </div>
  );
}

export default ManageUsers;