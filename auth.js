// 映集 · 认证与用户数据层
// 依赖：config.js、Supabase JS（CDN）

let supabase = null;
let currentUser = null;

// 本地缓存 key
const LS = {
  favorites: "yingji_favorites",
  ratings: "yingji_ratings",   // { movieId: score }
  watched: "yingji_watched",   // [movieId]
};

// ---------- 初始化 ----------
async function initAuth() {
  if (isCloudEnabled() && window.supabase) {
    supabase = window.supabase.createClient(CONFIG.SUPABASE_URL, CONFIG.SUPABASE_ANON_KEY);
    const { data: { session } } = await supabase.auth.getSession();
    currentUser = session?.user || null;

    supabase.auth.onAuthStateChange((_event, session) => {
      currentUser = session?.user || null;
      updateAuthUI();
      if (currentUser) {
        pullUserData().then(() => {
          updateFavBadge();
          // 详情页若已打开，刷新评分/看过状态
          if (typeof refreshDetailUserState === "function") refreshDetailUserState();
          if (typeof renderFavoritesPage === "function") renderFavoritesPage();
        });
      } else {
        updateFavBadge();
      }
    });

    if (currentUser) await pullUserData();
  } else {
    // 本地模式
    currentUser = null;
  }
  updateAuthUI();
  updateFavBadge();
}

function isLoggedIn() {
  return !!currentUser;
}

function requireLogin(msg) {
  if (isLoggedIn()) return true;
  if (!isCloudEnabled()) return true; // 本地模式不强制登录
  showToast(msg || "请先登录");
  setTimeout(() => { location.href = "login.html"; }, 600);
  return false;
}

// ---------- UI：导航栏登录状态 ----------
function updateAuthUI() {
  document.querySelectorAll("[data-auth-area]").forEach(el => {
    if (isLoggedIn()) {
      const name = currentUser.email || currentUser.phone || "已登录";
      const short = name.length > 16 ? name.slice(0, 14) + "…" : name;
      el.innerHTML = `
        <span class="user-chip" title="${name}">${short}</span>
        <button class="login-btn outline" type="button" onclick="doLogout()">退出</button>
      `;
    } else {
      el.innerHTML = `<a class="login-btn" href="login.html">登录</a>`;
    }
  });
}

// ---------- 登录 / 注册 / 退出 ----------
async function signUpEmail(email, password) {
  if (!supabase) throw new Error("未配置云端，请先填写 config.js");
  const { data, error } = await supabase.auth.signUp({ email, password });
  if (error) throw error;
  return data;
}

async function signInEmail(email, password) {
  if (!supabase) throw new Error("未配置云端，请先填写 config.js");
  const { data, error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) throw error;
  return data;
}

async function signInPhone(phone) {
  if (!supabase) throw new Error("未配置云端");
  // 中国手机号补全 +86
  let p = phone.trim().replace(/\s/g, "");
  if (/^1\d{10}$/.test(p)) p = "+86" + p;
  if (!p.startsWith("+")) p = "+" + p;
  const { data, error } = await supabase.auth.signInWithOtp({ phone: p });
  if (error) throw error;
  return data;
}

async function verifyPhoneOtp(phone, token) {
  if (!supabase) throw new Error("未配置云端");
  let p = phone.trim().replace(/\s/g, "");
  if (/^1\d{10}$/.test(p)) p = "+86" + p;
  if (!p.startsWith("+")) p = "+" + p;
  const { data, error } = await supabase.auth.verifyOtp({ phone: p, token, type: "sms" });
  if (error) throw error;
  return data;
}

async function signInWeChat() {
  // 需在 Supabase 配置好自定义 OAuth / 第三方
  showToast("请先在微信开放平台与 Supabase 配置 OAuth，详见 SETUP.md");
}

async function doLogout() {
  if (supabase) await supabase.auth.signOut();
  currentUser = null;
  updateAuthUI();
  showToast("已退出登录");
  // 本地数据保留，不强制清空
}

// ---------- 本地读写 ----------
function localGetFavorites() {
  try { return JSON.parse(localStorage.getItem(LS.favorites) || "[]"); } catch { return []; }
}
function localSetFavorites(ids) {
  localStorage.setItem(LS.favorites, JSON.stringify(ids));
}
function localGetRatings() {
  try { return JSON.parse(localStorage.getItem(LS.ratings) || "{}"); } catch { return {}; }
}
function localSetRatings(obj) {
  localStorage.setItem(LS.ratings, JSON.stringify(obj));
}
function localGetWatched() {
  try { return JSON.parse(localStorage.getItem(LS.watched) || "[]"); } catch { return []; }
}
function localSetWatched(ids) {
  localStorage.setItem(LS.watched, JSON.stringify(ids));
}

// 内存缓存（登录后与云端同步）
let cache = {
  favorites: [],
  ratings: {},
  watched: [],
};

function loadCacheFromLocal() {
  cache.favorites = localGetFavorites();
  cache.ratings = localGetRatings();
  cache.watched = localGetWatched();
}

// ---------- 云端同步 ----------
async function pullUserData() {
  if (!supabase || !currentUser) {
    loadCacheFromLocal();
    return;
  }
  try {
    const uid = currentUser.id;
    const [favRes, rateRes, watchRes] = await Promise.all([
      supabase.from("favorites").select("movie_id").eq("user_id", uid),
      supabase.from("ratings").select("movie_id, score").eq("user_id", uid),
      supabase.from("watched").select("movie_id").eq("user_id", uid),
    ]);

    if (!favRes.error) {
      cache.favorites = (favRes.data || []).map(r => r.movie_id);
      localSetFavorites(cache.favorites);
    }
    if (!rateRes.error) {
      const obj = {};
      (rateRes.data || []).forEach(r => { obj[r.movie_id] = r.score; });
      cache.ratings = obj;
      localSetRatings(obj);
    }
    if (!watchRes.error) {
      cache.watched = (watchRes.data || []).map(r => r.movie_id);
      localSetWatched(cache.watched);
    }
  } catch (e) {
    console.warn("pullUserData failed", e);
    loadCacheFromLocal();
  }
}

// 首次登录：把本地数据推到云端（简单合并）
async function mergeLocalToCloud() {
  if (!supabase || !currentUser) return;
  const uid = currentUser.id;
  const localFav = localGetFavorites();
  const localRate = localGetRatings();
  const localWatch = localGetWatched();

  try {
    if (localFav.length) {
      await supabase.from("favorites").upsert(
        localFav.map(movie_id => ({ user_id: uid, movie_id })),
        { onConflict: "user_id,movie_id" }
      );
    }
    const rateRows = Object.entries(localRate).map(([movie_id, score]) => ({
      user_id: uid, movie_id, score
    }));
    if (rateRows.length) {
      await supabase.from("ratings").upsert(rateRows, { onConflict: "user_id,movie_id" });
    }
    if (localWatch.length) {
      await supabase.from("watched").upsert(
        localWatch.map(movie_id => ({ user_id: uid, movie_id })),
        { onConflict: "user_id,movie_id" }
      );
    }
    await pullUserData();
  } catch (e) {
    console.warn("mergeLocalToCloud", e);
  }
}

// ---------- 收藏 API ----------
function getFavorites() {
  return cache.favorites.length ? cache.favorites : localGetFavorites();
}

function isFavorite(id) {
  return getFavorites().includes(id);
}

async function toggleFavorite(id, e) {
  if (e) { e.preventDefault(); e.stopPropagation(); }
  if (isCloudEnabled() && !isLoggedIn()) {
    showToast("登录后可云同步片单");
    // 仍允许本地收藏
  }

  let favs = [...getFavorites()];
  const idx = favs.indexOf(id);
  const adding = idx < 0;

  if (adding) favs.push(id);
  else favs.splice(idx, 1);

  cache.favorites = favs;
  localSetFavorites(favs);
  updateFavBadge();
  syncFavButtons(id, adding);

  if (supabase && currentUser) {
    try {
      if (adding) {
        await supabase.from("favorites").upsert({ user_id: currentUser.id, movie_id: id });
      } else {
        await supabase.from("favorites").delete().eq("user_id", currentUser.id).eq("movie_id", id);
      }
    } catch (err) {
      console.warn(err);
      showToast("同步失败，已保存在本地");
      return;
    }
  }

  showToast(adding ? "已加入片单" : "已取消收藏");
  if (typeof renderFavoritesPage === "function") renderFavoritesPage();
}

function syncFavButtons(id, active) {
  document.querySelectorAll(`[data-fav-id="${id}"]`).forEach(btn => {
    btn.classList.toggle("active", active);
    if (btn.dataset.mode === "text") {
      btn.textContent = active ? "♥ 已收藏" : "♡ 加入片单";
    } else {
      btn.textContent = active ? "♥" : "♡";
    }
  });
}

function updateFavBadge() {
  const count = getFavorites().length;
  document.querySelectorAll(".fav-count").forEach(el => {
    el.textContent = count || "";
    el.dataset.count = count;
  });
}

// ---------- 评分 API（1-5） ----------
function getRating(movieId) {
  const r = cache.ratings[movieId] ?? localGetRatings()[movieId];
  return r || 0;
}

async function setRating(movieId, score) {
  score = Math.max(1, Math.min(5, parseInt(score, 10)));
  if (isCloudEnabled() && !isLoggedIn()) {
    showToast("登录后评分可云同步");
  }

  cache.ratings[movieId] = score;
  const all = localGetRatings();
  all[movieId] = score;
  localSetRatings(all);

  if (supabase && currentUser) {
    try {
      await supabase.from("ratings").upsert(
        { user_id: currentUser.id, movie_id: movieId, score, updated_at: new Date().toISOString() },
        { onConflict: "user_id,movie_id" }
      );
    } catch (e) {
      console.warn(e);
      showToast("评分已保存到本地");
      renderStars(movieId, score);
      return;
    }
  }

  showToast(`已评 ${score} 星`);
  renderStars(movieId, score);
}

function renderStars(movieId, score) {
  const wrap = document.querySelector(`[data-stars="${movieId}"]`);
  if (!wrap) return;
  wrap.querySelectorAll(".star").forEach((s, i) => {
    s.classList.toggle("on", i < score);
  });
  const label = wrap.parentElement?.querySelector(".star-label");
  if (label) label.textContent = score ? `${score} / 5` : "点击评分";
}

function starsHTML(movieId) {
  const score = getRating(movieId);
  let html = `<div class="star-row" data-stars="${movieId}">`;
  for (let i = 1; i <= 5; i++) {
    html += `<button type="button" class="star ${i <= score ? "on" : ""}" onclick="setRating('${movieId}', ${i})" aria-label="${i}星">★</button>`;
  }
  html += `</div><span class="star-label">${score ? score + " / 5" : "点击评分"}</span>`;
  return html;
}

// ---------- 看过 API ----------
function isWatched(movieId) {
  const list = cache.watched.length ? cache.watched : localGetWatched();
  return list.includes(movieId);
}

async function toggleWatched(movieId) {
  if (isCloudEnabled() && !isLoggedIn()) {
    showToast("登录后「看过」可云同步");
  }

  let list = [...(cache.watched.length ? cache.watched : localGetWatched())];
  const idx = list.indexOf(movieId);
  const adding = idx < 0;

  if (adding) list.push(movieId);
  else list.splice(idx, 1);

  cache.watched = list;
  localSetWatched(list);

  if (supabase && currentUser) {
    try {
      if (adding) {
        await supabase.from("watched").upsert({ user_id: currentUser.id, movie_id: movieId });
      } else {
        await supabase.from("watched").delete().eq("user_id", currentUser.id).eq("movie_id", movieId);
      }
    } catch (e) {
      console.warn(e);
    }
  }

  showToast(adding ? "已标记为看过" : "已取消看过");
  const btn = document.querySelector(`[data-watched="${movieId}"]`);
  if (btn) {
    btn.classList.toggle("active", adding);
    btn.textContent = adding ? "✓ 已看过" : "○ 标记看过";
  }
}

// ---------- Toast ----------
function showToast(msg) {
  let t = document.querySelector(".toast");
  if (!t) {
    t = document.createElement("div");
    t.className = "toast";
    document.body.appendChild(t);
  }
  t.textContent = msg;
  t.classList.add("show");
  clearTimeout(t._timer);
  t._timer = setTimeout(() => t.classList.remove("show"), 2200);
}

// 启动时载入本地缓存
loadCacheFromLocal();
