import React, { useState, useEffect, useMemo } from 'react';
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

const UserCard = ({ user, currentUserRole, onUpdateRole, onToggleBan, onDeleteUser }) => {
  const [isExpanded, setIsExpanded] = useState(false);
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const { name, email, photoURL, createdAt, role = 'user', isBanned = false } = user;

  const canPerformAction = useMemo(() => {
    const adminLevel = ROLE_HIERARCHY[currentUserRole] || 0;
    const userLevel = ROLE_HIERARCHY[role] || 0;
    return adminLevel > userLevel;
  }, [currentUserRole, role]);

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
              <button type="button" onClick={() => onUpdateRole(user)} disabled={!canPerformAction}>
                <FiEdit /> Change Role
              </button>
              <button type="button" onClick={() => onToggleBan(user)} disabled={!canPerformAction}>
                {isBanned ? <FiCheckCircle /> : <FiSlash />} {isBanned ? 'Unban' : 'Ban'}
              </button>
              <button type="button" className="delete" onClick={() => onDeleteUser(user)} disabled={!canPerformAction}>
                <FiTrash2 /> Delete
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
  const [editingUser, setEditingUser] = useState(null);
  const [dialog, setDialog] = useState({ isOpen: false, title: '', message: '', onConfirm: () => {} });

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

    if (debouncedSearchTerm) {
      constraints.push(where('name', '>=', debouncedSearchTerm));
      constraints.push(where('name', '<=', debouncedSearchTerm + '\uf8ff'));
    }

    constraints.push(orderBy('name'));
    constraints.push(limit(100));

    q = query(q, ...constraints);

    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const fetchedUsers = snapshot.docs.map((d) => ({ id: d.id, ...d.data() }));
        setUsers(fetchedUsers);
        setLoading(false);
      },
      (error) => {
        console.error('Error fetching users in real-time:', error);
        setLoading(false);
      }
    );

    return () => unsubscribe();
  }, [debouncedSearchTerm, roleFilter]);

  const handleUpdateRole = (user, newRole) => {
    // Guardrails: only admin/superadmin can edit; admin cannot promote to superadmin; cannot edit users with equal or higher role
    const actorRole = currentUserRole;
    const actorLevel = ROLE_HIERARCHY[actorRole] || 0;
    const targetCurrentLevel = ROLE_HIERARCHY[user.role || 'user'] || 0;
    const targetNewLevel = ROLE_HIERARCHY[newRole] || 0;

    if (!['admin', 'superadmin'].includes(actorRole)) {
      alert('You do not have permission to change roles.');
      return;
    }
    if (actorRole === 'admin' && newRole === 'superadmin') {
      alert('Admins cannot promote to superadmin.');
      return;
    }
    if (targetCurrentLevel >= actorLevel) {
      alert('You cannot change the role of a user with an equal or higher role.');
      return;
    }
    if (targetNewLevel > actorLevel) {
      alert('You cannot assign a role higher than your own.');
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
        } catch (error) {
          console.error("Failed to update role:", error);
          // Replace alert with a toast notification in a real app
          alert('Failed to update role.');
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
        } catch (error) {
          console.error("Failed to update ban status:", error);
          alert('Failed to update ban status.');
        }
        setDialog({ isOpen: false });
      },
    });
  };

  const handleDeleteUser = (user) => {
    setDialog({
      isOpen: true,
      title: 'Delete User',
      message: `Are you sure you want to delete "${user.name}"? This cannot be undone.`,
      onConfirm: async () => {
        try {
          await deleteDoc(doc(db, 'users', user.id));
          alert('User document deleted. Auth user must be deleted separately.');
        } catch (error) {
          console.error("Failed to delete user:", error);
          alert('Failed to delete user.');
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
                onDeleteUser={handleDeleteUser}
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
    </div>
  );
}

export default ManageUsers;