const REPORT_API_BASE_URL = "https://campusfind-api-ten.vercel.app/api";
const REPORT_MAX_IMAGE_SIZE = 5 * 1024 * 1024;
function showReportMessage(message, type = "error") {
  const box = document.getElementById("reportMessage");
  box.textContent = message;
  box.className = `auth-message show ${type}`;
}
function escapeReportHTML(value = "") {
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

// Query the categories table (via the backend) and fill the category select.
// Falls back to a disabled "Uncategorised" option if the lookup fails, so a
// missing/offline categories endpoint never blocks submitting a report.
async function loadCampusFindCategories(selectEl) {
  try {
    const response = await fetch(`${REPORT_API_BASE_URL}/categories`);
    const result = await response.json();
    if (!response.ok || !result.success || !Array.isArray(result.categories))
      throw new Error(result.message || "Could not load categories.");
    const categories = result.categories;
    selectEl.innerHTML =
      '<option value="">Uncategorised</option>' +
      categories
        .map(
          (category) =>
            `<option value="${escapeReportHTML(category.id)}">${escapeReportHTML(category.name)}</option>`,
        )
        .join("");
  } catch (error) {
    console.warn("Could not load CampusFind categories:", error.message);
    selectEl.innerHTML = '<option value="">Uncategorised</option>';
  }
}

document.addEventListener("DOMContentLoaded", async () => {
  const user = await getCampusFindCurrentUser();
  if (!user) {
    window.location.replace(
      `login.html?next=${encodeURIComponent("report-item.html")}`,
    );
    return;
  }
  const form = document.getElementById("reportItemForm");
  const submit = document.getElementById("reportSubmit");
  loadCampusFindCategories(form.category_id);
  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    const file = document.getElementById("image").files[0];
    if (
      file &&
      !["image/jpeg", "image/png", "image/webp"].includes(file.type)
    ) {
      showReportMessage("Please choose a JPG, PNG or WebP image.");
      return;
    }
    if (file && file.size > REPORT_MAX_IMAGE_SIZE) {
      showReportMessage("The image must be 5 MB or smaller.");
      return;
    }
    submit.disabled = true;
    submit.textContent = "Submitting report...";
    try {
      const payload = {
        title: form.title.value.trim(),
        description: form.description.value.trim(),
        item_type: form.item_type.value,
        location: form.location.value.trim(),
        date_occurred: form.date_occurred.value,
        category_id: form.category_id.value || null,
      };
      const response = await fetch(`${REPORT_API_BASE_URL}/items`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${getCampusFindToken()}`,
        },
        body: JSON.stringify(payload),
      });
      const result = await response.json();
      if (!response.ok || !result.success || !result.item?.id)
        throw new Error(
          result.message || "Your report could not be submitted.",
        );
      if (file) {
        submit.textContent = "Uploading photo...";
        const imageForm = new FormData();
        imageForm.append("image", file);
        const imageResponse = await fetch(
          `${REPORT_API_BASE_URL}/items/${encodeURIComponent(result.item.id)}/images`,
          {
            method: "POST",
            headers: { Authorization: `Bearer ${getCampusFindToken()}` },
            body: imageForm,
          },
        );
        const imageResult = await imageResponse.json();
        if (!imageResponse.ok || !imageResult.success)
          throw new Error(
            `Your report was created, but the photo upload failed: ${imageResult.message || "Please try uploading the image later."}`,
          );
      }
      showReportMessage(
        "Your report has been submitted for review. Taking you to your dashboard...",
        "success",
      );
      form.reset();
      setTimeout(() => {
        window.location.href = "dashboard.html";
      }, 1200);
    } catch (error) {
      showReportMessage(error.message);
    } finally {
      submit.disabled = false;
      submit.textContent = "Submit report";
    }
  });
});
