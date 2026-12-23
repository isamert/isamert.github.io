// * State

let MOVIES = [];
let FILTER = {};
let SORT = null;
let ASCENDING = false;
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
  watched: { label: "Watched on", getValue: getWatchedOn },
  rating: { label: "isamert's rating" },
  imdb_rating: { label: "IMDb" },
  metascore: { label: "Metascore" },
  created_at: { label: "Added on" },
  runtime: { label: "Runtime" },
  year: { label: "Year" },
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
  SORT = params.get("sort") ?? Object.keys(SORTERS)[0];
  ASCENDING = params.get("order") === "asc";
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

function getWatchedOn(movie) {
  return movie.closed || movie.watched;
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

  const sortOptions = Object.entries(SORTERS).map(([value, { label }]) =>
    option(label, { value })
  );
  const sortCombo = select(sortOptions, {
    onchange: (e) => {
      draw(FILTER, updateSort(e.target.value), MOVIES);
    },
  });
  sortCombo.value = sortBy;

  const sortDirection = button(ASCENDING ? "↑" : "↓", () => {
    ASCENDING = !ASCENDING;
    updateURLParam("order", ASCENDING ? "asc" : null);
    draw(FILTER, SORT, MOVIES);
  });
  sortDirection.title = ASCENDING ? "Sort descending" : "Sort ascending";
  sortDirection.setAttribute("aria-label", sortDirection.title);

  const sortContainer = container([
    sortCombo,
    sortDirection,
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
    .map((movie) => ({ movie, date: parseOrgDate(getWatchedOn(movie)) }))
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
        div(Math.round(movie.rating * 2) / 2, "movie-rating-value"),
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
  const watched = prettyDate(getWatchedOn(movie));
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
  const sortValue = SORTERS[sortBy]?.getValue ?? ((movie) => movie[sortBy]);
  const filteredAndSortedMovies = filteredMovies
    .toSorted((a, b) => {
      const x = sortValue(a);
      const y = sortValue(b);
      if (isEmpty(x)) {
        return isEmpty(y) ? 0 : 1
      };
      if (isEmpty(y)) {
        return -1
      };

      const direction = ASCENDING ? 1 : -1;
      if (isFinite(x) && isFinite(y)) {
        return direction * (x - y)
      };
      if (x < y) {
        return -direction
      };
      if (x > y) {
        return direction
      };
      return 0;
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

// * Main

void init();
