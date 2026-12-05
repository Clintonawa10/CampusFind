// CampusFinds API and public Supabase Storage configuration.
// Update SUPABASE_URL with the Project URL from Supabase > Project Settings > API.
const ITEMS_API_BASE_URL = "https://campusfind-api-ten.vercel.app/api";
const SUPABASE_URL = "https://czrkxwhjjmnqntuntbmt.supabase.co";
const STORAGE_BUCKET = "campusfind-items";

const itemsGrid = document.getElementById("itemsGrid");
const itemsCount = document.getElementById("itemsCount");
const searchInput = document.getElementById("itemSearch");
const typeFilter = document.getElementById("itemTypeFilter");
const categoryFilter = document.getElementById("categoryFilter");
const searchButton = document.getElementById("searchButton");
const pagination = document.getElementById("itemsPagination");
const previousButton = document.getElementById("previousPage");
const nextButton = document.getElementById("nextPage");
const pageLabel = document.getElementById("pageLabel");

let currentPage = 1;
const pageSize = 12;
let totalCount = 0;

function escapeHTML(value = "") {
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

function getPublicImageUrl(storagePath) {
  if (!storagePath || SUPABASE_URL === "YOUR_SUPABASE_PROJECT_URL") {
    return "";
  }

  const cleanBase = SUPABASE_URL.replace(/\/+$/, "");

  const encodedPath = storagePath.split("/").map(encodeURIComponent).join("/");

  return `${cleanBase}/storage/v1/object/public/${STORAGE_BUCKET}/${encodedPath}`;
}

function renderMessage(title, message) {
  itemsGrid.innerHTML = `<div class="items-message"><h3>${escapeHTML(title)}</h3><p>${escapeHTML(message)}</p></div>`;
}

function renderItem(item) {
  const imagePath = item.item_images?.[0]?.storage_path;
  const imageUrl = getPublicImageUrl(imagePath);
  const type = item.item_type === "found" ? "found" : "lost";
  const category = item.categories?.name || "Uncategorised";
  const description = item.description || "No description provided.";
  const shortDescription =
    description.length > 105 ? `${description.slice(0, 105)}…` : description;
  const location = item.location || "Location not specified";
  const imageMarkup = imageUrl
    ? `<img src="${imageUrl}" alt="${escapeHTML(item.title)}" loading="lazy" onerror="this.parentElement.textContent='Image unavailable'">`
    : "<span>No image available</span>";

  return `
    <article class="item-card">
      <div class="item-card-image">${imageMarkup}</div>
      <div class="item-card-body">
        <div class="item-card-top">
          <span class="item-type ${type}">${type} item</span>
          <span style="font-size:10px;color:#8794a8">${escapeHTML(category)}</span>
        </div>
        <h3>${escapeHTML(item.title)}</h3>
        <p class="item-card-description">${escapeHTML(shortDescription)}</p>
        <div class="item-card-location">⌖ ${escapeHTML(location)}</div>
        <a class="item-card-link" href="item-details.html?id=${encodeURIComponent(item.id)}">View item details  </a>
      </div>
    </article>`;
}

async function loadItems() {
  renderMessage(
    "Loading campus reports",
    "Please wait while we retrieve the latest items.",
  );
  itemsCount.textContent = "Loading items...";

  const params = new URLSearchParams({
    page: String(currentPage),
    limit: String(pageSize),
  });
  const search = searchInput.value.trim();
  const itemType = typeFilter.value;
  if (search) params.set("search", search);
  if (itemType) params.set("item_type", itemType);
  if (categoryFilter && categoryFilter.value)
    params.set("category_id", categoryFilter.value);

  try {
    const response = await fetch(
      `${ITEMS_API_BASE_URL}/items?${params.toString()}`,
    );
    const result = await response.json();
    if (!response.ok || !result.success) {
      throw new Error(result.message || "Unable to retrieve items.");
    }

    const items = result.items || [];
    totalCount = Number(result.count || 0);
    itemsCount.textContent = `${totalCount} approved item${totalCount === 1 ? "" : "s"} found`;

    if (items.length === 0) {
      renderMessage(
        "No items found",
        "Try another search term or change the item filter.",
      );
    } else {
      itemsGrid.innerHTML = items.map(renderItem).join("");
    }

    const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));
    pagination.hidden = totalPages <= 1;
    pageLabel.textContent = `Page ${currentPage} of ${totalPages}`;
    previousButton.disabled = currentPage <= 1;
    nextButton.disabled = currentPage >= totalPages;
  } catch (error) {
    console.error("Loading items failed:", error);
    itemsCount.textContent = "Items could not be loaded";
    renderMessage(
      "Unable to load items",
      `${error.message} Check that your backend is running and the API URL is correct.`,
    );
    pagination.hidden = true;
  }
}

searchButton.addEventListener("click", () => {
  currentPage = 1;
  loadItems();
});

searchInput.addEventListener("keydown", (event) => {
  if (event.key === "Enter") {
    currentPage = 1;
    loadItems();
  }
});

typeFilter.addEventListener("change", () => {
  currentPage = 1;
  loadItems();
});

if (categoryFilter) {
  categoryFilter.addEventListener("change", () => {
    currentPage = 1;
    loadItems();
  });
}

// Fill the category dropdown from GET /api/categories.
// If it fails, the filter simply stays on "All categories".
async function loadCategoryFilter() {
  if (!categoryFilter) return;

  try {
    const response = await fetch(`${ITEMS_API_BASE_URL}/categories`);
    const result = await response.json();

    if (!response.ok || !result.success || !Array.isArray(result.categories)) {
      throw new Error(result.message || "Could not load categories.");
    }

    categoryFilter.innerHTML =
      '<option value="">All categories</option>' +
      result.categories
        .map(
          (category) =>
            `<option value="${escapeHTML(category.id)}">${escapeHTML(category.name)}</option>`,
        )
        .join("");
  } catch (error) {
    console.warn("Could not load category filter:", error.message);
  }
}

loadCategoryFilter();

previousButton.addEventListener("click", () => {
  if (currentPage > 1) {
    currentPage -= 1;
    loadItems();
  }
});

nextButton.addEventListener("click", () => {
  currentPage += 1;
  loadItems();
});

loadItems();
