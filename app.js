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

const title = document.querySelector("#add-title");
const results = document.querySelector("#results");
const voteStatus = document.querySelector("#vote-status");
const cancel = document.querySelector("#cancel");
const nameInput = form.elements.namedItem("name");
let selectedId = null;

for (const [tier, list] of categories) {
  form.elements.tier.add(new Option(list.closest("tr").querySelector("th").textContent, tier));
}

nameInput.oninput = () => {
  const command = nameInput.value.trimStart().split(" ")[0];
  submit.textContent = command === "/modifier" ? "Modifier" : command === "/supprimer" ? "Supprimer" : "Ajouter";
};

function selectRestaurant(restaurant) {
  form.reset();
  voteStatus.textContent = "";
  formStatus.textContent = "";
  selectedId = restaurant?.id ?? null;
  nameInput.disabled = !!restaurant;
  nameInput.parentElement.hidden = !!restaurant;
  results.hidden = cancel.hidden = !restaurant;
  title.textContent = restaurant ? restaurant.name : "Ajouter un restaurant";
  submit.textContent = restaurant ? "Voter" : "Ajouter";
  if (restaurant) {
    showResults(restaurant);
    title.scrollIntoView({ block: "center" });
    form.elements.tier.focus({ preventScroll: true });
  }
}

cancel.onclick = () => selectRestaurant(null);

function showResults({ counts, tier }) {
  const total = Object.values(counts).reduce((sum, count) => sum + count, 0);
  results.replaceChildren();
  if (!total) {
    results.textContent = "Aucun vote. La catégorie d’origine est affichée.";
    return;
  }
  for (const [grade, list] of categories) {
    const row = document.createElement("div");
    row.dataset.tier = grade;
    const bar = document.createElement("span");
    bar.style.width = `${100 * counts[grade] / total}%`;
    const label = list.closest("tr").querySelector("th").textContent;
    row.append(label, bar, String(counts[grade]));
    if (grade === tier) row.className = "median";
    results.append(row);
  }
  results.append("La ligne en gras indique la médiane.");
}

let lastRanking;
let requestNumber = 0;

async function refreshRanking() {
  const request = ++requestNumber;
  try {
    const response = await fetch("/api/restaurants", { cache: "no-store" });
    if (!response.ok) throw new Error();
    const payload = await response.text();
    if (request !== requestNumber) return;
    if (payload === lastRanking && !rankingStatus.textContent) return;
    const restaurants = JSON.parse(payload);
    if (selectedId && !restaurants.some(({ id }) => id === selectedId)) {
      selectRestaurant(null);
      formStatus.textContent = "Ce restaurant a été supprimé.";
    }
    const previous = new Map([...ranking.querySelectorAll("button")].map(
      button => [button.dataset.id, button.getBoundingClientRect()]
    ));
    for (const list of categories.values()) list.replaceChildren();
    for (const restaurant of restaurants) {
      const { id, name, tier, counts } = restaurant;
      const total = Object.values(counts).reduce((sum, count) => sum + count, 0);
      const item = document.createElement("li");
      const button = document.createElement("button");
      button.dataset.id = id;
      button.textContent = `${name} · ${total} vote${total > 1 ? "s" : ""}`;
      button.onclick = () => selectRestaurant(restaurant);
      item.append(button);
      categories.get(tier).append(item);
      if (id === selectedId) showResults(restaurant);
    }
    if (!matchMedia("(prefers-reduced-motion: reduce)").matches) {
      for (const button of ranking.querySelectorAll("button")) {
        const before = previous.get(button.dataset.id);
        if (!before) continue;
        const after = button.getBoundingClientRect();
        const transform = `translate(${before.x - after.x}px, ${before.y - after.y}px)`;
        button.animate([{ transform }, { transform: "none" }], 600);
      }
    }
    lastRanking = payload;
    ranking.hidden = false;
    rankingStatus.textContent = restaurants.length ? "" : "Aucun restaurant pour le moment.";
  } catch {
    rankingStatus.textContent = "Le classement est indisponible. Recharge la page pour réessayer.";
  }
}

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  const data = Object.fromEntries(new FormData(form));
  const command = (data.name || "").trim();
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
    data.id = selectedId;
    if (!isDeleteCommand) {
      localStorage.voter ||= Array.from(crypto.getRandomValues(new Uint8Array(16)),
        byte => byte.toString(16).padStart(2, "0")).join("");
      data.voter = localStorage.voter;
    }
    const response = await fetch(selectedId ? "/api/votes" : "/api/restaurants", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    });
    const result = await response.json();
    if (!response.ok) {
      formStatus.textContent = result.error;
      return;
    }
    const name = result.name || title.textContent;
    if (command.startsWith("/modifier ")) data.id = result.id;
    const previousTier = ranking.querySelector(`button[data-id="${data.id}"]`)?.closest("tr");
    selectRestaurant(null);
    if (!data.id) {
      formStatus.textContent = isDeleteCommand ? "Restaurant supprimé." : "Restaurant ajouté 🍩";
      await refreshRanking();
      return;
    }

    voteStatus.textContent = "Vote enregistré !";
    await refreshRanking();
    const button = ranking.querySelector(`button[data-id="${data.id}"]`);
    if (button && !rankingStatus.textContent) {
      const row = button.closest("tr");
      const action = row === previousTier ? "reste en" : "passe en";
      voteStatus.textContent = `Vote enregistré ! ${name} ${action} ${row.querySelector("th").textContent}.`;
      button.parentElement.scrollIntoView({ block: "center" });
    }
  } catch {
    formStatus.textContent = "Impossible de confirmer l’opération. Recharge la page avant de réessayer.";
  } finally {
    submit.disabled = false;
  }
});

submit.disabled = true;
refreshRanking().finally(() => { submit.disabled = false; });

setInterval(() => {
  if (!document.hidden && !submit.disabled && !ranking.contains(document.activeElement)) {
    refreshRanking();
  }
}, 5000);
