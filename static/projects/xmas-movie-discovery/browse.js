const FILMS_PER_PAGE = 50;
const POSTER_BASE_URL = "https://image.tmdb.org/t/p/w342";

const filmsUrl = document.currentScript.dataset.filmsUrl;
const grid = document.querySelector(".movie-grid");
const controls = document.querySelector(".list-controls");
const sortSelect = document.querySelector("#sort-select");
const cardTemplate = document.querySelector("#movie-card-template");
const statusRegion = document.querySelector("#browse-status");
const baseUrl = grid.dataset.baseUrl;
const genre = grid.dataset.genre;

const zolaCards = [...grid.children];
const zolaPagination = document.querySelector(".pagination");
let shownPagination = zolaPagination;
let filmsRequest;

const titleCollator = new Intl.Collator("en", { numeric: true, sensitivity: "base" });
const byTitle = (a, b) => titleCollator.compare(a.title, b.title);

function byNumber(key, direction) {
  return (a, b) => {
    if (a[key] === b[key]) return byTitle(a, b);
    if (a[key] === null) return 1;
    if (b[key] === null) return -1;
    return direction * (a[key] - b[key]);
  };
}

const sorts = {
  "title-desc": { compare: (a, b) => byTitle(b, a), label: "title, Z to A" },
  "year-desc": { compare: byNumber("year", -1), label: "year, newest first" },
  "year-asc": { compare: byNumber("year", 1), label: "year, oldest first" },
  "rating-desc": { compare: byNumber("rating", -1), label: "rating, highest first" },
  "rating-asc": { compare: byNumber("rating", 1), label: "rating, lowest first" },
};

function loadFilms() {
  filmsRequest ??= fetch(filmsUrl)
    .then((response) => {
      if (!response.ok) throw new Error(`Films data request failed: ${response.status}`);
      return response.text();
    })
    // Trims the live-reload script that `zola serve` appends to HTML responses.
    .then((text) => JSON.parse(text.slice(0, text.lastIndexOf("]") + 1)));
  return filmsRequest;
}

function readUrlState() {
  const params = new URLSearchParams(location.search);
  const sort = sorts[params.get("sort")] ? params.get("sort") : "";
  const page = Math.max(1, parseInt(params.get("page"), 10) || 1);
  return { sort, page };
}

function urlFor(sort, page) {
  return `${baseUrl}?sort=${sort}&page=${page}`;
}

function element(tag, className, text) {
  const el = document.createElement(tag);
  if (className) el.className = className;
  if (text !== undefined) el.textContent = text;
  return el;
}

function createCard(film) {
  const card = cardTemplate.content.firstElementChild.cloneNode(true);
  card.querySelector(".movie-link").href = film.url;
  card.querySelector(".movie-title").textContent = film.title;
  const poster = card.querySelector(".movie-poster");
  poster.alt = `${film.title} poster`;
  if (film.poster) poster.src = POSTER_BASE_URL + film.poster;
  const stars = card.querySelector(".movie-card__stars");
  if (film.rating) {
    const roundedToHalf = Math.round(film.rating * 2) / 2;
    stars.style.setProperty("--stars", roundedToHalf);
    stars.setAttribute("aria-label", `Rated ${roundedToHalf} out of 5`);
  } else {
    stars.remove();
  }
  return card;
}

function pageLink(sort, page, className, text) {
  const link = element("a", className, text);
  link.href = urlFor(sort, page);
  link.dataset.page = page;
  return link;
}

function stepButton(sort, page, enabled, direction) {
  const className = `pagination-btn ${direction === "previous" ? "prev-btn" : "next-btn"}`;
  const button = enabled ? pageLink(sort, page, className) : element("span", `${className} disabled`);
  const arrow = element("span", "arrow", direction === "previous" ? "←" : "→");
  if (direction === "previous") button.append(arrow, " Previous");
  else button.append("Next ", arrow);
  return button;
}

function buildPagination(sort, current, pageCount, filmsOnPage) {
  const nav = element("nav", "pagination");
  nav.setAttribute("aria-label", "Page navigation");
  nav.dataset.browsePagination = "";

  const info = element("div", "pagination-info");
  info.append(
    element("span", "", `Page ${current} of ${pageCount}`),
    element("span", "separator", "•"),
    element("span", "", `${filmsOnPage} movies on this page`),
  );

  const numbers = element("div", "page-numbers");
  const addNumber = (page) =>
    numbers.append(page === current ? element("span", "page-number current", page) : pageLink(sort, page, "page-number", page));

  if (current > 3) {
    addNumber(1);
    if (current > 4) numbers.append(element("span", "ellipsis", "..."));
  }
  for (let page = Math.max(1, current - 2); page <= Math.min(pageCount, current + 2); page++) addNumber(page);
  if (current < pageCount - 2) {
    if (current < pageCount - 3) numbers.append(element("span", "ellipsis", "..."));
    addNumber(pageCount);
  }

  const pageControls = element("div", "pagination-controls");
  pageControls.append(
    stepButton(sort, current - 1, current > 1, "previous"),
    numbers,
    stepButton(sort, current + 1, current < pageCount, "next"),
  );

  nav.append(info, pageControls);
  return nav;
}

function showPagination(pagination) {
  shownPagination.replaceWith(pagination);
  shownPagination = pagination;
}

async function render({ sort, page }, moveFocus) {
  sortSelect.value = sort;

  if (!sort) {
    grid.replaceChildren(...zolaCards);
    showPagination(zolaPagination);
    return;
  }

  let films;
  try {
    films = await loadFilms();
  } catch {
    filmsRequest = undefined;
    sortSelect.value = "";
    statusRegion.textContent = "Sorry, sorting is unavailable right now.";
    return;
  }

  const matching = genre ? films.filter((film) => film.genres.includes(genre)) : films;
  const sorted = [...matching].sort(sorts[sort].compare);
  const pageCount = Math.max(1, Math.ceil(sorted.length / FILMS_PER_PAGE));
  const current = Math.min(page, pageCount);
  const shown = sorted.slice((current - 1) * FILMS_PER_PAGE, current * FILMS_PER_PAGE);

  grid.replaceChildren(...shown.map(createCard));
  showPagination(buildPagination(sort, current, pageCount, shown.length));
  statusRegion.textContent = `Sorted by ${sorts[sort].label}, page ${current} of ${pageCount}`;

  if (moveFocus) {
    controls.scrollIntoView({ block: "start" });
    grid.focus({ preventScroll: true });
  }
}

sortSelect.addEventListener("change", () => {
  if (!sortSelect.value) {
    location.assign(baseUrl);
    return;
  }
  history.pushState(null, "", urlFor(sortSelect.value, 1));
  render(readUrlState(), true);
});

document.addEventListener("click", (event) => {
  const link = event.target.closest("[data-browse-pagination] a[data-page]");
  if (!link || event.metaKey || event.ctrlKey || event.shiftKey) return;
  event.preventDefault();
  history.pushState(null, "", link.href);
  render(readUrlState(), true);
});

window.addEventListener("popstate", () => render(readUrlState(), false));

document.querySelectorAll("[data-sort-control]").forEach((el) => (el.hidden = false));

const initialState = readUrlState();
if (initialState.sort) render(initialState, false);
