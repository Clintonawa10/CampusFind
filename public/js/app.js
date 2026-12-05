const API_BASE_URL = "https://campusfind-api-ten.vercel.app/api";

const menuToggle = document.getElementById("menuToggle");
const navLinks = document.getElementById("navLinks");

if (menuToggle && navLinks) {
  menuToggle.addEventListener("click", () => navLinks.classList.toggle("open"));
}

// const year = document.getElementById("year");
// if (year) year.textContent = new Date().getFullYear();

// Stage 1 smoke test: confirm that the browser can reach the Express API.
async function checkApiHealth() {
  try {
    const response = await fetch(`${API_BASE_URL}/health`);
    const result = await response.json();
    console.info("CampusFind API:", result.message);
  } catch (error) {
    console.info(
      "CampusFind API is not reachable yet. Start the backend with npm run dev.",
    );
  }
}

checkApiHealth();
