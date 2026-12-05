const DASHBOARD_API = "https://campusfind-api-ten.vercel.app/api";
const DASHBOARD_BUCKET = "campusfind-items";
const DASHBOARD_SUPABASE_URL = "https://czrkxwhjjmnqntuntbmt.supabase.co";

function dashboardMessage(message) {
  const el = document.getElementById("dashboardNotice");
  if (el) el.textContent = message;
}

function dashboardDate(value) {
  if (!value) return "Date not provided";

  const d = new Date(`${value}T00:00:00`);

  return Number.isNaN(d.getTime()) ? value : d.toLocaleDateString();
}

function dashboardImage(path) {
  if (!path) return "";

  return `${DASHBOARD_SUPABASE_URL}/storage/v1/object/public/${DASHBOARD_BUCKET}/${path
    .split("/")
    .map(encodeURIComponent)
    .join("/")}`;
}

function escapeDashboardText(value) {
  return String(value).replace(
    /[&<>"']/g,
    (ch) =>
      ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;",
      })[ch],
  );
}

// Render the user's submitted reports
function renderMyReports(items) {
  const list = document.getElementById("myItemsList");

  if (!Array.isArray(items) || !items.length) {
    list.innerHTML = `
      <div class="items-message">
        <h3>You have not submitted any reports yet</h3>
        <p>When you report a lost or found item, it will appear here.</p>
        <a class="button" href="report-item.html">
          Report your first item
        </a>
      </div>
    `;
    return;
  }

  list.innerHTML = items
    .map((item) => {
      const image = item.item_images?.[0]?.storage_path;
      const status = (item.status || "pending").toLowerCase();

      const canRecover =
        item.item_type === "found" && ["approved", "claimed"].includes(status);

      return `
      <article class="my-item-row">

        <div class="my-item-thumb">
          ${
            image
              ? `<img src="${dashboardImage(image)}" alt="">`
              : "<span>📦</span>"
          }
        </div>

        <div class="my-item-info">

          <div class="my-item-top">
            <span class="item-type ${item.item_type === "found" ? "found" : ""}">
              ${item.item_type === "found" ? "Found" : "Lost"}
            </span>

            <span class="report-status status-${escapeDashboardText(status)}">
              ${escapeDashboardText(status)}
            </span>
          </div>

          <h3>${escapeDashboardText(item.title || "Untitled report")}</h3>

          <p>
            ${escapeDashboardText(item.location || "Location not specified")}
            · ${dashboardDate(item.date_occurred)}
          </p>

          ${
            canRecover
              ? `
                <button
                  type="button"
                  class="button recovery-button"
                  data-recover-id="${escapeDashboardText(item.id)}"
                >
                  Mark as Recovered
                </button>
              `
              : ""
          }

        </div>

        <a class="item-card-link"
           href="item-details.html?id=${encodeURIComponent(item.id)}">
          View details  
        </a>

      </article>
    `;
    })
    .join("");

  // Attach recovery button events
  list.querySelectorAll("[data-recover-id]").forEach((button) => {
    button.addEventListener("click", () => {
      markItemAsRecovered(button.dataset.recoverId, button);
    });
  });
}

// Mark an item as recovered
async function markItemAsRecovered(itemId, button) {
  const confirmed = window.confirm(
    "Have you successfully returned this item to its rightful owner? Mark it as recovered?",
  );

  if (!confirmed) return;

  const originalText = button.textContent;

  button.disabled = true;
  button.textContent = "Updating...";

  try {
    const response = await fetch(
      `${DASHBOARD_API}/items/${encodeURIComponent(itemId)}/recover`,
      {
        method: "PATCH",
        headers: {
          Authorization: `Bearer ${getCampusFindToken()}`,
        },
      },
    );

    const result = await response.json();

    if (!response.ok || !result.success) {
      throw new Error(result.message || "Could not update item status.");
    }

    dashboardMessage("Item successfully marked as recovered.");

    // Reload dashboard statistics and reports
    await loadDashboardReports();
  } catch (error) {
    dashboardMessage(error.message);
    button.disabled = false;
    button.textContent = originalText;
  }
}

// Load reports and dashboard statistics
async function loadDashboardReports() {
  const response = await fetch(`${DASHBOARD_API}/items/mine`, {
    headers: {
      Authorization: `Bearer ${getCampusFindToken()}`,
    },
  });

  const result = await response.json();

  if (!response.ok || !result.success) {
    throw new Error(result.message || "Could not load your reports.");
  }

  const items = result.items || [];

  document.getElementById("totalReports").textContent = items.length;

  document.getElementById("pendingReports").textContent = items.filter(
    (item) => item.status === "pending",
  ).length;

  document.getElementById("approvedReports").textContent = items.filter(
    (item) => item.status === "approved",
  ).length;

  const recoveredElement = document.getElementById("recoveredReports");

  if (recoveredElement) {
    recoveredElement.textContent = items.filter(
      (item) => item.status === "recovered",
    ).length;
  }

  renderMyReports(items);
}

// Initialize dashboard
document.addEventListener("DOMContentLoaded", async () => {
  const user = await getCampusFindCurrentUser();

  if (!user) {
    window.location.replace("login.html");
    return;
  }

  document.getElementById("dashboardGreeting").textContent =
    `Hello, ${user.full_name || "CampusFind user"}`;

  try {
    await loadDashboardReports();
  } catch (error) {
    document.getElementById("myItemsList").innerHTML = `
      <div class="items-message">
        <h3>Unable to load reports</h3>
        <p>${escapeDashboardText(error.message)}</p>
      </div>
    `;

    dashboardMessage(
      "Check that your backend is running and your account is signed in.",
    );
  }
});
