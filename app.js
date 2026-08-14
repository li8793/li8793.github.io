// 映集 · 页面逻辑（依赖 data.js + auth.js）

// ---------- 搜索 ----------
function toggleSearch() {
  const panel = document.getElementById("searchPanel");
  if (!panel) return;
  panel.classList.toggle("open");
  const input = document.getElementById("searchInput");
  if (panel.classList.contains("open") && input) input.focus();
}

function globalSearch() {
  const q = (document.getElementById("searchInput")?.value || "").trim().toLowerCase();
  const resultsEl = document.getElementById("searchResults");
  if (!resultsEl) return;

  if (!q) {
    resultsEl.innerHTML = "";
    resultsEl.style.display = "none";
    return;
  }

  const matched = MOVIES.filter(m =>
    m.title.toLowerCase().includes(q) ||
    m.original.toLowerCase().includes(q) ||
    m.director.toLowerCase().includes(q) ||
    m.genres.some(g => g.includes(q)) ||
    m.cast.some(c => c.toLowerCase().includes(q))
  );

  resultsEl.style.display = "block";
  if (!matched.length) {
    resultsEl.innerHTML = `<div class="empty"><h3>没有找到相关作品</h3><p>试试其他关键词</p></div>`;
    return;
  }
  resultsEl.innerHTML = `<div class="cards">${matched.map(cardHTML).join("")}</div>`;
}

function filterCards() {
  globalSearch();
  const q = (document.getElementById("searchInput")?.value || "").toLowerCase();
  if (!document.getElementById("searchResults")) {
    document.querySelectorAll(".card").forEach(c => {
      const text = (c.dataset.title || c.textContent).toLowerCase();
      c.style.display = text.includes(q) ? "" : "none";
    });
  }
}

// ---------- 卡片 ----------
function cardHTML(m) {
  const fav = isFavorite(m.id);
  const watched = isWatched(m.id);
  const myRate = getRating(m.id);
  return `
    <a class="card" href="movie.html?id=${m.id}" data-title="${m.title} ${m.original} ${m.genres.join(" ")}">
      <div class="cover ${m.poster}">
        <span>${m.year}${watched ? " · 已看" : ""}</span>
        <button class="fav-toggle ${fav ? "active" : ""}" data-fav-id="${m.id}" onclick="toggleFavorite('${m.id}', event)">${fav ? "♥" : "♡"}</button>
        <strong>${m.original.replace(/ /g, "<br>")}</strong>
      </div>
      <div class="meta">
        <h3>${m.title}</h3>
        <p>${m.genres.join(" · ")} · ${m.runtime} min</p>
        <small>★ ${m.rating}${myRate ? " · 我的 " + myRate + " 星" : ""}</small>
      </div>
    </a>`;
}

// ---------- 排序 ----------
function sortCards(type, btn) {
  document.querySelectorAll(".chip").forEach(x => x.classList.remove("active"));
  if (btn) btn.classList.add("active");
  const box = document.getElementById("popularCards");
  if (!box) return;

  let list = [...MOVIES];
  if (type === "year") list.sort((a, b) => b.year - a.year);
  else if (type === "rating") list.sort((a, b) => b.rating - a.rating);
  else list.sort((a, b) => b.rating * 10 + b.year / 1000 - (a.rating * 10 + a.year / 1000));

  box.innerHTML = list.map(cardHTML).join("");
}

// ---------- 分类 ----------
function getGenreFromURL() {
  return new URLSearchParams(location.search).get("genre") || "";
}

function renderGenrePage() {
  const genre = getGenreFromURL();
  const grid = document.getElementById("genreMovies");
  if (!grid || !genre) return;

  const matched = MOVIES.filter(m => m.genres.includes(genre));
  const titleEl = document.getElementById("genreTitle");
  const descEl = document.getElementById("genreDesc");
  if (titleEl) titleEl.textContent = genre;
  if (descEl) descEl.textContent = `共 ${matched.length} 部作品`;
  grid.innerHTML = matched.length
    ? matched.map(cardHTML).join("")
    : `<div class="empty"><h3>暂无该类型作品</h3></div>`;
}

function renderCategoriesList() {
  const grid = document.getElementById("categoriesList");
  if (!grid) return;
  const genre = getGenreFromURL();

  if (genre) {
    document.getElementById("categoriesListWrap")?.style.setProperty("display", "none");
    document.getElementById("genreMoviesWrap")?.style.setProperty("display", "block");
    renderGenrePage();
    return;
  }

  grid.innerHTML = GENRES.filter(g => g.count > 0).map((g, i) => `
    <a href="categories.html?genre=${encodeURIComponent(g.name)}" class="genre">
      <span>${String(i + 1).padStart(2, "0")}</span>
      <h2>${g.name}</h2>
      <p>${g.en}</p>
      <span class="count">${g.count} 部</span>
      <b>→</b>
    </a>`).join("");
}

// ---------- 片单页 ----------
function renderFavoritesPage() {
  const grid = document.getElementById("favoritesGrid");
  if (!grid) return;
  const favs = getFavorites();
  const list = MOVIES.filter(m => favs.includes(m.id));
  if (!list.length) {
    grid.innerHTML = `
      <div class="empty">
        <h3>片单还是空的</h3>
        <p>浏览电影时点击 ♡ 即可加入收藏${typeof isCloudEnabled === "function" && isCloudEnabled() && !isLoggedIn() ? "；登录后可云同步" : ""}</p>
        <a class="primary" href="popular.html">去发现好电影</a>
      </div>`;
    return;
  }
  grid.innerHTML = `<div class="cards large">${list.map(cardHTML).join("")}</div>`;
}

// ---------- 详情页 ----------
function renderDetailPage() {
  const id = new URLSearchParams(location.search).get("id");
  const m = MOVIES.find(x => x.id === id);
  const container = document.getElementById("movieDetail");
  if (!container) return;

  if (!m) {
    container.innerHTML = `<div class="empty"><h3>未找到该作品</h3><a class="primary" href="index.html">返回首页</a></div>`;
    return;
  }

  document.title = `${m.title} · 映集`;
  const fav = isFavorite(m.id);
  const watched = isWatched(m.id);

  container.innerHTML = `
    <div class="detail-poster ${m.poster}">
      <span>${m.year}</span>
      <strong>${m.original.replace(/ /g, "<br>")}</strong>
    </div>
    <div class="detail-info">
      <h1>${m.title}</h1>
      <p class="original">${m.original}</p>
      <div class="detail-meta">
        <span class="rating">★ ${m.rating}</span>
        <span>${m.year}</span>
        <span>${m.runtime} 分钟</span>
      </div>
      <div class="detail-tags">
        ${m.genres.map(g => `<a class="tag" href="categories.html?genre=${encodeURIComponent(g)}">${g}</a>`).join("")}
      </div>
      <p class="detail-summary">${m.summary}</p>
      ${m.quote ? `<p class="detail-quote">「${m.quote}」</p>` : ""}

      <div class="user-actions-block">
        <div class="ua-label">我的评分</div>
        ${starsHTML(m.id)}
      </div>

      <div class="detail-actions">
        <button class="primary" data-fav-id="${m.id}" data-mode="text" onclick="toggleFavorite('${m.id}', event)">
          ${fav ? "♥ 已收藏" : "♡ 加入片单"}
        </button>
        <button class="secondary watched-btn ${watched ? "active" : ""}" data-watched="${m.id}" onclick="toggleWatched('${m.id}')">
          ${watched ? "✓ 已看过" : "○ 标记看过"}
        </button>
        <a class="secondary" href="popular.html">继续浏览</a>
      </div>

      <div class="detail-director"><strong>导演</strong>${m.director}</div>
      <div class="detail-cast"><strong>主演</strong>${m.cast.join("、")}</div>
    </div>`;
}

function refreshDetailUserState() {
  const id = new URLSearchParams(location.search).get("id");
  if (!id || !document.getElementById("movieDetail")) return;
  renderDetailPage();
}

function renderFeatured() {
  const box = document.getElementById("featuredCards");
  if (!box) return;
  const top = [...MOVIES].sort((a, b) => b.rating - a.rating).slice(0, 4);
  box.innerHTML = top.map(cardHTML).join("");
}

function renderPopular() {
  const box = document.getElementById("popularCards");
  if (!box) return;
  sortCards("popular", document.querySelector(".chip.active"));
}

document.addEventListener("keydown", e => {
  if (e.key === "Escape") {
    document.getElementById("searchPanel")?.classList.remove("open");
  }
});

document.addEventListener("DOMContentLoaded", async () => {
  if (typeof initAuth === "function") await initAuth();
  renderFeatured();
  renderPopular();
  renderCategoriesList();
  renderGenrePage();
  renderFavoritesPage();
  renderDetailPage();

  const input = document.getElementById("searchInput");
  if (input) {
    input.addEventListener("input", () => {
      if (document.getElementById("searchResults")) globalSearch();
      else filterCards();
    });
  }
});
