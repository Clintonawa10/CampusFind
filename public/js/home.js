// Home page: latest reported items (signed-in users only).
const HOME_API_BASE_URL = "https://campusfind-api-ten.vercel.app/api";
const HOME_SUPABASE_URL = "https://czrkxwhjjmnqntuntbmt.supabase.co";
const HOME_STORAGE_BUCKET = "campusfind-items";
const HOME_LATEST_LIMIT = 4;

const latestItemsEl = document.getElementById("latestItems");

function homeEscape(value = "") {
  return String(value).replace(
    /[&<>"']/g,
    (character) =>
      ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#039;",
      })[character],
  );
}

function homeImageUrl(storagePath) {
  if (!storagePath) return "";

  const encodedPath = storagePath.split("/").map(encodeURIComponent).join("/");

  return `${HOME_SUPABASE_URL.replace(/\/+$/, "")}/storage/v1/object/public/${HOME_STORAGE_BUCKET}/${encodedPath}`;
}

function renderHomeItem(item) {
  const imageUrl = homeImageUrl(item.item_images?.[0]?.storage_path);
  const type = item.item_type === "found" ? "found" : "lost";
  const category = item.categories?.name || "Uncategorised";
  const description = item.description || "No description provided.";
  const shortDescription =
    description.length > 105 ? `${description.slice(0, 105)}…` : description;
  const location = item.location || "Location not specified";

  const imageMarkup = imageUrl
    ? `<img src="${homeEscape(imageUrl)}" alt="${homeEscape(item.title)}" loading="lazy" onerror="this.parentElement.textContent='Image unavailable'">`
    : "<span>No image available</span>";

  return `
    <article class="item-card">
      <div class="item-card-image">${imageMarkup}</div>
      <div class="item-card-body">
        <div class="item-card-top">
          <span class="item-type ${type}">${type} item</span>
          <span style="font-size:10px;color:#8794a8">${homeEscape(category)}</span>
        </div>
        <h3>${homeEscape(item.title)}</h3>
        <p class="item-card-description">${homeEscape(shortDescription)}</p>
        <div class="item-card-location">⌖ ${homeEscape(location)}</div>
        <a class="item-card-link" href="item-details.html?id=${encodeURIComponent(item.id)}">View item details  </a>
      </div>
    </article>`;
}

function renderSignedOutPrompt() {
  latestItemsEl.innerHTML = `
    <div class="empty-state">
      <div class="empty-icon">⌕</div>
      <h3>Sign in to see the latest reports</h3>
      <p>
        Members of the campus community can preview the newest lost and found
        items right here on the home page.
      </p>
      <div class="empty-actions">
        <a class="button" href="login.html?next=index.html">Log in</a>
        <a class="button button-outline" href="register.html">Create an account</a>
      </div>
    </div>`;
}

function renderEmptyBoard() {
  latestItemsEl.innerHTML = `
    <div class="empty-state">
      <div class="empty-icon">⌕</div>
      <h3>Your campus board starts here</h3>
      <p>
        Once reports are submitted, the latest lost and found items will
        appear here.
      </p>
      <a class="button button-outline" href="report-item.html">Report an item</a>
    </div>`;
}

function renderLatestError(message) {
  latestItemsEl.innerHTML = `
    <div class="empty-state">
      <div class="empty-icon">!</div>
      <h3>Couldn't load the latest items</h3>
      <p>${homeEscape(message)}</p>
      <a class="button button-outline" href="items.html">Browse all items</a>
    </div>`;
}

async function loadLatestItems() {
  if (!latestItemsEl) return;

  const user = await getCampusFindCurrentUser();

  if (!user) {
    renderSignedOutPrompt();
    return;
  }

  try {
    const response = await fetch(
      `${HOME_API_BASE_URL}/items/latest?limit=${HOME_LATEST_LIMIT}`,
      { headers: { Authorization: `Bearer ${getCampusFindToken()}` } },
    );

    if (response.status === 401) {
      clearCampusFindSession();
      renderSignedOutPrompt();
      return;
    }

    const result = await response.json();

    if (!response.ok || !result.success) {
      throw new Error(result.message || "Unable to retrieve items.");
    }

    const items = (result.items || []).slice(0, HOME_LATEST_LIMIT);

    if (!items.length) {
      renderEmptyBoard();
      return;
    }

    latestItemsEl.innerHTML = `
      <div class="items-grid latest-grid">${items.map(renderHomeItem).join("")}</div>
      <div class="latest-more">
        <a class="button" href="items.html">Browse all items   </a>
      </div>`;
  } catch (error) {
    console.error("Loading latest items failed:", error);
    renderLatestError("Check that the backend is running and try again.");
  }
}

document.addEventListener("DOMContentLoaded", loadLatestItems);
