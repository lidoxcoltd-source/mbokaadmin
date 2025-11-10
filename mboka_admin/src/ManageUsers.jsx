import React, { useState, useEffect, useCallback, useMemo } from 'react';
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
  startAfter,
  getDocs,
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

const ROLES = ['admin', 'editor', 'viewer', 'user'];
const ROLE_HIERARCHY = {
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
    const adminLevel = ROLE_HIERARCHY[currentUserRole] || 0;
    const targetLevel = ROLE_HIERARCHY[targetRole] || 0;
    return adminLevel > targetLevel;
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
          <button type="button" className="btn-primary" onClick={() => onSave(user.id, newRole)}>Save</button>
        </div>
      </div>
    </div>
  );
};


function ManageUsers() {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [lastDoc, setLastDoc] = useState(null);
  const [hasMore, setHasMore] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [roleFilter, setRoleFilter] = useState('All');
  const [isFetchingMore, setIsFetchingMore] = useState(false);
  const [editingUser, setEditingUser] = useState(null);

  const debouncedSearchTerm = useDebounce(searchTerm, 500);
  const currentUserRole = 'admin'; // This should come from an auth context

  const fetchUsers = useCallback(async (loadMore = false) => {
    if (loadMore) {
      setIsFetchingMore(true);
    } else {
      setLoading(true);
    }

    let qRef = collection(db, 'users');

    // NOTE: Do NOT filter by role on the server to avoid composite index requirement.
    // Apply search server-side, role filter client-side.
    if (debouncedSearchTerm) {
      qRef = query(
        qRef,
        where('name', '>=', debouncedSearchTerm),
        where('name', '<=', debouncedSearchTerm + '\uf8ff')
      );
    }

    qRef = query(qRef, orderBy('name'), limit(15));

    if (loadMore && lastDoc) {
      qRef = query(qRef, startAfter(lastDoc));
    }

    try {
      const snapshot = await getDocs(qRef);
      const fetchedUsers = snapshot.docs.map(d => ({ id: d.id, ...d.data() }));

      // Client-side role filter
      const finalUsers =
        roleFilter === 'All'
          ? fetchedUsers
          : fetchedUsers.filter(u => (u.role || 'user') === roleFilter);

      // Update paging markers safely
      const nextLast = snapshot.docs.length ? snapshot.docs[snapshot.docs.length - 1] : null;
      setLastDoc(nextLast);
      setHasMore(snapshot.docs.length === 15);

      if (loadMore) {
        setUsers(prev => [...prev, ...finalUsers]);
      } else {
        setUsers(finalUsers);
      }
    } catch (error) {
      console.error('Error fetching users:', error);
    } finally {
      setLoading(false);
      setIsFetchingMore(false);
    }
  }, [roleFilter, debouncedSearchTerm, lastDoc]);

  useEffect(() => {
    setUsers([]);
    setLastDoc(null);
    setHasMore(true);
    fetchUsers(false);
  }, [debouncedSearchTerm, roleFilter]);

  const handleUpdateRole = async (user, newRole) => {
    if (!window.confirm(`Change role for "${user.name}" to "${newRole}"?`)) return;
    try {
      await updateDoc(doc(db, 'users', user.id), { role: newRole });
      setEditingUser(null);
      // Refetch or update local state
      fetchUsers(false);
    } catch (error) {
      console.error("Failed to update role:", error);
      alert('Failed to update role.');
    }
  };

  const handleToggleBan = async (user) => {
    const newBanStatus = !user.isBanned;
    if (!window.confirm(`${newBanStatus ? 'Ban' : 'Unban'} "${user.name}"?`)) return;
    try {
      await updateDoc(doc(db, 'users', user.id), { isBanned: newBanStatus });
      // Refetch or update local state
      fetchUsers(false);
    } catch (error) {
      console.error("Failed to update ban status:", error);
      alert('Failed to update ban status.');
    }
  };

  const handleDeleteUser = async (user) => {
    if (!window.confirm(`Are you sure you want to delete "${user.name}"? This cannot be undone.`)) return;
    try {
      await deleteDoc(doc(db, 'users', user.id));
      // Note: Deleting from Firestore doesn't delete from Firebase Auth.
      // A Cloud Function is needed for that.
      alert('User document deleted. Auth user must be deleted separately.');
      fetchUsers(false);
    } catch (error) {
      console.error("Failed to delete user:", error);
      alert('Failed to delete user.');
    }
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
            {isFetchingMore && <div className="loading-state">Loading more...</div>}
            {hasMore && !isFetchingMore && (
              <button type="button" className="btn-load-more" onClick={() => fetchUsers(true)}>
                Load More
              </button>
            )}
          </div>
        )}
      </div>

      {editingUser && (
        <RoleChangeDialog
          user={editingUser}
          currentUserRole={currentUserRole}
          onSave={(userId, newRole) => handleUpdateRole({ id: userId, name: editingUser.name }, newRole)}
          onCancel={() => setEditingUser(null)}
        />
      )}
    </div>
  );
}

export default ManageUsers;