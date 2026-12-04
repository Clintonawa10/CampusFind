const router = require('express').Router();
const { authenticateUser } = require('../middleware/auth.middleware');
const { getMyNotifications, markNotificationRead, markAllNotificationsRead } = require('../controllers/notification.controller');

router.use(authenticateUser);
router.get('/', getMyNotifications);
router.patch('/read-all', markAllNotificationsRead);
router.patch('/:id/read', markNotificationRead);

module.exports = router;
