const toggle = document.querySelector("[data-testid=menu-toggle]");
const nav = document.querySelector("nav");
function showMenu(open) {
  toggle.setAttribute("aria-expanded", String(open));
  toggle.textContent = open ? "Sluiten" : "Menu";
  nav.classList.toggle("open", open);
}
toggle.addEventListener("click", () =>
  showMenu(!nav.classList.contains("open")),
);
nav.addEventListener("click", () => showMenu(false));
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && nav.classList.contains("open")) {
    showMenu(false);
    toggle.focus();
  }
});
document.querySelector("form").addEventListener("submit", (event) => {
  event.preventDefault();
  const valid = event.currentTarget.checkValidity();
  document.querySelector("[data-testid=form-error]").hidden = valid;
  document.querySelector("[data-testid=form-result]").hidden = !valid;
  if (!valid) event.currentTarget.querySelector(":invalid").focus();
});
