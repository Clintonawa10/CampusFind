// CampusFind shared authentication/session helper.

const SESSION_API_BASE_URL = 'http://localhost:5000/api';

const SESSION_ACCESS_KEY = 'campusfind_access_token';
const SESSION_REFRESH_KEY = 'campusfind_refresh_token';
const SESSION_USER_KEY = 'campusfind_user';

function getCampusFindToken() {
  return localStorage.getItem(SESSION_ACCESS_KEY);
}

function clearCampusFindSession() {
  localStorage.removeItem(SESSION_ACCESS_KEY);
  localStorage.removeItem(SESSION_REFRESH_KEY);
  localStorage.removeItem(SESSION_USER_KEY);
}

let campusFindUserPromise = null;

// Cached per page load: session.js, dashboard.js, home.js etc. all ask for the
// user, and this avoids repeating the /auth/me request each time.
function getCampusFindCurrentUser() {
  if (!campusFindUserPromise) {
    campusFindUserPromise = fetchCampusFindCurrentUser();
  }
  return campusFindUserPromise;
}

async function fetchCampusFindCurrentUser() {
  const token = getCampusFindToken();

  if (!token) return null;

  try {
    const response = await fetch(`${SESSION_API_BASE_URL}/auth/me`, {
      headers: {
        Authorization: `Bearer ${token}`
      }
    });

    const result = await response.json();

    if (!response.ok || !result.success || !result.user) {
      clearCampusFindSession();
      return null;
    }

    localStorage.setItem(
      SESSION_USER_KEY,
      JSON.stringify(result.user)
    );

    return result.user;

  } catch (error) {
    console.warn(
      'Could not verify CampusFind session:',
      error.message
    );

    try {
      return JSON.parse(
        localStorage.getItem(SESSION_USER_KEY) || 'null'
      );
    } catch {
      return null;
    }
  }
}

async function campusFindLogout() {
  const token = getCampusFindToken();

  try {
    if (token) {
      await fetch(`${SESSION_API_BASE_URL}/auth/logout`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`
        }
      });
    }
  } catch (error) {
    console.warn(
      'Server logout could not be reached:',
      error.message
    );
  } finally {
    clearCampusFindSession();
    window.location.href = 'login.html';
  }
}

function isCampusFindDashboardPage() {
  return /\/dashboard(\.html)?\/?$/i.test(window.location.pathname);
}

function renderCampusFindAuthNav(user) {
  const nav = document.querySelector('.nav-links');

  if (!nav || nav.querySelector('[data-campusfind-auth-control]')) {
    return;
  }

  // Add notifications link for signed-in users.
  if (user && !nav.querySelector('[data-notifications-nav]')) {
    const notifications = document.createElement('a');

    notifications.href = 'notifications.html';
    notifications.className = 'session-notifications-link';
    notifications.textContent = 'Notifications';
    notifications.dataset.notificationsNav = 'true';

    nav.appendChild(notifications);
  }

  const wrapper = document.createElement('span');

  wrapper.className = 'session-nav-control';
  wrapper.dataset.campusfindAuthControl = 'true';

  if (user) {
    // The username/greeting is the only entry point into the dashboard -
    // there is no separate "My dashboard" nav link anywhere else.
    const greeting = document.createElement('a');

    greeting.href = 'dashboard.html';
    greeting.className = 'session-greeting';
    greeting.textContent =
      `Hi, ${user.full_name || user.email || 'there'}`;

    wrapper.append(greeting);

    // The Log out button is only shown on the dashboard.
    if (isCampusFindDashboardPage()) {
      const logout = document.createElement('button');

      logout.type = 'button';
      logout.className = 'button button-small session-logout';
      logout.textContent = 'Log out';

      logout.addEventListener('click', campusFindLogout);

      wrapper.append(logout);
    }

  } else {
    const login = document.createElement('a');

    login.href = 'login.html';
    login.textContent = 'Log in';
    login.className = 'session-login-link';

    const register = document.createElement('a');

    register.href = 'register.html';
    register.textContent = 'Get started';
    register.className = 'button button-small';

    wrapper.append(login, register);
  }

  nav.appendChild(wrapper);
}

// Update unread notification count.
async function updateCampusFindNotificationBadge() {
  const link = document.querySelector('[data-notifications-nav]');
  const token = getCampusFindToken();

  if (!link || !token) return;

  try {
    const response = await fetch(
      `${SESSION_API_BASE_URL}/notifications?limit=1`,
      {
        headers: {
          Authorization: `Bearer ${token}`
        }
      }
    );

    const result = await response.json();

    if (!response.ok || !result.success) return;

    let badge = link.querySelector('.notification-nav-badge');

    if (!badge) {
      badge = document.createElement('span');
      badge.className = 'notification-nav-badge';
      link.appendChild(badge);
    }

    badge.textContent = String(result.unread_count || 0);

    badge.hidden = !(result.unread_count > 0);

  } catch (error) {
    console.warn(
      'Could not load notification count:',
      error.message
    );
  }
}

document.addEventListener('DOMContentLoaded', async () => {
  const user = await getCampusFindCurrentUser();

  renderCampusFindAuthNav(user);

  if (user) {
    updateCampusFindNotificationBadge();
  }

  const isAuthPage =
    /\/(login|register)\.html$/i.test(window.location.pathname);

  if (user && isAuthPage) {
    const next = new URLSearchParams(window.location.search).get('next');
    window.location.replace(next || 'items.html');
  }
});
