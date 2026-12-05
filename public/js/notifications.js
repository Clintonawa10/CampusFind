const NOTIFICATIONS_API = "https://campusfind-api-ten.vercel.app/api";
const notificationList = document.getElementById("notificationsList");
const notificationSummary = document.getElementById("notificationSummary");
const markAllReadButton = document.getElementById("markAllReadButton");
const notificationsNotice = document.getElementById("notificationsNotice");

function notificationEscape(value = "") {
  return String(value).replace(
    /[&<>"']/g,
    (char) =>
      ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#039;",
      })[char],
  );
}
function notificationDate(value) {
  if (!value) return "";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "" : date.toLocaleString();
}
function notificationIcon(type) {
  const icons = {
    claim_submitted: "📩",
    claim_approved: "✅",
    claim_rejected: "⚠️",
    item_recovered: "🎉",
  };
  return icons[type] || "🔔";
}
function renderNotifications(notifications, unreadCount) {
  notificationSummary.textContent = `${unreadCount} unread · ${notifications.length} shown`;
  markAllReadButton.disabled = unreadCount === 0;
  if (!notifications.length) {
    notificationList.innerHTML =
      '<div class="items-message"><h3>You are all caught up</h3><p>When there are updates about your claims or items, they will appear here.</p></div>';
    return;
  }
  notificationList.innerHTML = notifications
    .map(
      (item) => `
    <article class="notification-card ${item.is_read ? "is-read" : "is-unread"}">
      <div class="notification-icon" aria-hidden="true">${notificationIcon(item.notification_type)}</div>
      <div class="notification-content">
        <div class="notification-heading"><h3>${notificationEscape(item.title || "CampusFind update")}</h3>${item.is_read ? '<span class="notification-read-label">Read</span>' : '<span class="notification-unread-label">New</span>'}</div>
        <p>${notificationEscape(item.body || "")}</p>
        <small>${notificationEscape(notificationDate(item.created_at))}</small>
      </div>
      ${item.is_read ? "" : `<button class="notification-read-button" type="button" data-notification-read="${notificationEscape(item.id)}">Mark as read</button>`}
    </article>`,
    )
    .join("");
}
async function loadNotifications() {
  const user = await getCampusFindCurrentUser();
  if (!user) {
    location.replace("login.html");
    return;
  }
  try {
    const response = await fetch(`${NOTIFICATIONS_API}/notifications`, {
      headers: { Authorization: `Bearer ${getCampusFindToken()}` },
    });
    const result = await response.json();
    if (!response.ok || !result.success)
      throw new Error(result.message || "Could not load notifications.");
    renderNotifications(
      result.notifications || [],
      Number(result.unread_count || 0),
    );
    const badge = document.querySelector(".notification-nav-badge");
    if (badge) {
      badge.textContent = String(result.unread_count || 0);
      badge.hidden = !(result.unread_count > 0);
    }
  } catch (error) {
    notificationList.innerHTML = `<div class="items-message"><h3>Unable to load notifications</h3><p>${notificationEscape(error.message)}</p></div>`;
  }
}
async function markNotificationRead(id, button) {
  button.disabled = true;
  try {
    const response = await fetch(
      `${NOTIFICATIONS_API}/notifications/${encodeURIComponent(id)}/read`,
      {
        method: "PATCH",
        headers: { Authorization: `Bearer ${getCampusFindToken()}` },
      },
    );
    const result = await response.json();
    if (!response.ok || !result.success)
      throw new Error(result.message || "Could not update notification.");
    notificationsNotice.textContent = "Notification marked as read.";
    await loadNotifications();
  } catch (error) {
    notificationsNotice.textContent = error.message;
    button.disabled = false;
  }
}
async function markAllNotificationsRead() {
  markAllReadButton.disabled = true;
  try {
    const response = await fetch(`${NOTIFICATIONS_API}/read-all`, {
      method: "PATCH",
      headers: { Authorization: `Bearer ${getCampusFindToken()}` },
    });
    const result = await response.json();
    if (!response.ok || !result.success)
      throw new Error(result.message || "Could not update notifications.");
    notificationsNotice.textContent =
      result.message || "All notifications marked as read.";
    await loadNotifications();
  } catch (error) {
    notificationsNotice.textContent = error.message;
    markAllReadButton.disabled = false;
  }
}
document.addEventListener("click", (event) => {
  const button = event.target.closest("[data-notification-read]");
  if (button) markNotificationRead(button.dataset.notificationRead, button);
});
markAllReadButton.addEventListener("click", markAllNotificationsRead);
document.addEventListener("DOMContentLoaded", loadNotifications);
