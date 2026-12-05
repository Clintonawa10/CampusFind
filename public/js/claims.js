const CLAIMS_API = "https://campusfind-api-ten.vercel.app/api";
function claimEscape(v = "") {
  return String(v).replace(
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
function claimStatus(s = "pending") {
  const v = String(s).toLowerCase();
  return `<span class="report-status status-${v}">${claimEscape(v)}</span>`;
}
function claimItemTitle(c) {
  return c.items?.title || c.item?.title || c.item_title || "Campus item";
}
function claimDate(v) {
  if (!v) return "";
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? "" : d.toLocaleDateString();
}
function showClaimsError(el, msg) {
  el.innerHTML = `<div class="items-message"><h3>Unable to load claims</h3><p>${claimEscape(msg)}</p></div>`;
}
function renderMyClaims(claims) {
  const el = document.getElementById("myClaimsList");
  if (!claims.length) {
    el.innerHTML =
      '<div class="items-message"><h3>No claims submitted yet</h3><p>When you claim a found item, its status will appear here.</p><a class="button" href="items.html">Browse found items</a></div>';
    return;
  }
  el.innerHTML = claims
    .map(
      (c) =>
        `<article class="claim-card"><div class="claim-card-top"><h3>${claimEscape(claimItemTitle(c))}</h3>${claimStatus(c.status)}</div><p>${claimEscape(c.proof_description || "No claim explanation available.")}</p><small>Submitted ${claimDate(c.created_at)}</small></article>`,
    )
    .join("");
}
function renderReceivedClaims(claims) {
  const el = document.getElementById("receivedClaimsList");
  if (!claims.length) {
    el.innerHTML =
      '<div class="items-message"><h3>No claims received</h3><p>Claims submitted for your found-item reports will appear here.</p></div>';
    return;
  }
  el.innerHTML = claims
    .map((c) => {
      const pending = String(c.status).toLowerCase() === "pending";
      return `<article class="claim-card"><div class="claim-card-top"><h3>${claimEscape(claimItemTitle(c))}</h3>${claimStatus(c.status)}</div><p>${claimEscape(c.proof_description || "No claim explanation available.")}</p><small>Submitted ${claimDate(c.created_at)} · Claim ID ${claimEscape(c.id || "")}</small>${pending ? `<div class="claim-review-actions"><button class="button claim-approve" data-claim-id="${claimEscape(c.id)}" data-decision="approved">Approve claim</button><button class="button button-outline claim-reject" data-claim-id="${claimEscape(c.id)}" data-decision="rejected">Reject claim</button></div>` : ""}</article>`;
    })
    .join("");
}
async function loadClaims() {
  const user = await getCampusFindCurrentUser();
  if (!user) {
    location.replace("login.html");
    return;
  }
  const token = getCampusFindToken();
  const headers = { Authorization: `Bearer ${token}` };
  const myEl = document.getElementById("myClaimsList"),
    receivedEl = document.getElementById("receivedClaimsList");
  try {
    const [mineRes, receivedRes] = await Promise.all([
      fetch(`${CLAIMS_API}/claims/mine`, { headers }),
      fetch(`${CLAIMS_API}/claims/received`, { headers }),
    ]);
    const [mine, received] = await Promise.all([
      mineRes.json(),
      receivedRes.json(),
    ]);
    if (!mineRes.ok || !mine.success)
      throw new Error(mine.message || "Could not load submitted claims.");
    if (!receivedRes.ok || !received.success)
      throw new Error(
        received.message || "Could not load claims on your items.",
      );
    renderMyClaims(mine.claims || mine.data || []);
    renderReceivedClaims(received.claims || received.data || []);
  } catch (e) {
    showClaimsError(myEl, e.message);
    showClaimsError(receivedEl, e.message);
  }
}
async function reviewClaim(id, decision, button) {
  if (!confirm(`Are you sure you want to ${decision} this claim?`)) return;
  button.disabled = true;
  try {
    const response = await fetch(
      `${CLAIMS_API}/claims/${encodeURIComponent(id)}/review`,
      {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${getCampusFindToken()}`,
        },
        body: JSON.stringify({ status: decision }),
      },
    );
    const result = await response.json();
    if (!response.ok || !result.success)
      throw new Error(result.message || "The claim could not be reviewed.");
    document.getElementById("claimsNotice").textContent =
      result.message || `Claim ${decision}.`;
    await loadClaims();
  } catch (e) {
    document.getElementById("claimsNotice").textContent = e.message;
    button.disabled = false;
  }
}
document.addEventListener("click", (e) => {
  const b = e.target.closest("[data-claim-id][data-decision]");
  if (b) reviewClaim(b.dataset.claimId, b.dataset.decision, b);
});
document.addEventListener("DOMContentLoaded", loadClaims);
