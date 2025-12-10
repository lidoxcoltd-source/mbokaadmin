import notificationService from '../services/notificationService';

export const useNotification = () => {
  const sendNotification = async (payload) => {
    try {
      return await notificationService.sendNotification(
        payload.userId,
        payload.title,
        payload.message,
        {
          body: payload.body,
          type: payload.type,
          imageUrl: payload.imageUrl,
          actionUrl: payload.actionUrl,
          data: payload.data,
        }
      );
    } catch (error) {
      console.error('Error sending notification:', error);
      throw error;
    }
  };

  const sendBatchNotifications = async (payload) => {
    try {
      return await notificationService.sendBatchNotifications(
        payload.userIds,
        payload.title,
        payload.message,
        {
          body: payload.body,
          type: payload.type,
          imageUrl: payload.imageUrl,
          actionUrl: payload.actionUrl,
          data: payload.data,
        }
      );
    } catch (error) {
      console.error('Error sending batch notifications:', error);
      throw error;
    }
  };

  const sendBroadcastNotification = async (payload) => {
    try {
      return await notificationService.sendBroadcast(
        payload.title,
        payload.message,
        {
          body: payload.body,
          type: payload.type,
          imageUrl: payload.imageUrl,
          actionUrl: payload.actionUrl,
          data: payload.data,
        }
      );
    } catch (error) {
      console.error('Error sending broadcast notification:', error);
      throw error;
    }
  };

  const sendNotificationByRole = async (role, payload) => {
    try {
      return await notificationService.sendByRole(
        role,
        payload.title,
        payload.message,
        {
          body: payload.body,
          type: payload.type,
          imageUrl: payload.imageUrl,
          actionUrl: payload.actionUrl,
          data: payload.data,
        }
      );
    } catch (error) {
      console.error('Error sending notification by role:', error);
      throw error;
    }
  };

  const sendOrderNotification = async (userId, orderId, status, message) => {
    try {
      return await notificationService.sendOrderNotification(
        userId,
        orderId,
        status,
        message
      );
    } catch (error) {
      console.error('Error sending order notification:', error);
      throw error;
    }
  };

  const sendPromotionNotification = async (payload) => {
    try {
      return await notificationService.sendPromotion(
        payload.title,
        payload.message,
        {
          userIds: payload.userIds,
          imageUrl: payload.imageUrl,
          actionUrl: payload.actionUrl,
          discountPercentage: payload.discountPercentage,
        }
      );
    } catch (error) {
      console.error('Error sending promotion notification:', error);
      throw error;
    }
  };

  const getNotifications = async (userId, unreadOnly = false) => {
    try {
      return await notificationService.getUserNotifications(userId, unreadOnly);
    } catch (error) {
      console.error('Error fetching notifications:', error);
      throw error;
    }
  };

  const getUnreadCount = async (userId) => {
    try {
      return await notificationService.getUnreadCount(userId);
    } catch (error) {
      console.error('Error fetching unread count:', error);
      throw error;
    }
  };

  const markAsRead = async (userId, notificationId) => {
    try {
      return await notificationService.markAsRead(userId, notificationId);
    } catch (error) {
      console.error('Error marking notification as read:', error);
      throw error;
    }
  };

  const markAllAsRead = async (userId) => {
    try {
      return await notificationService.markAllAsRead(userId);
    } catch (error) {
      console.error('Error marking all notifications as read:', error);
      throw error;
    }
  };

  const deleteNotification = async (userId, notificationId) => {
    try {
      return await notificationService.deleteNotification(userId, notificationId);
    } catch (error) {
      console.error('Error deleting notification:', error);
      throw error;
    }
  };

  const deleteAllNotifications = async (userId) => {
    try {
      return await notificationService.deleteAllNotifications(userId);
    } catch (error) {
      console.error('Error deleting all notifications:', error);
      throw error;
    }
  };

  const healthCheck = async () => {
    try {
      return await notificationService.healthCheck();
    } catch (error) {
      console.error('Notification service health check failed:', error);
      throw error;
    }
  };

  return {
    sendNotification,
    sendBatchNotifications,
    sendBroadcastNotification,
    sendNotificationByRole,
    sendOrderNotification,
    sendPromotionNotification,
    getNotifications,
    getUnreadCount,
    markAsRead,
    markAllAsRead,
    deleteNotification,
    deleteAllNotifications,
    healthCheck,
  };
};
