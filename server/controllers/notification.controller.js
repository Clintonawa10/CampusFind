const { supabaseAdmin } = require('../config/supabase');

// GET /api/notifications
exports.getMyNotifications = async (req, res, next) => {
  try {
    const requestedLimit = Number(req.query.limit) || 50;
    const limit = Math.min(100, Math.max(1, requestedLimit));
    const { data, error, count } = await supabaseAdmin
      .from('notifications')
      .select('*', { count: 'exact' })
      .eq('user_id', req.user.id)
      .order('created_at', { ascending: false })
      .limit(limit);
    if (error) throw error;
    const { count: unreadCount, error: unreadError } = await supabaseAdmin
      .from('notifications')
      .select('id', { count: 'exact', head: true })
      .eq('user_id', req.user.id)
      .eq('is_read', false);
    if (unreadError) throw unreadError;
    return res.status(200).json({ success: true, count: count || 0, unread_count: unreadCount || 0, notifications: data || [] });
  } catch (error) { next(error); }
};

// PATCH /api/notifications/:id/read
exports.markNotificationRead = async (req, res, next) => {
  try {
    const { data, error } = await supabaseAdmin
      .from('notifications')
      .update({ is_read: true })
      .eq('id', req.params.id)
      .eq('user_id', req.user.id)
      .select()
      .maybeSingle();
    if (error) throw error;
    if (!data) return res.status(404).json({ success: false, message: 'Notification not found.' });
    return res.status(200).json({ success: true, message: 'Notification marked as read.', notification: data });
  } catch (error) { next(error); }
};

// PATCH /api/notifications/read-all
exports.markAllNotificationsRead = async (req, res, next) => {
  try {
    const { error, count } = await supabaseAdmin
      .from('notifications')
      .update({ is_read: true }, { count: 'exact' })
      .eq('user_id', req.user.id)
      .eq('is_read', false);
    if (error) throw error;
    return res.status(200).json({ success: true, message: 'All notifications marked as read.', updated_count: count || 0 });
  } catch (error) { next(error); }
};
