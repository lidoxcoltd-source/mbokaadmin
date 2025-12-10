import React, { useState, useCallback } from 'react';
import { FiBell, FiCheck, FiTrash2, FiX } from 'react-icons/fi';
import { useNotification } from './hooks/useNotification';
import './NotificationManagement.css';

const NotificationManagement = () => {
  const { sendNotification, sendBatchNotifications, sendBroadcastNotification, sendByRole, sendOrderNotification, sendPromotionNotification, healthCheck } = useNotification();
  const [activeTab, setActiveTab] = useState('send');
  const [recipientType, setRecipientType] = useState('single');
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState('');
  const [error, setError] = useState('');
  const [formData, setFormData] = useState({
    title: '',
    message: '',
    body: '',
    type: 'system',
    imageUrl: '',
    actionUrl: '',
    userId: '',
    userIds: [],
    role: '',
    orderId: '',
    orderStatus: 'pending',
    discountPercentage: '',
  });

  const handleInputChange = useCallback((e) => {
    const { name, value } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: value,
    }));
  }, []);

  const handleUserIdsChange = useCallback((e) => {
    const ids = e.target.value
      .split('\n')
      .map(id => id.trim())
      .filter(id => id);
    setFormData(prev => ({
      ...prev,
      userIds: ids,
    }));
  }, []);

  const validateForm = () => {
    if (!formData.title.trim()) {
      setError('Title is required');
      return false;
    }
    if (!formData.message.trim()) {
      setError('Message is required');
      return false;
    }

    switch (recipientType) {
      case 'single':
        if (!formData.userId.trim()) {
          setError('User ID is required for single notification');
          return false;
        }
        break;
      case 'batch':
        if (formData.userIds.length === 0) {
          setError('At least one user ID is required for batch notification');
          return false;
        }
        break;
      case 'role':
        if (!formData.role.trim()) {
          setError('Role is required for role-based notification');
          return false;
        }
        break;
      case 'order':
        if (!formData.userId.trim() || !formData.orderId.trim()) {
          setError('User ID and Order ID are required for order notification');
          return false;
        }
        break;
      default:
        break;
    }

    return true;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSuccess('');
    setError('');

    if (!validateForm()) {
      return;
    }

    setLoading(true);

    try {
      let response;
      const commonOptions = {
        body: formData.body,
        type: formData.type,
        imageUrl: formData.imageUrl,
        actionUrl: formData.actionUrl,
      };

      switch (recipientType) {
        case 'single':
          response = await sendNotification({
            userId: formData.userId,
            title: formData.title,
            message: formData.message,
            ...commonOptions,
          });
          break;

        case 'batch':
          response = await sendBatchNotifications({
            userIds: formData.userIds,
            title: formData.title,
            message: formData.message,
            ...commonOptions,
          });
          break;

        case 'broadcast':
          response = await sendBroadcastNotification({
            title: formData.title,
            message: formData.message,
            ...commonOptions,
          });
          break;

        case 'role':
          response = await sendByRole(formData.role, {
            title: formData.title,
            message: formData.message,
            ...commonOptions,
          });
          break;

        case 'order':
          response = await sendOrderNotification(
            formData.userId,
            formData.orderId,
            formData.orderStatus,
            formData.message
          );
          break;

        case 'promotion':
          response = await sendPromotionNotification({
            title: formData.title,
            message: formData.message,
            userIds: formData.userIds.length > 0 ? formData.userIds : undefined,
            imageUrl: formData.imageUrl,
            actionUrl: formData.actionUrl,
            discountPercentage: formData.discountPercentage ? parseInt(formData.discountPercentage) : undefined,
          });
          break;

        default:
          throw new Error('Invalid recipient type');
      }

      setSuccess(`✓ ${response.message || 'Notification sent successfully!'}`);
      
      // Reset form
      setFormData({
        title: '',
        message: '',
        body: '',
        type: 'system',
        imageUrl: '',
        actionUrl: '',
        userId: '',
        userIds: [],
        role: '',
        orderId: '',
        orderStatus: 'pending',
        discountPercentage: '',
      });
      setRecipientType('single');
    } catch (err) {
      setError(`✗ ${err.message || 'Failed to send notification'}`);
      console.error('Notification error:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleClearForm = () => {
    setFormData({
      title: '',
      message: '',
      body: '',
      type: 'system',
      imageUrl: '',
      actionUrl: '',
      userId: '',
      userIds: [],
      role: '',
      orderId: '',
      orderStatus: 'pending',
      discountPercentage: '',
    });
    setError('');
    setSuccess('');
  };

  return (
    <div className="notification-management">
      {/* Header */}
      <div className="notification-header">
        <div>
          <h1>
            <FiBell style={{ marginRight: '0.5rem', verticalAlign: 'middle' }} />
            Notification Management
          </h1>
        </div>
        <div className="header-actions">
          <button className="btn btn-primary" onClick={() => setActiveTab('send')}>
            Send Notification
          </button>
          <button
            className="btn"
            onClick={async () => {
              setSuccess('');
              setError('');
              setLoading(true);
              try {
                const res = await healthCheck();
                setSuccess(`Service: ${res?.status || 'ok'}${res?.message ? ` — ${res.message}` : ''}`);
              } catch (err) {
                // Provide helpful hint for network errors
                const hint = err?.message === 'Network Error' ? ' (check VITE_CLOUD_FUNCTION_URL and network/CORS)' : '';
                setError(`✗ ${err?.message || 'Health check failed'}${hint}`);
                console.error('Health check error:', err);
              } finally {
                setLoading(false);
              }
            }}
            title="Check connectivity to notification API"
            style={{ borderStyle: 'dashed' }}
          >
            Check Service
          </button>
        </div>
      </div>

      {/* Alerts */}
      {success && (
        <div className="alert alert-success">
          <span>{success}</span>
          <button className="alert-close" onClick={() => setSuccess('')}><FiX /></button>
        </div>
      )}

      {error && (
        <div className="alert alert-error">
          <span>{error}</span>
          <button className="alert-close" onClick={() => setError('')}><FiX /></button>
        </div>
      )}

      {/* Tabs */}
      <div className="tabs">
        <button
          className={`tab ${activeTab === 'send' ? 'active' : ''}`}
          onClick={() => setActiveTab('send')}
        >
          Send Notification
        </button>
      </div>

      {/* Send Notification Form */}
      {activeTab === 'send' && (
        <div className="notification-form">
          <form onSubmit={handleSubmit}>
            {/* Recipient Type Section */}
            <div className="form-section">
              <h3>Step 1: Select Recipient Type</h3>
              <div className="form-group">
                <label>How would you like to send this notification?</label>
                <div className="recipient-options">
                  {[
                    { value: 'single', label: 'Single User' },
                    { value: 'batch', label: 'Multiple Users' },
                    { value: 'broadcast', label: 'All Users' },
                    { value: 'role', label: 'By Role' },
                    { value: 'order', label: 'Order Update' },
                    { value: 'promotion', label: 'Promotion' },
                  ].map(option => (
                    <label
                      key={option.value}
                      className={`recipient-option ${recipientType === option.value ? 'active' : ''}`}
                    >
                      <input
                        type="radio"
                        name="recipientType"
                        value={option.value}
                        checked={recipientType === option.value}
                        onChange={(e) => setRecipientType(e.target.value)}
                      />
                      {option.label}
                    </label>
                  ))}
                </div>
              </div>
            </div>

            {/* Recipient Details Section */}
            <div className="form-section">
              <h3>Step 2: Recipient Details</h3>

              {recipientType === 'single' && (
                <div className="form-group">
                  <label>
                    User ID <span className="required">*</span>
                  </label>
                  <input
                    type="text"
                    name="userId"
                    value={formData.userId}
                    onChange={handleInputChange}
                    placeholder="Enter user ID"
                    className="form-control"
                  />
                  <div className="form-help-text">The unique identifier of the user</div>
                </div>
              )}

              {recipientType === 'batch' && (
                <div className="form-group">
                  <label>
                    User IDs (one per line) <span className="required">*</span>
                  </label>
                  <textarea
                    value={formData.userIds.join('\n')}
                    onChange={handleUserIdsChange}
                    placeholder="uid1&#10;uid2&#10;uid3"
                    rows={5}
                    className="form-control"
                  />
                  <div className="form-help-text">Paste user IDs, one per line</div>
                </div>
              )}

              {recipientType === 'role' && (
                <div className="form-group">
                  <label>
                    Role <span className="required">*</span>
                  </label>
                  <select
                    name="role"
                    value={formData.role}
                    onChange={handleInputChange}
                    className="form-control"
                  >
                    <option value="">Select a role</option>
                    <option value="admin">Admin</option>
                    <option value="seller">Seller</option>
                    <option value="buyer">Buyer</option>
                    <option value="moderator">Moderator</option>
                  </select>
                  <div className="form-help-text">All users with this role will receive the notification</div>
                </div>
              )}

              {recipientType === 'order' && (
                <>
                  <div className="form-row">
                    <div className="form-group">
                      <label>
                        User ID <span className="required">*</span>
                      </label>
                      <input
                        type="text"
                        name="userId"
                        value={formData.userId}
                        onChange={handleInputChange}
                        placeholder="Enter user ID"
                        className="form-control"
                      />
                    </div>
                    <div className="form-group">
                      <label>
                        Order ID <span className="required">*</span>
                      </label>
                      <input
                        type="text"
                        name="orderId"
                        value={formData.orderId}
                        onChange={handleInputChange}
                        placeholder="Enter order ID"
                        className="form-control"
                      />
                    </div>
                  </div>
                  <div className="form-group">
                    <label>
                      Order Status <span className="required">*</span>
                    </label>
                    <select
                      name="orderStatus"
                      value={formData.orderStatus}
                      onChange={handleInputChange}
                      className="form-control"
                    >
                      <option value="pending">Pending</option>
                      <option value="confirmed">Confirmed</option>
                      <option value="shipped">Shipped</option>
                      <option value="delivered">Delivered</option>
                      <option value="cancelled">Cancelled</option>
                    </select>
                  </div>
                </>
              )}

              {recipientType === 'promotion' && (
                <>
                  <div className="form-group">
                    <label>Target Users (optional)</label>
                    <textarea
                      value={formData.userIds.join('\n')}
                      onChange={handleUserIdsChange}
                      placeholder="uid1&#10;uid2&#10;uid3 (leave empty for all users)"
                      rows={3}
                      className="form-control"
                    />
                    <div className="form-help-text">Leave empty to send to all users</div>
                  </div>
                  <div className="form-group">
                    <label>Discount Percentage (optional)</label>
                    <input
                      type="number"
                      name="discountPercentage"
                      value={formData.discountPercentage}
                      onChange={handleInputChange}
                      placeholder="e.g., 50"
                      className="form-control"
                      min="0"
                      max="100"
                    />
                  </div>
                </>
              )}
            </div>

            {/* Message Content Section */}
            <div className="form-section">
              <h3>Step 3: Message Content</h3>

              <div className="form-group">
                <label>
                  Title <span className="required">*</span>
                </label>
                <input
                  type="text"
                  name="title"
                  value={formData.title}
                  onChange={handleInputChange}
                  placeholder="Notification title"
                  className="form-control"
                  maxLength="100"
                />
                <div className="form-help-text">{formData.title.length}/100</div>
              </div>

              <div className="form-group">
                <label>
                  Message <span className="required">*</span>
                </label>
                <textarea
                  name="message"
                  value={formData.message}
                  onChange={handleInputChange}
                  placeholder="Main notification message"
                  rows={3}
                  className="form-control"
                  maxLength="500"
                />
                <div className="form-help-text">{formData.message.length}/500</div>
              </div>

              <div className="form-group">
                <label>Body (optional)</label>
                <textarea
                  name="body"
                  value={formData.body}
                  onChange={handleInputChange}
                  placeholder="Additional details"
                  rows={2}
                  className="form-control"
                  maxLength="300"
                />
                <div className="form-help-text">{formData.body.length}/300</div>
              </div>
            </div>

            {/* Additional Options Section */}
            <div className="form-section">
              <h3>Step 4: Additional Options</h3>

              <div className="form-row">
                <div className="form-group">
                  <label>Type</label>
                  <select
                    name="type"
                    value={formData.type}
                    onChange={handleInputChange}
                    className="form-control"
                  >
                    <option value="system">System</option>
                    <option value="order_update">Order Update</option>
                    <option value="promotion">Promotion</option>
                  </select>
                </div>

                <div className="form-group">
                  <label>Image URL (optional)</label>
                  <input
                    type="url"
                    name="imageUrl"
                    value={formData.imageUrl}
                    onChange={handleInputChange}
                    placeholder="https://example.com/image.png"
                    className="form-control"
                  />
                </div>
              </div>

              <div className="form-group">
                <label>Action URL (optional)</label>
                <input
                  type="text"
                  name="actionUrl"
                  value={formData.actionUrl}
                  onChange={handleInputChange}
                  placeholder="/orders or /promotions"
                  className="form-control"
                />
                <div className="form-help-text">URL to navigate to when notification is clicked</div>
              </div>
            </div>

            {/* Form Actions */}
            <div className="form-section">
              <div className="form-group" style={{ display: 'flex', gap: '1rem' }}>
                <button
                  type="submit"
                  disabled={loading}
                  className="btn btn-primary"
                  style={{ flex: 1 }}
                >
                  {loading ? 'Sending...' : 'Send Notification'}
                </button>
                <button
                  type="button"
                  onClick={handleClearForm}
                  disabled={loading}
                  className="btn btn-secondary"
                  style={{ flex: 1 }}
                >
                  Clear Form
                </button>
              </div>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};

export default NotificationManagement;
