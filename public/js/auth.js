
const AUTH_API_BASE_URL = "https://campusfind-api-ten.vercel.app/api";
const ACCESS_TOKEN_KEY = "campusfind_access_token";
const REFRESH_TOKEN_KEY = "campusfind_refresh_token";

// Where to send the user after a successful login/registration.
// Pages that bounce an unauthenticated visitor to login.html can append
// ?next=<page> so they land back where they were trying to go instead of
// always being sent to items.html.
function getAuthRedirectTarget() {
  const next = new URLSearchParams(window.location.search).get("next");
  return next || "items.html";
}

function showAuthMessage(message, type = "error") {
  const box = document.getElementById("authMessage");
  if (!box) return;
  box.textContent = message;
  box.className = `auth-message show ${type}`;
}

function saveSession(session) {
  if (!session?.access_token) return;
  localStorage.setItem(ACCESS_TOKEN_KEY, session.access_token);
  if (session.refresh_token)
    localStorage.setItem(REFRESH_TOKEN_KEY, session.refresh_token);
}

async function sendAuthRequest(endpoint, payload) {
  const response = await fetch(`${AUTH_API_BASE_URL}/auth/${endpoint}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  let result;
  try {
    result = await response.json();
  } catch {
    throw new Error("The server returned an unreadable response.");
  }
  if (!response.ok || !result.success)
    throw new Error(result.message || "The request could not be completed.");
  return result;
}

const loginForm = document.getElementById("loginForm");
if (loginForm) {
  loginForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    const button = document.getElementById("authSubmit");
    button.disabled = true;
    button.textContent = "Logging in...";
    try {
      const result = await sendAuthRequest("login", {
        email: loginForm.email.value.trim(),
        password: loginForm.password.value,
      });
      saveSession(result.session);
      localStorage.setItem("campusfind_user", JSON.stringify(result.user));
      showAuthMessage("Login successful. Redirecting...", "success");
      window.location.href = getAuthRedirectTarget();
    } catch (error) {
      showAuthMessage(error.message);
    } finally {
      button.disabled = false;
      button.textContent = "Log in";
    }
  });
}

const registerForm = document.getElementById("registerForm");
if (registerForm) {
  registerForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    const button = document.getElementById("authSubmit");
    const password = registerForm.password.value;
    if (password.length < 8 || password.length > 72) {
      showAuthMessage("Password must contain between 8 and 72 characters.");
      return;
    }
    button.disabled = true;
    button.textContent = "Creating account...";
    const payload = {
      full_name: registerForm.full_name.value.trim(),
      email: registerForm.email.value.trim(),
      password,
    };
    const matric = registerForm.matric_number.value.trim();
    if (matric) payload.matric_number = matric;
    try {
      const result = await sendAuthRequest("register", payload);
      if (result.session) {
        saveSession(result.session);
        if (result.user)
          localStorage.setItem("campusfind_user", JSON.stringify(result.user));
        showAuthMessage(
          "Account created successfully. Redirecting...",
          "success",
        );
        window.location.href = getAuthRedirectTarget();
      } else {
        showAuthMessage(
          result.message ||
            "Account created. Check your email to confirm your account, then log in.",
          "success",
        );
        registerForm.reset();
      }
    } catch (error) {
      showAuthMessage(error.message);
    } finally {
      button.disabled = false;
      button.textContent = "Create account";
    }
  });
}
