const FILMS_PER_PAGE = 50;
const SEARCH_DELAY_MS = 250;
const POSTER_BASE_URL = "https://image.tmdb.org/t/p/w342";

const filmsUrl = document.currentScript.dataset.filmsUrl;
const grid = document.querySelector(".movie-grid");
const controls = document.querySelector(".list-controls");
const genreSelect = document.querySelector("#genre-select");
const decadeSelect = document.querySelector("#decade-select");
const searchForm = document.querySelector("form[role='search']");
const searchInput = document.querySelector("#title-search");
const sortSelect = document.querySelector("#sort-select");
const cardTemplate = document.querySelector("#movie-card-template");
const statusRegion = document.querySelector("#browse-status");
const baseUrl = grid.dataset.baseUrl;
const homeUrl = controls.dataset.homeUrl;
const pageGenre = genreSelect.value;
const pageDecade = decadeSelect.value;

const zolaOptions = new Map([genreSelect, decadeSelect].map((select) => [select, [...select.options]]));
const zolaCards = [...grid.children];
const zolaPagePath = location.pathname;
const zolaPagination = document.querySelector(".pagination");
const noPagination = document.createComment("pagination");
let shownPagination = zolaPagination;
let filmsRequest;
let searchTimer;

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
  "": { compare: byTitle, label: "title, A to Z" },
  "title-desc": { compare: (a, b) => byTitle(b, a), label: "title, Z to A" },
  "year-desc": { compare: byNumber("year", -1), label: "year, newest first" },
  "year-asc": { compare: byNumber("year", 1), label: "year, oldest first" },
  "rating-desc": { compare: byNumber("rating", -1), label: "rating, highest first" },
  "rating-asc": { compare: byNumber("rating", 1), label: "rating, lowest first" },
};

function normaliseForSearch(text) {
  return text
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, "")
    .replace(/\s+/g, " ")
    .trim();
}

function loadFilms() {
  filmsRequest ??= fetch(filmsUrl)
    .then((response) => {
      if (!response.ok) throw new Error(`Films data request failed: ${response.status}`);
      return response.text();
    })
    // Trims the live-reload script that `zola serve` appends to HTML responses.
    .then((text) => JSON.parse(text.slice(0, text.lastIndexOf("]") + 1)))
    .then((films) => films.map((film) => ({ ...film, searchTitle: normaliseForSearch(film.title) })));
  return filmsRequest;
}

function isOption(select, value) {
  return [...select.options].some((option) => option.value === value);
}

function optionPath(select, value) {
  return [...select.options].find((option) => option.value === value).dataset.path;
}

function readUrlState() {
  const params = new URLSearchParams(location.search);
  const decadeParam = params.get("decade") ?? "";
  return {
    genre: pageGenre,
    decade: pageDecade || (isOption(decadeSelect, decadeParam) ? decadeParam : ""),
    query: params.get("q") ?? "",
    sort: params.get("sort") in sorts ? params.get("sort") : "",
    page: Math.max(1, parseInt(params.get("page"), 10) || 1),
  };
}

function pathFor({ genre, decade }) {
  if (genre) return optionPath(genreSelect, genre);
  if (decade) return optionPath(decadeSelect, decade);
  return homeUrl;
}

function urlFor(state) {
  const params = new URLSearchParams();
  if (state.genre && state.decade) params.set("decade", state.decade);
  if (state.query) params.set("q", state.query);
  if (state.sort) params.set("sort", state.sort);
  if (state.page > 1) params.set("page", state.page);
  const search = params.toString();
  return search ? `${pathFor(state)}?${search}` : pathFor(state);
}

function restoreOptions(select) {
  select.replaceChildren(...zolaOptions.get(select));
}

function narrowOptions(select, selectedValue, filmKey, otherKey, otherValue, films) {
  const counts = new Map();
  for (const film of films) {
    if (!film[otherKey].includes(otherValue)) continue;
    for (const value of film[filmKey]) counts.set(value, (counts.get(value) ?? 0) + 1);
  }
  const narrowed = zolaOptions
    .get(select)
    .filter((option) => !option.value || counts.has(option.value) || option.value === selectedValue)
    .map((option) => {
      const copy = option.cloneNode(true);
      if (option.value) copy.textContent = option.textContent.replace(/\(\d+\)$/, `(${counts.get(option.value) ?? 0})`);
      return copy;
    });
  select.replaceChildren(...narrowed);
}

function updateOptions(state, films) {
  restoreOptions(genreSelect);
  restoreOptions(decadeSelect);
  if (films && state.decade && !pageDecade) narrowOptions(genreSelect, state.genre, "genres", "decades", state.decade, films);
  if (films && state.genre && !pageGenre) narrowOptions(decadeSelect, state.decade, "decades", "genres", state.genre, films);
  genreSelect.value = state.genre;
  decadeSelect.value = state.decade;
}

function needsScript({ genre, decade, query, sort }) {
  return Boolean(query || sort || (genre && decade));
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

function pageLink(state, page, className, text) {
  const link = element("a", className, text);
  link.href = urlFor({ ...state, page });
  link.dataset.page = page;
  return link;
}

function stepButton(state, page, enabled, direction) {
  const className = `pagination-btn ${direction === "previous" ? "prev-btn" : "next-btn"}`;
  const button = enabled ? pageLink(state, page, className) : element("span", `${className} disabled`);
  const arrow = element("span", "arrow", direction === "previous" ? "←" : "→");
  if (direction === "previous") button.append(arrow, " Previous");
  else button.append("Next ", arrow);
  return button;
}

function buildPagination(state, pageCount, filmsOnPage) {
  const current = state.page;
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
    numbers.append(page === current ? element("span", "page-number current", page) : pageLink(state, page, "page-number", page));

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
    stepButton(state, current - 1, current > 1, "previous"),
    numbers,
    stepButton(state, current + 1, current < pageCount, "next"),
  );

  nav.append(info, pageControls);
  return nav;
}

function showPagination(pagination) {
  shownPagination.replaceWith(pagination);
  shownPagination = pagination;
}

function describe(state, matchCount, page, pageCount) {
  const filters = [state.genre, state.decade].filter(Boolean).join(", ");
  const movies = `movies${filters ? ` (${filters})` : ""}${state.query ? ` matching "${state.query}"` : ""}`;
  if (matchCount === 0) return `No ${movies}`;
  return `${matchCount} ${movies}, sorted by ${sorts[state.sort].label}, page ${page} of ${pageCount}`;
}

async function render(state, moveFocus) {
  genreSelect.value = state.genre;
  decadeSelect.value = state.decade;
  sortSelect.value = state.sort;
  if (document.activeElement !== searchInput && searchInput.value !== state.query) searchInput.value = state.query;

  if (!needsScript(state)) {
    updateOptions(state, null);
    grid.replaceChildren(...zolaCards);
    showPagination(zolaPagination);
    statusRegion.textContent = "";
    return;
  }

  let films;
  try {
    films = await loadFilms();
  } catch {
    filmsRequest = undefined;
    statusRegion.textContent = "Sorry, filtering and sorting are unavailable right now.";
    return;
  }
  updateOptions(state, films);

  const searchTerm = normaliseForSearch(state.query);
  const matching = films.filter(
    (film) =>
      (!state.genre || film.genres.includes(state.genre)) &&
      (!state.decade || film.decades.includes(state.decade)) &&
      (!searchTerm || film.searchTitle.includes(searchTerm)),
  );
  const sorted = matching.sort(sorts[state.sort].compare);
  const pageCount = Math.max(1, Math.ceil(sorted.length / FILMS_PER_PAGE));
  const page = Math.min(state.page, pageCount);
  const shown = sorted.slice((page - 1) * FILMS_PER_PAGE, page * FILMS_PER_PAGE);

  if (shown.length) {
    grid.replaceChildren(...shown.map(createCard));
    showPagination(buildPagination({ ...state, page }, pageCount, shown.length));
  } else {
    const message = state.query ? `No movies match "${state.query}".` : "No movies match these filters.";
    grid.replaceChildren(element("p", "browse-empty", message));
    showPagination(noPagination);
  }
  statusRegion.textContent = describe(state, matching.length, page, pageCount);

  if (moveFocus) {
    controls.scrollIntoView({ block: "start" });
    grid.focus({ preventScroll: true });
  }
}

function go(state, { replace = false, moveFocus = false } = {}) {
  const leavesThisPage = pathFor(state) !== baseUrl;
  const returnsToFirstZolaPage = !needsScript(state) && zolaPagePath !== baseUrl;
  if (leavesThisPage || returnsToFirstZolaPage) {
    location.assign(urlFor(state));
    return;
  }
  history[replace ? "replaceState" : "pushState"](null, "", urlFor(state));
  render(state, moveFocus);
}

function currentControlsState() {
  return {
    genre: genreSelect.value,
    decade: decadeSelect.value,
    query: searchInput.value.trim(),
    sort: sortSelect.value,
    page: 1,
  };
}

function applySearch() {
  clearTimeout(searchTimer);
  const state = currentControlsState();
  const urlQuery = readUrlState().query;
  if (state.query === urlQuery) return;
  go(state, { replace: Boolean(urlQuery) });
}

searchInput.addEventListener("input", () => {
  clearTimeout(searchTimer);
  searchTimer = setTimeout(applySearch, SEARCH_DELAY_MS);
});

searchForm.addEventListener("submit", (event) => {
  event.preventDefault();
  applySearch();
});

for (const select of [genreSelect, decadeSelect, sortSelect]) {
  select.addEventListener("change", () => go(currentControlsState(), { moveFocus: true }));
}

document.addEventListener("click", (event) => {
  const link = event.target.closest("[data-browse-pagination] a[data-page]");
  if (!link || event.metaKey || event.ctrlKey || event.shiftKey) return;
  event.preventDefault();
  history.pushState(null, "", link.href);
  render(readUrlState(), true);
});

window.addEventListener("popstate", () => render(readUrlState(), false));

controls.hidden = false;

const initialState = readUrlState();
if (needsScript(initialState)) render(initialState, false);
