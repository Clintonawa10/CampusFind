
const {
  supabaseAuth,
  supabaseAdmin
} = require('../config/supabase');

const { z } = require('zod');

const registerSchema = z.object({
  full_name: z.string().trim().min(2).max(100),
  email: z.string().trim().email().max(254),
  password: z.string().min(8).max(72),
  matric_number: z.string().trim().min(3).max(30).optional()
});

const loginSchema = z.object({
  email: z.string().trim().email(),
  password: z.string().min(1)
});

function sendError(res, message, status = 400) {
  return res.status(status).json({
    success: false,
    message
  });
}

// REGISTER
async function register(req, res, next) {
  try {
    const validation = registerSchema.safeParse(req.body);

    if (!validation.success) {
      return res.status(400).json({
        success: false,
        message: 'Please check your registration details.',
        errors: validation.error.flatten().fieldErrors
      });
    }

    const {
      full_name,
      email,
      password,
      matric_number
    } = validation.data;

    // Supabase Auth creates the account.
    // The database trigger creates the profile.
    const { data, error } = await supabaseAuth.auth.signUp({
      email,
      password,
      options: {
        data: {
          full_name,
          matric_number: matric_number || null
        }
      }
    });

    if (error) {
      return sendError(res, error.message, 400);
    }

    if (!data.user) {
      return sendError(res, 'Registration could not be completed.');
    }

    // If email confirmation is enabled, the session may be null.
    return res.status(201).json({
      success: true,
      message: data.session
        ? 'Registration successful.'
        : 'Account created. Check your email to confirm your account.',
      user: {
        id: data.user.id,
        email: data.user.email,
        full_name
      },
      session: data.session
        ? {
            access_token: data.session.access_token,
            refresh_token: data.session.refresh_token,
            expires_at: data.session.expires_at
          }
        : null
    });
  } catch (error) {
    next(error);
  }
}


// LOGIN
async function login(req, res, next) {
  try {
    const validation = loginSchema.safeParse(req.body);

    if (!validation.success) {
      return res.status(400).json({
        success: false,
        message: 'A valid email and password are required.',
        errors: validation.error.flatten().fieldErrors
      });
    }

    const { email, password } = validation.data;

    const { data, error } =
      await supabaseAuth.auth.signInWithPassword({
        email,
        password
      });

    if (error) {
      return sendError(
        res,
        'Invalid email or password.',
        401
      );
    }

    const { data: profile, error: profileError } =
      await supabaseAdmin
        .from('profiles')
        .select('id, full_name, email, role')
        .eq('id', data.user.id)
        .single();

    if (profileError || !profile) {
      return sendError(
        res,
        'Your user profile could not be loaded.',
        403
      );
    }

    return res.status(200).json({
      success: true,
      message: 'Login successful.',
      user: profile,
      session: {
        access_token: data.session.access_token,
        refresh_token: data.session.refresh_token,
        expires_at: data.session.expires_at
      }
    });
  } catch (error) {
    next(error);
  }
}


// CURRENT USER
async function getCurrentUser(req, res) {
  return res.status(200).json({
    success: true,
    user: req.user
  });
}


// LOGOUT
// The application uses bearer tokens, not server-side sessions.
// The frontend must discard both tokens when logging out.

async function logout(req, res, next) {
  try {
    const { error } = await supabaseAdmin.auth.admin.signOut(
      req.authToken,
      'local'
    );

    if (error) {
      return res.status(400).json({
        success: false,
        message: 'Could not revoke the current session.'
      });
    }

    return res.status(200).json({
      success: true,
      message: 'Logout successful.'
    });
  } catch (error) {
    next(error);
  }
}


// ADMIN-ONLY TEST
async function adminDashboard(req, res) {
  return res.status(200).json({
    success: true,
    message: 'Administrator access verified.',
    admin: req.user
  });
}

module.exports = {
  register,
  login,
  getCurrentUser,
  logout,
  adminDashboard
};
