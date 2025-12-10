import axios from 'axios';

const API_BASE_URL = import.meta.env.VITE_CLOUD_FUNCTION_URL || 
  'https://us-central1-mbokashopping.cloudfunctions.net/api';

const MAX_RETRIES = 3;
const RETRY_DELAY = 1000; // 1 second
const REQUEST_TIMEOUT = 10000; // 10 seconds

/**
 * Validation helper functions
 */
const validators = {
  userId: (id) => {
    if (!id || typeof id !== 'string' || !id.trim()) {
      throw new Error('User ID must be a non-empty string');
    }
  },
  title: (title) => {
    if (!title || typeof title !== 'string' || !title.trim()) {
      throw new Error('Title must be a non-empty string');
    }
    if (title.length > 100) {
      throw new Error('Title must not exceed 100 characters');
    }
  },
  message: (message) => {
    if (!message || typeof message !== 'string' || !message.trim()) {
      throw new Error('Message must be a non-empty string');
    }
    if (message.length > 500) {
      throw new Error('Message must not exceed 500 characters');
    }
  },
  userIds: (ids) => {
    if (!Array.isArray(ids) || ids.length === 0) {
      throw new Error('User IDs must be a non-empty array');
    }
    if (ids.some(id => typeof id !== 'string' || !id.trim())) {
      throw new Error('All user IDs must be non-empty strings');
    }
  },
  role: (role) => {
    if (!role || typeof role !== 'string' || !role.trim()) {
      throw new Error('Role must be a non-empty string');
    }
  },
};

/**
 * Exponential backoff retry mechanism
 */
const retryWithBackoff = async (fn, maxRetries = MAX_RETRIES) => {
  for (let attempt = 0; attempt < maxRetries; attempt++) {
    try {
      return await fn();
    } catch (error) {
      const isLastAttempt = attempt === maxRetries - 1;
      const isRetryableError = error.response?.status >= 500 || !error.response;

      if (isLastAttempt || !isRetryableError) {
        throw error;
      }

      const delayMs = RETRY_DELAY * Math.pow(2, attempt);
      console.warn(`Attempt ${attempt + 1} failed, retrying in ${delayMs}ms...`);
      await new Promise(resolve => setTimeout(resolve, delayMs));
    }
  }
};

/**
 * Create axios instance with configuration
 */
const axiosInstance = axios.create({
  baseURL: API_BASE_URL,
  timeout: REQUEST_TIMEOUT,
  headers: {
    'Content-Type': 'application/json',
  },
});

/**
 * Request interceptor
 */
axiosInstance.interceptors.request.use(
  config => {
    console.debug(`[Notification API] ${config.method.toUpperCase()} ${config.url}`);
    return config;
  },
  error => {
    console.error('[Notification API] Request error:', error);
    return Promise.reject(error);
  }
);

/**
 * Response interceptor
 */
axiosInstance.interceptors.response.use(
  response => {
    console.debug(`[Notification API] Success: ${response.status}`, response.data);
    return response;
  },
  error => {
    const errorInfo = {
      message: error.message,
      status: error.response?.status,
      data: error.response?.data,
      endpoint: error.config?.url,
    };
    console.error('[Notification API] Response error:', errorInfo);
    return Promise.reject(error);
  }
);

/**
 * Notification Service Class
 */
class NotificationService {
  /**
   * Send a single notification
   */
  async sendNotification(userId, title, message, options = {}) {
    try {
      validators.userId(userId);
      validators.title(title);
      validators.message(message);

      return await retryWithBackoff(() =>
        axiosInstance.post('/sendNotification', {
          userId,
          title,
          message,
          ...options,
        })
      ).then(res => res.data);
    } catch (error) {
      const errorMessage = error.response?.data?.message || error.message || 'Failed to send notification';
      console.error('sendNotification error:', { userId, title, error: errorMessage });
      throw new Error(errorMessage);
    }
  }

  /**
   * Send notifications to multiple users
   */
  async sendBatchNotifications(userIds, title, message, options = {}) {
    try {
      validators.userIds(userIds);
      validators.title(title);
      validators.message(message);

      return await retryWithBackoff(() =>
        axiosInstance.post('/sendNotificationBatch', {
          userIds,
          title,
          message,
          ...options,
        })
      ).then(res => res.data);
    } catch (error) {
      const errorMessage = error.response?.data?.message || error.message || 'Failed to send batch notifications';
      console.error('sendBatchNotifications error:', { userCount: userIds.length, title, error: errorMessage });
      throw new Error(errorMessage);
    }
  }

  /**
   * Send broadcast notification to all users
   */
  async sendBroadcast(title, message, options = {}) {
    try {
      validators.title(title);
      validators.message(message);

      return await retryWithBackoff(() =>
        axiosInstance.post('/sendNotificationBroadcast', {
          title,
          message,
          ...options,
        })
      ).then(res => res.data);
    } catch (error) {
      const errorMessage = error.response?.data?.message || error.message || 'Failed to send broadcast notification';
      console.error('sendBroadcast error:', { title, error: errorMessage });
      throw new Error(errorMessage);
    }
  }

  /**
   * Send notification to users by role
   */
  async sendByRole(role, title, message, options = {}) {
    try {
      validators.role(role);
      validators.title(title);
      validators.message(message);

      return await retryWithBackoff(() =>
        axiosInstance.post('/sendNotificationByRole', {
          role,
          title,
          message,
          ...options,
        })
      ).then(res => res.data);
    } catch (error) {
      const errorMessage = error.response?.data?.message || error.message || 'Failed to send notification by role';
      console.error('sendByRole error:', { role, title, error: errorMessage });
      throw new Error(errorMessage);
    }
  }

  /**
   * Send order status notification
   */
  async sendOrderNotification(userId, orderId, status, customMessage) {
    try {
      validators.userId(userId);
      if (!orderId || typeof orderId !== 'string' || !orderId.trim()) {
        throw new Error('Order ID must be a non-empty string');
      }
      if (!['pending', 'confirmed', 'shipped', 'delivered', 'cancelled'].includes(status)) {
        throw new Error('Invalid order status');
      }

      return await retryWithBackoff(() =>
        axiosInstance.post('/sendOrderNotification', {
          userId,
          orderId,
          status,
          message: customMessage,
        })
      ).then(res => res.data);
    } catch (error) {
      const errorMessage = error.response?.data?.message || error.message || 'Failed to send order notification';
      console.error('sendOrderNotification error:', { userId, orderId, status, error: errorMessage });
      throw new Error(errorMessage);
    }
  }

  /**
   * Send promotion notification
   */
  async sendPromotion(title, message, options = {}) {
    try {
      validators.title(title);
      validators.message(message);

      return await retryWithBackoff(() =>
        axiosInstance.post('/sendPromotionNotification', {
          title,
          message,
          ...options,
        })
      ).then(res => res.data);
    } catch (error) {
      const errorMessage = error.response?.data?.message || error.message || 'Failed to send promotion notification';
      console.error('sendPromotion error:', { title, error: errorMessage });
      throw new Error(errorMessage);
    }
  }

  /**
   * Get user notifications
   */
  async getUserNotifications(userId, unreadOnly = false) {
    try {
      validators.userId(userId);

      return await retryWithBackoff(() =>
        axiosInstance.get(`/notifications/${userId}`, {
          params: { unreadOnly },
        })
      ).then(res => res.data);
    } catch (error) {
      const errorMessage = error.response?.data?.message || error.message || 'Failed to fetch notifications';
      console.error('getUserNotifications error:', { userId, error: errorMessage });
      throw new Error(errorMessage);
    }
  }

  /**
   * Get unread count
   */
  async getUnreadCount(userId) {
    try {
      validators.userId(userId);

      return await retryWithBackoff(() =>
        axiosInstance.get(`/notifications/${userId}/unread-count`)
      ).then(res => res.data);
    } catch (error) {
      const errorMessage = error.response?.data?.message || error.message || 'Failed to fetch unread count';
      console.error('getUnreadCount error:', { userId, error: errorMessage });
      throw new Error(errorMessage);
    }
  }

  /**
   * Mark notification as read
   */
  async markAsRead(userId, notificationId) {
    try {
      validators.userId(userId);
      if (!notificationId || typeof notificationId !== 'string' || !notificationId.trim()) {
        throw new Error('Notification ID must be a non-empty string');
      }

      return await retryWithBackoff(() =>
        axiosInstance.put(`/notifications/${userId}/${notificationId}/read`)
      ).then(res => res.data);
    } catch (error) {
      const errorMessage = error.response?.data?.message || error.message || 'Failed to mark notification as read';
      console.error('markAsRead error:', { userId, notificationId, error: errorMessage });
      throw new Error(errorMessage);
    }
  }

  /**
   * Mark all notifications as read
   */
  async markAllAsRead(userId) {
    try {
      validators.userId(userId);

      return await retryWithBackoff(() =>
        axiosInstance.put(`/notifications/${userId}/mark-all-read`)
      ).then(res => res.data);
    } catch (error) {
      const errorMessage = error.response?.data?.message || error.message || 'Failed to mark all notifications as read';
      console.error('markAllAsRead error:', { userId, error: errorMessage });
      throw new Error(errorMessage);
    }
  }

  /**
   * Delete a notification
   */
  async deleteNotification(userId, notificationId) {
    try {
      validators.userId(userId);
      if (!notificationId || typeof notificationId !== 'string' || !notificationId.trim()) {
        throw new Error('Notification ID must be a non-empty string');
      }

      return await retryWithBackoff(() =>
        axiosInstance.delete(`/notifications/${userId}/${notificationId}`)
      ).then(res => res.data);
    } catch (error) {
      const errorMessage = error.response?.data?.message || error.message || 'Failed to delete notification';
      console.error('deleteNotification error:', { userId, notificationId, error: errorMessage });
      throw new Error(errorMessage);
    }
  }

  /**
   * Delete all notifications
   */
  async deleteAllNotifications(userId) {
    try {
      validators.userId(userId);

      return await retryWithBackoff(() =>
        axiosInstance.delete(`/notifications/${userId}`)
      ).then(res => res.data);
    } catch (error) {
      const errorMessage = error.response?.data?.message || error.message || 'Failed to delete all notifications';
      console.error('deleteAllNotifications error:', { userId, error: errorMessage });
      throw new Error(errorMessage);
    }
  }

  /**
   * Get notification statistics
   */
  async getNotificationStats(userId) {
    try {
      validators.userId(userId);

      return await retryWithBackoff(() =>
        axiosInstance.get(`/notifications/${userId}/stats`)
      ).then(res => res.data);
    } catch (error) {
      const errorMessage = error.response?.data?.message || error.message || 'Failed to fetch notification stats';
      console.error('getNotificationStats error:', { userId, error: errorMessage });
      throw new Error(errorMessage);
    }
  }

  /**
   * Health check for the notification service
   */
  async healthCheck() {
    try {
      return await axiosInstance.get('/health')
        .then(res => res.data);
    } catch (error) {
      console.error('Notification service health check failed:', error.message);
      throw new Error('Notification service is unavailable');
    }
  }
}

export default new NotificationService();
