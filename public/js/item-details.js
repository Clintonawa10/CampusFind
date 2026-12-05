// Item details and ownership-claim submission.
const DETAILS_API_BASE_URL = "https://campusfind-api-ten.vercel.app/api";
const DETAILS_SUPABASE_URL = "https://czrkxwhjjmnqntuntbmt.supabase.co";
const DETAILS_STORAGE_BUCKET = "campusfind-items";
const detailsContainer = document.getElementById("itemDetails");
let currentDetailItem = null;

function escapeDetailHTML(value = "") {
  return String(value).replace(
    /[&<>"']/g,
    (c) =>
      ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#039;",
      })[c],
  );
}
function detailImageUrl(path) {
  if (!path || DETAILS_SUPABASE_URL === "YOUR_SUPABASE_PROJECT_URL") return "";
  return `${DETAILS_SUPABASE_URL.replace(/\/$/, "")}/storage/v1/object/public/${DETAILS_STORAGE_BUCKET}/${path.split("/").map(encodeURIComponent).join("/")}`;
}
function showDetailMessage(title, message) {
  detailsContainer.className = "detail-loading";
  detailsContainer.innerHTML = `<h2>${escapeDetailHTML(title)}</h2><p>${escapeDetailHTML(message)}</p>`;
}

async function submitOwnershipClaim(event) {
  event.preventDefault();
  const form = event.currentTarget;
  const message = document.getElementById("claimFormMessage");
  const button = form.querySelector('button[type="submit"]');
  const proof_description = form.elements.proof_description.value.trim();
  if (proof_description.length < 10) {
    message.textContent =
      "Please provide at least 10 characters explaining how you can identify this item.";
    message.className = "claim-message error";
    return;
  }
  button.disabled = true;
  button.textContent = "Submitting...";
  message.textContent = "";
  try {
    const token = getCampusFindToken();
    const response = await fetch(`${DETAILS_API_BASE_URL}/claims`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        item_id: currentDetailItem.id,
        proof_description,
      }),
    });
    const result = await response.json();
    if (!response.ok || !result.success)
      throw new Error(result.message || "Your claim could not be submitted.");
    form.reset();
    message.textContent =
      result.message || "Your claim has been submitted and is awaiting review.";
    message.className = "claim-message success";
  } catch (error) {
    message.textContent = error.message;
    message.className = "claim-message error";
  } finally {
    button.disabled = false;
    button.textContent = "Submit ownership claim";
  }
}

async function renderItemDetails(item) {
  currentDetailItem = item;
  const images = Array.isArray(item.item_images) ? item.item_images : [];
  const imageUrl = images.length ? detailImageUrl(images[0].storage_path) : "";
  const imageMarkup = imageUrl
    ? `<img class="detail-main-image" src="${imageUrl}" alt="${escapeDetailHTML(item.title)}">`
    : '<div class="detail-no-image">No image available for this report</div>';
  const type = item.item_type === "found" ? "found" : "lost";
  const date = item.date_occurred
    ? new Date(`${item.date_occurred}T00:00:00`).toLocaleDateString(undefined, {
        year: "numeric",
        month: "long",
        day: "numeric",
      })
    : "Not provided";
  const user = await getCampusFindCurrentUser();
  let claimSection = "";
  if (type === "found") {
    if (!user)
      claimSection =
        '<div class="detail-notice"><strong>Is this yours?</strong><p><a href="login.html">Log in</a> to submit an ownership claim with identifying details.</p></div>';
    else if (user.id === item.user_id || user.id === item.owner_id)
      claimSection =
        '<div class="detail-notice"><strong>Your found-item report</strong><p>You cannot submit a claim on your own item. Review claims from your <a href="claims.html">claims page</a>.</p></div>';
    else
      claimSection = `<section class="claim-form-panel"><h2>Claim this item</h2><p>Describe identifying details that help verify this item belongs to you. Do not include sensitive passwords or account credentials.</p><form id="ownershipClaimForm"><label for="proofDescription">How can you prove this item is yours?</label><textarea id="proofDescription" name="proof_description" minlength="10" maxlength="2000" required placeholder="Describe unique marks, contents, serial details, or other identifying information..."></textarea><p class="claim-form-hint">At least 10 characters. Your explanation will be reviewed by the item owner.</p><button class="button" type="submit">Submit ownership claim</button><p id="claimFormMessage" class="claim-message" role="status"></p></form></section>`;
  }
  detailsContainer.className = "detail-layout";
  detailsContainer.innerHTML = `<div class="detail-image-panel">${imageMarkup}</div><article class="detail-content"><div class="detail-labels"><span class="item-type ${type}">${type} item</span><span class="detail-category">${escapeDetailHTML(item.categories?.name || "Uncategorised")}</span></div><h1>${escapeDetailHTML(item.title || "Untitled item")}</h1><p class="detail-description">${escapeDetailHTML(item.description || "No description provided.")}</p><div class="detail-facts"><div><span>Location</span><strong>${escapeDetailHTML(item.location || "Not specified")}</strong></div><div><span>Date lost / found</span><strong>${escapeDetailHTML(date)}</strong></div><div><span>Report type</span><strong>${type === "found" ? "Found property" : "Lost property"}</strong></div></div>${claimSection}</article>`;
  const form = document.getElementById("ownershipClaimForm");
  if (form) form.addEventListener("submit", submitOwnershipClaim);
}

async function loadItemDetails() {
  const id = new URLSearchParams(location.search).get("id");
  if (!id)
    return showDetailMessage(
      "Item ID is missing",
      "Return to Browse Items and select an item.",
    );
  try {
    const response = await fetch(
      `${DETAILS_API_BASE_URL}/items/${encodeURIComponent(id)}`,
    );
    const result = await response.json();
    if (!response.ok || !result.success || !result.item)
      throw new Error(result.message || "This item could not be found.");
    await renderItemDetails(result.item);
    document.title = `${result.item.title} | TheCampusFinds`;
  } catch (error) {
    console.error(error);
    showDetailMessage(
      "Unable to load item details",
      `${error.message} Check that your backend is running and try again.`,
    );
  }
}
document.addEventListener("DOMContentLoaded", loadItemDetails);
