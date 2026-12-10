const toggle = document.querySelector(".menu-toggle");
toggle?.addEventListener("click", () => {
  const expanded = toggle.getAttribute("aria-expanded") === "true";
  toggle.setAttribute("aria-expanded", String(!expanded));
  toggle.setAttribute("aria-label", expanded ? "Menu openen" : "Menu sluiten");
  document.querySelector("#main-nav").classList.toggle("open", !expanded);
});
document.querySelector("#contact-form")?.addEventListener("submit", (event) => {
  event.preventDefault();
  const form = event.currentTarget,
    error = document.querySelector("#form-error"),
    result = document.querySelector("#form-result");
  result.hidden = true;
  if (!form.checkValidity()) {
    error.textContent =
      "Vul een naam, geldig e-mailadres en een bericht van minstens tien tekens in.";
    error.hidden = false;
    form.querySelector(":invalid")?.focus();
    return;
  }
  error.hidden = true;
  const fields = new FormData(form);
  result.textContent = `Voorbeeld aangemaakt voor ${String(fields.get("name")).trim()}. Je idee: ${String(fields.get("message")).trim()}. Dit is uitsluitend een lokale samenvatting; er is niets verzonden.`;
  result.hidden = false;
});
