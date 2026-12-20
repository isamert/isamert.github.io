// * State

let MOVIES = [];
let FILTER = {};
let SORT = null;
let SEARCH = "";
let CURRENT = null;

// * Constants

const SEARCH_FIELDS = [
  "item",
  "plot",
  "actors",
  "directors",
  "genres",
  "countries",
  "tags",
];
const SORTERS = {
  "isamert's rating": "rating",
  IMDb: "imdb_rating",
  Metascore: "metascore",
  "Added on": "created_at",
  Runtime: "runtime",
  Year: "year",
};

const FILTER_TYPES = [
  ["Genre", "genres"],
  ["Director", "directors"],
  ["Actor", "actors"],
  ["Status", "todo"],
  ["Country", "countries"],
  ["Tag", "tags"],
];

async function init() {
  await loadGlobals();
  draw(FILTER, SORT, MOVIES, { scrollToCurrent: true });
}

async function loadGlobals() {
  const params = new URLSearchParams(window.location.search);

  CURRENT = params.get("id");
  SEARCH = params.get("q") ?? "";
  FILTER = Object.fromEntries(FILTER_TYPES.map(x => [x[1], params.getAll(x[1])]))
  MOVIES = await fetch("assets/watchlist.json").then((response) => response.json());
  SORT = params.get("sort") ?? "rating";
}

// * JS Utils

function isString(x) {
  return typeof x === "string";
}

function isFunction(x) {
  return typeof x === "function";
}

function isEmpty(x) {
  return x == null || x.length == 0;
}

// * Movie utils

function getMovieId(movie) {
  return movie.id ?? movie.imdb_id ?? "";
}

// * UI utils

function withDebounce(callback, delay) {
  let timeoutId;

  return function () {
    clearTimeout(timeoutId);

    timeoutId = setTimeout(() => {
      callback.apply(this, arguments);
    }, delay);
  };
}

// * UI Kit

function container(items, clazz) {
  const el = div(null, clazz);
  items?.forEach((x) => {
    el.appendChild(
      (() => {
        if (isString(x)) {
          return div(x);
        } else if (Array.isArray(x)) {
          return container(x);
        } else if (x == null) {
          return div("");
        } else {
          return x;
        }
      })(),
    );
  });
  return el;
}

function div(text, clazz) {
  return el("div", text, clazz);
}

function h2(text, clazz) {
  return el("h2", text, clazz);
}

function a(text, href, clazz) {
  const x = el("a", text, clazz);
  if (isFunction(href)) {
    x.href = "#";
    x.addEventListener("click", function (e) {
      e.preventDefault();
      href();
    });
  } else {
    x.href = href;
  }
  return x;
}

function select(options, clazz) {
  const x = el("select", null, clazz);
  options.forEach((it) => x.add(isString(it) ? option(it) : it));
  return x;
}

function option(text, clazz) {
  const x = el("option", null, clazz);
  x.text = text;
  return x;
}

function img(src, clazz) {
  const x = el("img", null, clazz);
  x.src = src;
  return x;
}

function input(type, clazz) {
  const x = el("input", null, clazz);
  x.type = type;
  return x;
}

function button(text, onClick) {
  return el("button", text, {
    clazz: "filter-button",
    onclick: onClick,
  });
}

function el(type, text, clazz) {
  const x = document.createElement(type);
  if (text) {
    x.innerText = text;
  }
  if (clazz && isString(clazz)) {
    clazz.split(" ").forEach((c) => x.classList.add(c));
  } else if (clazz) {
    Object.entries(clazz).forEach((p) => {
      const [key, val] = p;
      if (key === "clazz") {
        val.split(" ").forEach((c) => x.classList.add(c));
      } else if (key.startsWith("on")) {
        const shouldPrevent = !key.endsWith("!");
        let event = key.substring(2);
        if (!shouldPrevent) {
          event = event.slice(0, -1);
        }
        x.addEventListener(event, function (e) {
          if (shouldPrevent) {
            e.preventDefault();
          }
          val(e);
        });
      } else {
        x[key] = val;
      }
    });
  }
  return x;
}

function getRatingGlyph(rating) {
  if (rating <= 5) {
    return "☆";
  } else if (rating <= 7) {
    return "◐";
  }
  return "★";
}

// * Main UI

function drawProp(name, prop) {
  return a(prop, () => {
    draw(updateFilter({ [name]: prop }), SORT, MOVIES, { scrollToCurrent: true });
  }, {
    clazz: FILTER[name]?.includes(prop) ? "selected-prop" : "normal-prop",
  });
}

function drawProps(name, props) {
  const list = el("span");
  props.forEach((prop, index) => {
    if (index) list.append(", ");
    list.append(drawProp(name, prop));
  });
  return list;
}

function drawFilters(filters, sortBy) {
  const root = container([], "filters-container");

  const activeFilters = container([], "active-filters");
  Object.entries(filters).forEach(([filter, values]) => {
    if (values.length > 0) {
      values.forEach((val) => {
        activeFilters.appendChild(
          container([
            div(val, "filter-tag-text"),
            div("×", {
              clazz: "filter-tag-remove",
              onclick: () =>
                draw(updateFilter({ [filter]: val }), SORT, MOVIES),
            }),
          ], "filter-tag"),
        );
      });
    }
  });

  const filterButtons = container(
    FILTER_TYPES.map((filter) =>
      button(filter[0], () => showFilterModal(filter[1]))
    ),
    "filter-buttons",
  );

  const sortCombo = select(Object.keys(SORTERS), {
    "onchange": (e) => {
      draw(FILTER, updateSort(SORTERS[e.target.value]), MOVIES);
    },
  });
  sortCombo.selectedIndex = Object.values(SORTERS).findIndex((x) =>
    x === sortBy
  );

  const sortContainer = container([
    div("⇅", "sort-glyph"),
    sortCombo,
  ], "sort-container");

  const searchBox = input("text", {
    placeholder: "Search titles, plots, cast, genres…",
    id: "search",
    clazz: "search",
    value: SEARCH,
    oninput: withDebounce((e) => {
      const lastCursorPos = searchBox.selectionStart;
      updateSearch(e.target.value);
      draw(FILTER, SORT, MOVIES);
      const search = document.getElementById("search");
      search.focus({ preventScroll: true });
      search.setSelectionRange(lastCursorPos, lastCursorPos);
    }, 300),
  });

  root.append(
    container([filterButtons, sortContainer, searchBox], "filter-header"),
    activeFilters.children.length > 0 ? activeFilters : div(""),
  );

  return root;
}

function showFilterModal(filterType) {
  const items = [
    ...new Set(MOVIES.flatMap((movie) => {
      const x = movie[filterType];
      return Array.isArray(x) ? x : [x];
    })),
  ].filter((x) => x != null).sort();

  const modal = container([], "modal");
  const modalContent = container([], "modal-content");

  const searchInput = input("text", {
    placeholder: `Search ${filterType}...`,
    clazz: "modal-search",
    oninput: withDebounce((e) => {
      const filtered = items.filter((x) =>
        x?.toLowerCase().includes(e.target.value.toLowerCase())
      );
      itemsContainer.innerHTML = "";
      itemsContainer.append(
        ...filtered.map((x) => createModalItem(filterType, x)),
      );
    }, 200),
  });

  const itemsContainer = container(
    items.map((x) => createModalItem(filterType, x)),
    "modal-items",
  );

  const closeBtn = div("×", {
    clazz: "modal-close",
    onclick: () => modal.remove(),
  });

  modalContent.append(
    closeBtn,
    h2(filterType.charAt(0).toUpperCase() + filterType.slice(1)),
    searchInput,
    itemsContainer,
  );

  modal.appendChild(modalContent);
  document.body.appendChild(modal);

  modal.addEventListener("click", (e) => {
    if (e.target === modal) modal.remove();
  });
}

function createModalItem(filterType, value) {
  const isSelected = FILTER[filterType]?.includes(value);
  return div(value, {
    clazz: isSelected ? "modal-item selected" : "modal-item",
    onclick: () => {
      draw(updateFilter({ [filterType]: value }), SORT, MOVIES);
      document.querySelector(".modal")?.remove();
    },
  });
}

function parseOrgDate(value) {
  const match = value?.match(/(\d{4})-(\d{2})-(\d{2})/);
  if (!match) return null;

  const [, year, month, day] = match;
  return new Date(Number(year), Number(month) - 1, Number(day));
}

function getTimelinePageSize() {
  return window.matchMedia("(max-width: 480px)").matches ? 3 : 6;
}

function drawTimeline(
  movies,
  visibleCount = getTimelinePageSize(),
  pageSize = getTimelinePageSize(),
) {
  const watched = movies
    .map((movie) => ({ movie, date: parseOrgDate(movie.closed || movie.watched) }))
    .filter(({ date }) => date != null)
    .toSorted((a, b) => b.date - a.date);

  if (watched.length === 0) return null;

  const count = Math.min(visibleCount, watched.length);
  const visible = watched.slice(0, count);
  const timeline = container([], "watch-timeline");
  const controls = container([
    count > pageSize
      ? el("button", "Show less ↑", {
        clazz: "timeline-toggle",
        onclick: () => timeline.replaceWith(drawTimeline(movies, pageSize, pageSize)),
      })
      : null,
    count < watched.length
      ? el("button", `Show more (${watched.length - count}) ↓`, {
        clazz: "timeline-toggle",
        onclick: () => timeline.replaceWith(
          drawTimeline(movies, count + pageSize, pageSize),
        ),
      })
      : null,
  ], "timeline-controls");

  timeline.append(
    container([
      div("recently watched", "timeline-title"),
      watched.length > pageSize ? controls : null,
    ], "timeline-header"),
    container(
      visible.map(({ movie, date }) =>
        container([
          div("", "timeline-dot"),
          div(date.toLocaleDateString(undefined, {
            month: "short",
            day: "numeric",
          }), "timeline-date"),
          div(movie.item, "timeline-movie"),
          movie.rating
            ? container([
              div(getRatingGlyph(movie.rating), "rating-glyph"),
              div(movie.rating),
            ], "timeline-rating")
            : null,
        ], {
          clazz: "timeline-item",
          onclick: () => openMovie(movie, { scroll: true }),
        })
      ),
      `timeline-items${count > pageSize ? " expanded" : ""}`,
    ),
  );

  return timeline;
}

function drawMoviePoster(movie) {
  const fallback = () => container([
    div("No poster", "placeholder-label"),
    div(movie.item, "placeholder-title"),
    movie.year ? div(movie.year, "placeholder-year") : null,
  ], "movie-poster-placeholder");

  if (!movie.image) return fallback();

  return img(movie.image, {
    clazz: "movie-poster-img",
    loading: "lazy",
    onerror: (event) => event.currentTarget.replaceWith(fallback()),
  });
}

function drawMovies(movies) {
  const movieRoot = container([], "movies-grid");

  const items = movies.map((movie, index) => container([
    drawMoviePoster(movie),
    movie.review
      ? div("❝…", {
        clazz: "movie-review-badge",
        title: "With review",
      }) : null,
    movie.rating
      ? container([
        div(getRatingGlyph(movie.rating), "rating-glyph"),
        div(movie.rating, "movie-rating-value"),
      ], "movie-rating-badge")
      : div(""),
  ], {
    clazz: "movie-card",
    id: getMovieId(movie),
    onclick: (e) => showMovieDetails(movie, e.currentTarget),
    style: `animation-delay: ${Math.min(index, 12) * 0.05}s`,
  }));

  movieRoot.append(...items);
  return movieRoot;
}

function positionMovieDetails(card, details) {
  details.remove();
  let last = card;
  const top = card.offsetTop;
  while (last.nextElementSibling?.offsetTop === top) {
    last = last.nextElementSibling;
  }
  details.style.setProperty("--poster-center", `${card.offsetLeft + card.offsetWidth / 2}px`);
  last.after(details);
}

window.addEventListener("resize", () => {
  const card = document.querySelector(".movie-card.is-open");
  if (card) {
    positionMovieDetails(card, document.querySelector(".movie-details"))
  };
});

function openMovie(movie, { scroll = false } = {}) {
  if (!movie) {
    return;
  }

  const card = document.getElementById(getMovieId(movie));
  if (!card) {
    return;
  }

  if (!card.classList.contains("is-open")) {
    showMovieDetails(movie, card);
  }

  if (scroll) {
    card.scrollIntoView({ block: "start", behavior: "instant" });
  }
}

function showMovieDetails(movie, card) {
  const previous = document.querySelector(".movie-card.is-open");
  previous?.classList.remove("is-open");
  document.querySelector(".movie-details")?.remove();
  const id = previous === card ? null : getMovieId(movie);
  if (id !== CURRENT) {
    CURRENT = id;
    updateURLParam("id", CURRENT);
  }
  if (previous === card) {
    return
  };
  card.classList.add("is-open");

  const yearSuffix = movie.item.match(/\s+\((\d{4}(?:[–-]\d{0,4})?)\)$/);
  const title = yearSuffix ? movie.item.slice(0, yearSuffix.index) : movie.item;
  const year = yearSuffix?.[1] || movie.year;
  const facts = [
    year,
    /^\d+$/.test(movie.runtime) ? `${movie.runtime} min` : movie.runtime,
    !isEmpty(movie.genres) && drawProps("genres", movie.genres),
  ];
  const ratings = [
    movie.rating && `My rating ${movie.rating}/10`,
    movie.imdb_rating && `IMDb ${movie.imdb_rating}/10`,
    movie.metascore && `Metascore ${movie.metascore}/100`,
  ];
  const added = prettyDate(movie.created_at);
  const watched = prettyDate(movie.closed || movie.watched);
  const dates = [added && `Added ${added}`, watched && `Watched ${watched}`];

  const panel = container([
    h2(title),
    detailLine(facts),
    detailLine(ratings),
    div(movie.plot || "No plot available", "detail-plot"),
    !isEmpty(movie.directors)
      ? container([
        div(movie.directors.length === 1 ? "Director" : "Directors", "detail-label"),
        drawProps("directors", movie.directors),
      ], "detail-row")
      : null,
    !isEmpty(movie.actors)
      ? container([div("Cast", "detail-label"), drawProps("actors", movie.actors)], "detail-row")
      : null,
    detailLine(dates),
  ], "detail-panel");

  if (movie.review) {
    const review = el("article");
    review.append(el("hr"), div(null, {
      clazz: "detail-review",
      innerHTML: movie.review,
    }));
    panel.append(review);
  }

  const details = container([container([panel], "detail-reveal")], "movie-details");
  positionMovieDetails(card, details);
}

function detailLine(items) {
  const line = div(null, "detail-meta");
  items.filter(Boolean).forEach((item, index) => {
    if (index) line.append(" · ");
    line.append(isString(item) ? el("span", item, "detail-value") : item);
  });
  return line;
}

function prettyDate(value) {
  return parseOrgDate(value)?.toLocaleDateString("en-GB", {
    day: "numeric", month: "short", year: "numeric",
  });
}

function matchesSearch(movie, query) {
  const terms = query.toLocaleLowerCase().trim().split(/\s+/).filter(Boolean);
  if (terms.length === 0) return true;

  const haystack = SEARCH_FIELDS
    .flatMap((field) => movie[field] ?? [])
    .join(" ")
    .toLocaleLowerCase();

  return terms.every((term) => haystack.includes(term));
}

function draw(filters, sortBy, movies, { scrollToCurrent = false } = {}) {
  const root = document.getElementById("movie-list");
  root.innerHTML = "";

  const filteredMovies = movies.filter((movie) =>
    matchesSearch(movie, SEARCH) &&
    Object.entries(filters ?? {}).every(([key, values]) =>
      values.every((value) => (movie[key] ?? []).includes(value))
    )
  );
  const filteredAndSortedMovies = filteredMovies
    .toSorted((a, b) => {
      if (sortBy) {
        if (a[sortBy] && b[sortBy]) {
          const x = a[sortBy];
          const y = b[sortBy];
          if (isFinite(x) && isFinite(y)) {
            return y - x;
          } else if (x < y) {
            return 1;
          } else if (x > y) {
            return -1;
          }
          return 0;
        } else if (b[sortBy]) {
          return 1;
        } else {
          return -1;
        }
      }
    });

  root.appendChild(drawFilters(filters, sortBy));
  const timeline = drawTimeline(filteredMovies);
  if (timeline) root.appendChild(timeline);
  root.appendChild(drawMovies(filteredAndSortedMovies));

  if (CURRENT) {
    const movie = filteredAndSortedMovies.find((x) => getMovieId(x) === CURRENT || x.imdb_id === CURRENT);
    openMovie(movie, { scroll: scrollToCurrent });
  }
}

// * URL stuff

function updateURLParam(key, val, replace = false) {
  const href = new URL(window.location.href);
  href.searchParams.delete(key);
  if (val) {
    if (Array.isArray(val)) {
      val.forEach((v) => href.searchParams.append(key, v));
    } else {
      href.searchParams.set(key, val);
    }
  }
  window.history[replace ? "replaceState" : "pushState"]({}, "", href);
}

function updateSearch(query) {
  SEARCH = query;
  updateURLParam("q", SEARCH, true);
}

function updateFilter(opts) {
  Object.entries(opts ?? {}).forEach((entry) => {
    const [key, val] = entry;
    const current = FILTER[key];
    const newVal = [
      ...new Set([
        ...(FILTER[key] ?? []).filter((x) => x !== val),
        ...(current?.includes(val) ? [] : [val]),
      ]),
    ];
    if (newVal != null && (!Array.isArray(newVal) || newVal.length > 0)) {
      FILTER[key] = newVal;
    } else {
      delete FILTER[key];
    }

    updateURLParam(key, FILTER[key]);
  });

  return FILTER;
}

function updateSort(sortBy) {
  SORT = sortBy;
  updateURLParam("sort", SORT);
  return SORT;
}

// * Style

const style = el("style");
style.innerHTML = `
:root {
  --color-primary: var(--accent);
  --color-primary-hover: var(--link-hover);
  --color-primary-light: rgb(var(--accent-rgb) / 0.12);
  --color-primary-muted: rgb(var(--accent-rgb) / 0.18);

  --color-text: var(--bright);
  --color-text-secondary: var(--text);
  --color-text-muted: var(--subtle);
  --color-text-faint: var(--muted);

  --color-bg: var(--bg);
  --color-bg-subtle: rgb(var(--accent-rgb) / 0.055);
  --color-bg-muted: var(--rule);
  --color-bg-overlay: var(--bg);

  --color-border: var(--rule);
  --color-border-input: var(--muted);

  --color-success: var(--syntax-addition);
  --color-warning: var(--syntax-variable);
  --color-info: var(--syntax-number);

  /* Spacing */
  --space-xs: 4px;
  --space-sm: 8px;
  --space-md: 12px;
  --space-lg: 16px;
  --space-xl: 20px;
  --space-2xl: 24px;

  /* Typography */
  --text-xs: 0.75rem;
  --text-sm: 0.8125rem;
  --text-base: 0.875rem;
  --text-lg: 1.125rem;
  --text-xl: 1.25rem;
  --text-2xl: 1.5rem;

  --font-normal: 400;
  --font-medium: 500;
  --font-semibold: 600;

  --leading-tight: 1.3;
  --leading-normal: 1.5;
  --leading-relaxed: 1.6;

  /* Borders */
  --radius-sm: 4px;
  --radius-md: 6px;
  --radius-lg: 8px;

  /* Shadows */
  --shadow-sm: 0 1px 2px rgb(var(--accent-rgb) / 0.08);
  --shadow-md: 0 1px 3px rgb(var(--accent-rgb) / 0.14), 0 1px 2px rgb(var(--accent-rgb) / 0.08);
  --shadow-lg: 0 4px 12px rgb(var(--accent-rgb) / 0.16);
  --shadow-xl: 0 10px 20px rgb(var(--accent-rgb) / 0.2);

  /* Transitions */
  --transition-fast: 150ms ease;
  --transition-base: 200ms ease;

  /* Layout */
  --card-min-width: 180px;
  --modal-width: 480px;
  --modal-width-lg: 800px;
  --poster-width: 260px;
}

/* ========================================
   Base Layout
   ======================================== */
section:has(#movie-list) {
  max-width: 100%;
}

#movie-list {
  padding: var(--space-2xl);
  margin: 0;
}

/* ========================================
   Filters
   ======================================== */
.filters-container {
  position: relative;
  padding: var(--space-lg);
  margin-bottom: var(--space-xl);
  background:
    linear-gradient(
      90deg,
      transparent,
      rgb(var(--accent-rgb) / 0.055) 18%,
      rgb(var(--accent-rgb) / 0.025) 52%,
      rgb(var(--coral-rgb) / 0.035) 82%,
      transparent
    );
  border: 0;
  border-radius: 0;
  box-shadow: 0 8px 30px rgb(var(--accent-rgb) / 0.04);
}

.filters-container::before,
.filters-container::after {
  content: "";
  position: absolute;
  right: -8rem;
  left: -8rem;
  height: 1px;
  pointer-events: none;
}

.filters-container::before {
  top: 0;
  background: linear-gradient(
    90deg,
    transparent,
    rgb(var(--accent-rgb) / 0.65) 22%,
    rgb(var(--accent-rgb) / 0.22) 72%,
    transparent
  );
}

.filters-container::after {
  bottom: 0;
  background: linear-gradient(
    90deg,
    transparent,
    rgb(var(--coral-rgb) / 0.18) 28%,
    rgb(var(--coral-rgb) / 0.55) 78%,
    transparent
  );
}

.filter-header {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--space-md);
}

.filter-header > .search {
  flex: 1 1 16rem;
  min-width: 0;
  box-sizing: border-box;
  margin-bottom: 0;
}

.filter-buttons {
  display: flex;
  flex: 1 1 auto;
  flex-wrap: nowrap;
  justify-content: space-between;
  gap: var(--space-xs);
  min-width: 0;
}

.filter-button {
  position: relative;
  padding: 7px 9px;
  color: var(--text);
  background: rgb(var(--accent-rgb) / 0.055);
  border: 1px solid rgb(var(--accent-rgb) / 0.32);
  border-radius: var(--radius-md);
  box-shadow: inset 0 0 10px rgb(var(--accent-rgb) / 0.035);
  font: var(--font-medium) var(--text-sm) var(--mono);
  letter-spacing: 0.02em;
  cursor: pointer;
  transition:
    color var(--transition-base),
    background var(--transition-base),
    border-color var(--transition-base),
    box-shadow var(--transition-base),
    transform var(--transition-fast);
}

.filter-button:hover {
  color: var(--bright);
  background: rgb(var(--accent-rgb) / 0.13);
  border-color: var(--accent);
  box-shadow:
    inset 0 0 12px rgb(var(--accent-rgb) / 0.08),
    0 0 10px rgb(var(--accent-rgb) / 0.16);
  transform: translateY(-1px);
}

.filter-button:active {
  transform: translateY(0);
}

.filter-button:focus-visible {
  outline: 2px solid var(--accent);
  outline-offset: 3px;
}

.sort-container {
  display: flex;
  flex-shrink: 0;
  align-items: center;
  gap: var(--space-xs);
}

.sort-container select {
  padding: var(--space-sm) var(--space-md);
  color: var(--color-text-secondary);
  background: var(--color-bg);
  border: 1px solid var(--color-border-input);
  border-radius: var(--radius-sm);
  color-scheme: dark;
  font: var(--font-normal) var(--text-sm) var(--mono);
  cursor: pointer;
  transition: border-color var(--transition-base);
}

.sort-container select:focus {
  outline: none;
  border-color: var(--color-primary);
}

/* Active Filters */
.active-filters {
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-sm);
  margin-top: var(--space-lg);
  padding-top: var(--space-lg);
  border-top: 1px solid var(--color-border);
}

.filter-tag {
  display: inline-flex;
  align-items: center;
  gap: var(--space-xs);
  padding: 6px 10px;
  color: var(--bright);
  background: rgb(var(--accent-rgb) / 0.14);
  border: 1px solid rgb(var(--accent-rgb) / 0.48);
  border-radius: var(--radius-md);
  box-shadow:
    inset 0 0 10px rgb(var(--accent-rgb) / 0.07),
    0 0 8px rgb(var(--accent-rgb) / 0.1);
  font: var(--font-medium) var(--text-xs) var(--mono);
}

.filter-tag-remove {
  font-size: var(--text-base);
  line-height: 1;
  opacity: 0.7;
  cursor: pointer;
  transition: opacity var(--transition-fast);
}

.filter-tag-remove:hover {
  opacity: 1;
}

/* ========================================
   Recently Watched Timeline
   ======================================== */
.watch-timeline {
  margin: 0 0 var(--space-2xl);
  padding: 0 var(--space-xs);
}

.timeline-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: var(--space-md);
}

.timeline-title {
  color: var(--subtle);
  font: var(--font-medium) var(--text-xs) var(--mono);
  letter-spacing: 0.09em;
  text-transform: uppercase;
}

.timeline-items {
  position: relative;
  display: grid;
  grid-template-columns: repeat(6, minmax(0, 1fr));
  gap: var(--space-md);
}

.timeline-controls {
  display: flex;
  align-items: center;
  gap: var(--space-xs);
}

.timeline-toggle {
  padding: 3px 7px;
  color: var(--muted);
  background: transparent;
  border: 0;
  font: var(--text-xs) var(--mono);
  cursor: pointer;
  transition: color var(--transition-fast), text-shadow var(--transition-fast);
}

.timeline-toggle:hover {
  color: var(--link-hover);
  text-shadow: 0 0 8px rgb(var(--accent-rgb) / 0.25);
}

.timeline-toggle:focus-visible {
  outline: 1px solid var(--accent);
  outline-offset: 2px;
}

.timeline-items::before {
  content: "";
  position: absolute;
  top: 5px;
  right: -8rem;
  left: -8rem;
  height: 1px;
  background: linear-gradient(90deg, var(--accent), var(--rule) 75%, transparent);
  opacity: 0.55;
}

.timeline-item {
  position: relative;
  min-width: 0;
  padding-top: var(--space-lg);
  cursor: pointer;
}

.timeline-items.expanded {
  row-gap: var(--space-xl);
}

.timeline-items.expanded::before {
  display: none;
}

.timeline-items.expanded .timeline-item {
  border-top: 1px solid rgb(var(--accent-rgb) / 0.2);
}

.timeline-items.expanded .timeline-dot {
  top: -5px;
}

.timeline-dot {
  position: absolute;
  top: 1px;
  left: 0;
  width: 9px;
  height: 9px;
  background: var(--bg);
  border: 2px solid var(--accent);
  border-radius: 50%;
  box-shadow: 0 0 7px rgb(var(--accent-rgb) / 0.32);
  transition: background var(--transition-fast), box-shadow var(--transition-fast);
}

.timeline-item:hover .timeline-dot {
  background: var(--accent);
  box-shadow: 0 0 10px rgb(var(--accent-rgb) / 0.55);
}

.timeline-date {
  margin-bottom: 3px;
  color: var(--muted);
  font: var(--text-xs) var(--mono);
}

.timeline-movie {
  overflow: hidden;
  color: var(--text);
  font-size: var(--text-sm);
  font-weight: var(--font-medium);
  line-height: var(--leading-tight);
  text-overflow: ellipsis;
  white-space: nowrap;
  transition: color var(--transition-fast);
}

.timeline-item:hover .timeline-movie {
  color: var(--link-hover);
}

.timeline-rating {
  display: flex;
  align-items: center;
  gap: 4px;
  margin-top: 4px;
  color: var(--subtle);
  font: var(--text-xs) var(--mono);
}

.timeline-rating .rating-glyph {
  color: var(--coral);
  font-size: 0.7rem;
}

/* ========================================
   Movie Count
   ======================================== */
.movie-count {
  margin-bottom: var(--space-lg);
  color: var(--color-text-muted);
  font-size: var(--text-sm);
  font-weight: var(--font-medium);
  text-align: center;
}

/* ========================================
   Movies Grid
   ======================================== */
.movies-grid {
  position: relative;
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(var(--card-min-width), 1fr));
  column-gap: var(--space-2xl);
  --row-gap: var(--space-xl);
  margin-bottom: calc(-1 * var(--row-gap));
}

/* Keep row spacing on the items so the accordion can start at zero height. */
.movies-grid > * {
  margin-bottom: var(--row-gap);
}

/* ========================================
   Movie Card
   ======================================== */
.movie-card {
  position: relative;
  aspect-ratio: 2 / 3;
  background: var(--color-bg-muted);
  border: 1px solid rgb(var(--accent-rgb) / 0.13);
  border-radius: var(--radius-md);
  box-shadow:
    var(--shadow-md),
    inset 0 1px rgb(var(--accent-rgb) / 0.08);
  overflow: hidden;
  cursor: pointer;
  opacity: 0;
  animation: movie-card-enter 420ms ease forwards;
  transition:
    border-color var(--transition-base),
    transform var(--transition-base),
    box-shadow var(--transition-base);
}

.movie-card:hover {
  border-color: rgb(var(--accent-rgb) / 0.48);
  transform: translateY(-4px);
  box-shadow:
    var(--shadow-xl),
    0 0 18px rgb(var(--accent-rgb) / 0.13),
    0 8px 24px rgb(var(--coral-rgb) / 0.055);
}

@keyframes movie-card-enter {
  from {
    opacity: 0;
    transform: translateY(10px);
  }

  to {
    opacity: 1;
    transform: translateY(0);
  }
}

.movie-poster-img {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.movie-poster-placeholder {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  width: 100%;
  height: 100%;
  padding: var(--space-xl);
  text-align: center;
  background:
    radial-gradient(circle at 25% 20%, rgb(var(--accent-rgb) / 0.12), transparent 38%),
    radial-gradient(circle at 80% 85%, rgb(var(--coral-rgb) / 0.07), transparent 42%),
    var(--bg);
}

.placeholder-label {
  margin-bottom: var(--space-md);
  color: var(--muted);
  font: var(--text-xs) var(--mono);
  letter-spacing: 0.1em;
  text-transform: uppercase;
}

.placeholder-title {
  color: var(--bright);
  font: var(--font-semibold) var(--text-base) var(--mono);
  line-height: var(--leading-tight);
}

.placeholder-year {
  margin-top: var(--space-sm);
  color: var(--subtle);
  font: var(--text-xs) var(--mono);
}

.movie-review-badge,
.movie-rating-badge {
  position: absolute;
  right: var(--space-sm);
  bottom: var(--space-sm);
  display: flex;
  align-items: center;
  gap: 5px;
  padding: 5px 8px;
  color: var(--bright);
  background: color-mix(in srgb, var(--bg) 76%, transparent);
  border: 1px solid rgb(var(--accent-rgb) / 0.3);
  border-radius: var(--radius-md);
  box-shadow: 0 2px 8px color-mix(in srgb, var(--bg) 55%, transparent);
  font-family: var(--mono);
  font-size: var(--text-xs);
  font-weight: var(--font-medium);
  line-height: 1;
  backdrop-filter: blur(5px);
}

.movie-rating-badge .rating-glyph {
  color: var(--coral);
  font-size: 0.9rem;
  line-height: 1;
  opacity: 1;
}

.movie-rating-value {
  opacity: 0.92;
}

.movie-review-badge {
  left: var(--space-sm);
  right: auto;
  padding: 5px 7px;
  color: var(--bright);
  font-family: Georgia, serif;
  font-size: 1.2rem;
  opacity: 0.75;
  transition:
    opacity var(--transition-base),
    border-color var(--transition-base);
}

/* ========================================
   Inline Movie Details
   ======================================== */

.movie-details {
  grid-column: 1 / -1;
}

.movie-card.is-open {
  scroll-margin-top: var(--space-2xl);
  border-color: var(--accent);
  box-shadow: 0 0 0 2px var(--color-primary-muted), var(--shadow-xl);
}

.movie-details {
  position: relative;
  display: grid;
  grid-template-rows: 1fr;
  min-width: 0;
}

.detail-reveal {
  min-height: 0;
  overflow: hidden;
}

.detail-panel {
  padding: var(--space-2xl);
  color: var(--text);
  background:
    radial-gradient(ellipse 280px 140px at var(--poster-center) 0,
      var(--color-primary-light), transparent),
    var(--color-bg-subtle);
  border: 1px solid var(--color-primary-muted);
  border-top-color: var(--accent);
  border-radius: var(--radius-lg);
  font-size: var(--text-base);
  line-height: var(--leading-relaxed);
  overflow-wrap: anywhere;
}

.movie-details::before {
  content: "";
  position: absolute;
  bottom: 100%;
  left: var(--poster-center);
  transform: translateX(-50%);
  border: 9px solid transparent;
  border-top: 0;
  border-bottom-color: var(--accent);
}

.movie-details h2 {
  margin: 0;
  color: var(--bright);
  font: var(--font-semibold) var(--text-2xl)/var(--leading-tight) var(--mono);
}

.detail-meta,
.detail-row {
  margin-top: var(--space-xs);
  color: var(--subtle);
  font: var(--text-xs)/var(--leading-normal) var(--mono);
}

.detail-panel > div:empty {
  display: none;
}

.detail-meta > .detail-value {
  white-space: nowrap;
}

.detail-row {
  display: grid;
  grid-template-columns: 10ch minmax(0, 1fr);
}

.detail-label {
  color: var(--text);
}

.movie-details a {
  padding: 0;
  border-radius: var(--radius-sm);
}

.movie-details .normal-prop {
  color: inherit;
  border: 0;
}

.movie-details .normal-prop:hover,
.movie-details .normal-prop:focus-visible {
  color: var(--accent);
  text-decoration: underline;
}

.movie-details article hr {
  margin: var(--space-2xl) 0;
  background: linear-gradient(90deg,
    transparent,
    var(--color-primary-muted) calc(50% - 1.2em),
    transparent calc(50% - 1.2em) calc(50% + 1.2em),
    var(--color-primary-muted) calc(50% + 1.2em),
    transparent);
}

.movie-details article hr::after {
  background: transparent;
}

.detail-plot,
.detail-review {
  max-width: 75ch;
  margin: var(--space-md) 0;
  font-size: 1rem;
}

.detail-review {
  margin-bottom: 0;
  color: var(--bright);
}

.detail-review p {
  margin: 0;
}

.detail-review p + p {
  margin-top: var(--space-md);
}

/* ========================================
   Modal Base
   ======================================== */
.modal {
  position: fixed;
  inset: 0;
  z-index: 1000;
  display: flex;
  align-items: center;
  justify-content: center;
  background: color-mix(in srgb, var(--bg) 72%, transparent);
  backdrop-filter: blur(5px);
}

.modal-content {
  position: relative;
  width: 90%;
  max-width: var(--modal-width);
  max-height: 60vh;
  padding: var(--space-2xl);
  background:
    radial-gradient(circle at 8% 0%, rgb(var(--accent-rgb) / 0.11), transparent 34%),
    radial-gradient(circle at 92% 100%, rgb(var(--coral-rgb) / 0.065), transparent 36%),
    color-mix(in srgb, var(--bg) 88%, var(--rule));
  border: 1px solid rgb(var(--accent-rgb) / 0.2);
  border-top-color: rgb(var(--accent-rgb) / 0.58);
  border-bottom-color: rgb(var(--coral-rgb) / 0.42);
  border-radius: var(--radius-lg);
  box-shadow:
    0 24px 70px color-mix(in srgb, var(--bg) 76%, transparent),
    0 0 30px rgb(var(--accent-rgb) / 0.13),
    inset 0 1px rgb(var(--accent-rgb) / 0.08);
  overflow-y: auto;
  overflow-x: hidden;
}

.modal-close {
  position: absolute;
  top: var(--space-md);
  right: var(--space-md);
  z-index: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 44px;
  height: 44px;
  color: var(--subtle);
  background: rgb(var(--accent-rgb) / 0.055);
  border: 1px solid rgb(var(--accent-rgb) / 0.18);
  border-radius: 50%;
  font-size: 2.25rem;
  line-height: 1;
  cursor: pointer;
  transition: color var(--transition-fast), transform var(--transition-fast);
}

.modal-close:hover {
  color: var(--link-hover);
  background: rgb(var(--accent-rgb) / 0.13);
  border-color: rgb(var(--accent-rgb) / 0.48);
  box-shadow: 0 0 12px rgb(var(--accent-rgb) / 0.18);
  transform: scale(1.08);
}

.modal-content h2 {
  margin: 0 0 var(--space-xl);
  color: var(--bright);
  font: var(--font-semibold) var(--text-lg) var(--mono);
  letter-spacing: -0.02em;
  text-shadow: 0 0 12px rgb(var(--accent-rgb) / 0.12);
  text-transform: capitalize;
}

.search {
  width: 100%;
  margin-bottom: var(--space-md);
  padding: 10px var(--space-md);
  color: var(--color-text);
  caret-color: var(--color-primary);
  background: var(--color-bg-subtle);
  border: 1px solid var(--color-border-input);
  border-radius: var(--radius-sm);
  font-size: var(--text-base);
  transition: border-color var(--transition-base), background var(--transition-base);
}

.modal-search {
  width: 95%;
  margin-bottom: var(--space-md);
  padding: 10px var(--space-md);
  color: var(--color-text);
  caret-color: var(--color-primary);
  background: var(--color-bg-subtle);
  border: 1px solid var(--color-border-input);
  border-radius: var(--radius-sm);
  font-size: var(--text-base);
  transition: border-color var(--transition-base), background var(--transition-base);
}

.modal-search::placeholder {
  color: var(--color-text-faint);
}

.modal-search:focus {
  outline: none;
  border-color: var(--color-primary);
  background: var(--color-bg);
}

.modal-items {
  display: flex;
  flex-direction: column;
  gap: var(--space-xs);
}

.modal-item {
  padding: 10px var(--space-md);
  border: 1px solid transparent;
  border-radius: var(--radius-sm);
  font-size: var(--text-base);
  cursor: pointer;
  transition: background var(--transition-fast);
}

.modal-item:hover {
  background: var(--color-bg-muted);
}

.modal-item.selected {
  color: var(--bright);
  background: rgb(var(--accent-rgb) / 0.14);
  border-color: rgb(var(--accent-rgb) / 0.48);
  box-shadow: inset 0 0 12px rgb(var(--accent-rgb) / 0.07);
}

/* ========================================
   Props & Tags
   ======================================== */

.normal-prop {
  padding: var(--space-xs) 10px;
  background: transparent;
  border: 1px solid transparent;
  color: var(--color-text-secondary);
}

.normal-prop:hover {
  color: var(--color-primary);
}

.selected-prop {
  color: var(--bright);
  background: rgb(var(--accent-rgb) / 0.14);
  border: 1px solid rgb(var(--accent-rgb) / 0.48);
  box-shadow: inset 0 0 10px rgb(var(--accent-rgb) / 0.07);
}

.selected-prop:hover {
  color: var(--link-hover);
  background: rgb(var(--accent-rgb) / 0.22);
  border-color: var(--accent);
  box-shadow: 0 0 8px rgb(var(--accent-rgb) / 0.14);
  text-decoration: none;
}

/* ========================================
   Scrollbar
   ======================================== */
::-webkit-scrollbar {
  width: 8px;
  height: 8px;
}

::-webkit-scrollbar-track {
  background: var(--color-bg-muted);
}

::-webkit-scrollbar-thumb {
  background: var(--rule);
  border-radius: var(--radius-sm);
}

::-webkit-scrollbar-thumb:hover {
  background: var(--muted);
}

@media (prefers-reduced-motion: reduce) {
  .movie-card {
    opacity: 1;
    animation: none;
  }
}

/* ========================================
   Responsive - Tablet
   ======================================== */
@media (max-width: 768px) {
  :root {
    --card-min-width: 140px;
    --poster-width: 100%;
  }

  #movie-list {
    padding: var(--space-lg);
  }

  .filter-header {
    flex-direction: column;
    align-items: stretch;
  }

  .filter-header > .search {
    flex: 0 0 auto;
    width: 100%;
  }

  .filter-buttons {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: var(--space-xs);
  }

  .filter-button {
    width: 100%;
  }

  .sort-container {
    width: 100%;
  }

  .sort-container select {
    flex: 1;
    min-width: 0;
  }

  .movies-grid {
    --row-gap: var(--space-md);
    column-gap: var(--space-md);
  }

  .detail-panel {
    padding: var(--space-lg);
  }

  .movie-details h2 {
    font-size: var(--text-xl);
  }
}

/* ========================================
   Responsive - Mobile
   ======================================== */
@media (max-width: 480px) {
  #movie-list {
    padding: var(--space-md);
  }

  .filters-container::before,
  .filters-container::after,
  .timeline-items::before {
    right: 0;
    left: 0;
  }

  .timeline-items {
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: var(--space-sm);
  }

  .filters-container {
    padding: var(--space-md);
  }

  .filter-header {
    flex-direction: column;
    align-items: stretch;
  }

  .filter-buttons {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .filter-buttons,
  .sort-container {
    justify-content: flex-start;
  }


  .modal-content {
    width: 95%;
    padding: var(--space-lg);
    border-radius: var(--radius-md);
  }
}
`;

void document.head.appendChild(style);

// * Main

void init();
