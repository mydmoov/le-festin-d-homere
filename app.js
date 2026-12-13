const form = document.querySelector("#restaurant-form");
const formStatus = document.querySelector("#form-status");
const ranking = document.querySelector("#ranking");
const rankingStatus = document.querySelector("#ranking-status");
const submit = form.querySelector("button");
const categories = new Map(
  [...ranking.querySelectorAll("[data-tier]")].map((row) => [
    row.dataset.tier,
    row.querySelector("ul"),
  ]),
);

async function refreshRanking() {
  try {
    const response = await fetch("/api/restaurants", { cache: "no-store" });
    if (!response.ok) throw new Error();
    const restaurants = await response.json();
    for (const list of categories.values()) list.replaceChildren();
    for (const { name, tier } of restaurants) {
      const item = document.createElement("li");
      item.textContent = name;
      categories.get(tier).append(item);
    }
    ranking.hidden = false;
    rankingStatus.textContent = restaurants.length ? "" : "Aucun restaurant pour le moment.";
  } catch {
    rankingStatus.textContent = "Le classement est indisponible. Recharge la page pour réessayer.";
  }
}

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  const data = Object.fromEntries(new FormData(form));
  const command = data.name.trim();
  const deletePrefix = "/supprimer ";
  const isDeleteCommand = command.startsWith(deletePrefix);
  if (isDeleteCommand) {
    const name = command.slice(deletePrefix.length).trim();
    if (name && !window.confirm(`Supprimer définitivement « ${name} » ?`)) {
      formStatus.textContent = "Suppression annulée.";
      return;
    }
  }
  submit.disabled = true;
  formStatus.textContent = "";
  try {
    const response = await fetch("/api/restaurants", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    });
    const result = await response.json();
    if (!response.ok) {
      formStatus.textContent = result.error;
      return;
    }
    form.reset();
    formStatus.textContent = isDeleteCommand ? "Restaurant supprimé." : "Restaurant ajouté 🍩";
    await refreshRanking();
  } catch {
    formStatus.textContent = "Impossible de confirmer l’opération. Recharge la page avant de réessayer.";
  } finally {
    submit.disabled = false;
  }
});

submit.disabled = true;
refreshRanking().finally(() => { submit.disabled = false; });
