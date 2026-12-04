
const {
  supabaseAuth,
  supabaseAdmin
} = require('../config/supabase');

async function authenticateUser(req, res, next) {
  try {
    const authorization = req.headers.authorization;

    if (!authorization || !authorization.startsWith('Bearer ')) {
      return res.status(401).json({
        success: false,
        message: 'Authentication required.'
      });
    }

    const token = authorization.substring(7).trim();

    if (!token) {
      return res.status(401).json({
        success: false,
        message: 'Invalid authentication token.'
      });
    }

    // Verify the access token with Supabase Auth.
    const {
      data: { user },
      error: authError
    } = await supabaseAuth.auth.getUser(token);

    if (authError || !user) {
      return res.status(401).json({
        success: false,
        message: 'Invalid or expired token.'
      });
    }

    // Retrieve the verified user's profile.
    const { data: profile, error: profileError } =
      await supabaseAdmin
        .from('profiles')
        .select('id, full_name, email, role')
        .eq('id', user.id)
        .single();

    if (profileError || !profile) {
      return res.status(403).json({
        success: false,
        message: 'User profile not found.'
      });
    }

    req.user = {
      id: user.id,
      email: user.email,
      full_name: profile.full_name,
      role: profile.role
    };

    next();
  } catch (error) {
    next(error);
  }
}

function requireAdmin(req, res, next) {
  if (!req.user || req.user.role !== 'admin') {
    return res.status(403).json({
      success: false,
      message: 'Administrator access required.'
    });
  }

  next();
}

module.exports = {
  authenticateUser,
  requireAdmin
};
