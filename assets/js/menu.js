const site = new URL("../../", import.meta.url);
const faNumber = new Intl.NumberFormat("fa-IR");
const byId = (id) => document.getElementById(id);
const search = byId("search");
const categoriesNav = byId("categories");
const detail = byId("product-dialog");
const state = {
  category: "",
  categories: [],
  products: [],
  featured: [],
};

const icons = {
  "hot-coffee": "cup",
  "cold-coffee": "cold",
  specialty: "spark",
  "tea-herbal": "leaf",
  dessert: "cake",
  breakfast: "sun",
  sandwiches: "snack",
};

function normalized(text) {
  return String(text).normalize("NFKC").toLowerCase()
    .replace(/[\u064B-\u065F\u0670\u0640]/gu, "")
    .replace(/[آأإٱ]/gu, "ا")
    .replace(/[يى]/gu, "ی")
    .replace(/ك/gu, "ک")
    .replace(/[ۀة]/gu, "ه")
    .replace(/[۰-۹]/gu, (digit) => "۰۱۲۳۴۵۶۷۸۹".indexOf(digit))
    .replace(/[٠-٩]/gu, (digit) => "٠١٢٣٤٥٦٧٨٩".indexOf(digit))
    .replace(/[\u200C\u200D\s\p{P}]/gu, "");
}

function imageUrl(path) {
  if (typeof path !== "string" || !path.trim()) return null;
  const relative = path.startsWith(site.pathname) ? path.slice(site.pathname.length) : path.replace(/^\/+/, "");
  if (!relative.startsWith("assets/")) return null;
  const url = new URL(relative, site);
  return url.origin === site.origin && url.pathname.startsWith(new URL("assets/", site).pathname) ? url.href : null;
}

const fallbackImage = new URL("assets/images/brand/hero-small.webp", site).href;

function setProductImage(img, url, name, decorative = false) {
  img.onerror = () => {
    img.onerror = null;
    img.src = fallbackImage;
    if (!decorative) img.alt = "تصویر کافه ریشه";
  };
  img.src = url || fallbackImage;
  img.alt = decorative ? "" : url ? name : "تصویر کافه ریشه";
}

async function loadJSON(file) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 12000);
  try {
    const response = await fetch(new URL(`content/${file}.json`, site), {
      cache: "no-cache",
      signal: controller.signal,
    });
    if (!response.ok) throw new Error(`${file}.json · HTTP ${response.status}`);
    return await response.json();
  } finally {
    clearTimeout(timeout);
  }
}

function applySettings(settings) {
  if (settings.nameFa) {
    document.querySelectorAll("[data-brand]").forEach((el) => { el.textContent = settings.nameFa; });
    document.title = `منوی ${settings.nameFa} | قهوه، دسر و صبحانه`;
    byId("featured-title").lastChild.textContent = ` پیشنهادهای ${settings.nameFa}`;
  }
  const logo = imageUrl(settings.logo);
  if (logo) document.querySelectorAll("[data-logo]").forEach((img) => { img.src = logo; });
  if (settings.heroTitle) byId("hero-title").textContent = settings.heroTitle;
  if (settings.heroSubtitle) byId("hero-description").textContent = settings.heroSubtitle;
  const hero = byId("hero-image");
  const heroUrl = imageUrl(settings.heroImage);
  const heroSmall = imageUrl(settings.heroImageSmall);
  if (heroUrl) {
    hero.srcset = heroSmall ? `${heroSmall} 720w, ${heroUrl} 1344w` : "";
    hero.src = heroUrl;
  }
  hero.alt = settings.heroImageAlt || hero.alt;

  const address = byId("address");
  address.textContent = settings.address || "";
  address.hidden = !address.textContent;
  const phone = byId("phone");
  if (/^\+?[0-9 -]{5,20}$/.test(settings.phoneHref) && settings.phoneDisplay) {
    phone.href = `tel:${settings.phoneHref.replace(/[ -]/g, "")}`;
    phone.textContent = settings.phoneDisplay;
    phone.dir = "ltr";
    phone.hidden = false;
  }
  const hours = byId("hours");
  for (const entry of settings.hours || []) {
    const days = document.createElement("dt");
    const time = document.createElement("dd");
    days.textContent = entry.days;
    time.textContent = entry.time;
    hours.append(days, time);
  }
  const hasVisit = !address.hidden || !phone.hidden || hours.childElementCount > 0;
  byId("visit").hidden = !hasVisit;
  byId("visit-link").hidden = !hasVisit;
}

function renderCategories() {
  const tabs = [{ slug: "", name: "همهٔ محصولات" }, ...state.categories];
  categoriesNav.replaceChildren(...tabs.map(({ slug, name }) => {
    const button = document.createElement("button");
    button.className = "category-button";
    button.type = "button";
    button.value = slug;
    button.setAttribute("aria-controls", "results");
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("class", "icon");
    svg.setAttribute("aria-hidden", "true");
    const use = document.createElementNS(svg.namespaceURI, "use");
    use.setAttribute("href", `#i-${icons[slug] || "grid"}`);
    svg.append(use);
    button.append(svg, name);
    return button;
  }));
  categoriesNav.hidden = false;
}

function card(product) {
  const element = byId("product-template").content.firstElementChild.cloneNode(true);
  setProductImage(element.querySelector("img"), product.imageUrl, product.nameFa, true);
  element.querySelector(".product-title").textContent = product.nameFa;
  element.querySelector(".product-description").textContent = product.description;
  element.querySelector(".price bdi").textContent = faNumber.format(product.price);
  const badge = element.querySelector(".badge");
  badge.textContent = product.badge || "";
  badge.hidden = !badge.textContent;
  const open = element.querySelector(".product-open");
  open.setAttribute("aria-label", `جزئیات ${product.nameFa}`);
  open.addEventListener("click", () => openProduct(product));
  return element;
}

function openProduct(product) {
  setProductImage(byId("detail-image"), product.imageUrl, product.nameFa);
  byId("detail-category").textContent = product.categoryName;
  byId("detail-title").textContent = product.nameFa;
  byId("detail-description").textContent = product.description;
  byId("detail-price").textContent = faNumber.format(product.price);
  const box = byId("detail-ingredients");
  const ingredients = Array.isArray(product.ingredients) ? product.ingredients : [];
  box.querySelector("ul").replaceChildren(...ingredients.map((ingredient) => {
    const item = document.createElement("li");
    item.textContent = ingredient;
    return item;
  }));
  box.hidden = !ingredients.length;
  const dietary = byId("detail-dietary");
  dietary.textContent = Array.isArray(product.dietary) ? product.dietary.join("، ") : "";
  dietary.hidden = !dietary.textContent;
  detail.showModal();
  detail.scrollTop = 0;
}

function productGroup(category, products) {
  const section = document.createElement("section");
  section.className = "product-group";
  section.setAttribute("aria-labelledby", `group-${category.slug}`);

  const header = document.createElement("div");
  header.className = "group-head";
  const title = document.createElement("h2");
  title.id = `group-${category.slug}`;
  title.textContent = category.name;
  header.append(title);
  if (category.description) {
    const description = document.createElement("p");
    description.className = "group-description";
    description.textContent = category.description;
    header.append(description);
  }

  const grid = document.createElement("div");
  grid.className = "product-grid";
  grid.append(...products.map(card));
  section.append(header, grid);
  return section;
}

function renderMenu() {
  const query = search.value.trim().split(/\s+/u).map(normalized).filter(Boolean);
  byId("clear-search").hidden = !search.value;
  for (const tab of categoriesNav.querySelectorAll("button")) {
    tab.setAttribute("aria-pressed", String(tab.value === state.category));
  }

  const showFeatured = query.length === 0 && !state.category && state.featured.length > 0;
  byId("featured").hidden = !showFeatured;
  byId("featured-link").hidden = !showFeatured;
  const results = [];
  let count = 0;
  for (const category of state.categories) {
    if (state.category && category.slug !== state.category) continue;
    const products = state.products.filter((p) => p.category === category.slug && query.every((part) => p.searchText.includes(part)));
    if (products.length) {
      count += products.length;
      results.push(productGroup(category, products));
    }
  }
  byId("results").replaceChildren(...results);
  byId("empty").hidden = count > 0;
  byId("empty-title").textContent = query.length ? "محصولی پیدا نشد" : "این بخش فعلاً محصولی ندارد";
  byId("empty-text").textContent = query.length
    ? "عبارت دیگری را امتحان کنید یا همهٔ محصولات را ببینید."
    : "برای دیدن گزینه‌های دیگر، دسته‌بندی را عوض کنید.";
  byId("reset").hidden = !query.length && !state.category;
  byId("result-count").textContent = `${faNumber.format(count)} محصول`;
}

async function loadMenu() {
  const notice = byId("notice");
  notice.textContent = "در حال بارگیری منو…";
  notice.hidden = false;
  byId("retry").hidden = true;
  try {
    const [categories, products] = await Promise.all([loadJSON("categories"), loadJSON("products")]);
    state.categories = (categories.categories ?? [])
      .filter((category) => category.visible !== false && category.slug && category.name)
      .sort((a, b) => a.order - b.order);
    const names = new Map(state.categories.map(({ slug, name }) => [slug, name]));
    state.products = (products.products ?? [])
      .filter((p) => p.available !== false && names.has(p.category) && p.nameFa && Number.isSafeInteger(p.price) && p.price >= 0)
      .sort((a, b) => a.order - b.order)
      .map((p) => ({
        ...p,
        categoryName: names.get(p.category),
        imageUrl: imageUrl(p.image),
        searchText: normalized([p.nameFa, p.nameEn, p.description, names.get(p.category), p.badge, ...(p.ingredients || [])].join(" ")),
      }));
    state.featured = state.products.filter((p) => p.featured).sort((a, b) => a.featuredOrder - b.featuredOrder);
    byId("featured-grid").replaceChildren(...state.featured.map(card));
    renderCategories();
    renderMenu();
    search.disabled = false;
    notice.hidden = true;
  } catch (error) {
    console.error("Menu data unavailable", error);
    notice.textContent = "بارگیری منو انجام نشد. اتصال اینترنت را بررسی کنید و دوباره تلاش کنید.";
    byId("retry").hidden = false;
    byId("retry").focus({ preventScroll: true });
  }
}

categoriesNav.addEventListener("click", (event) => {
  const tab = event.target.closest("button");
  if (!tab || state.category === tab.value) return;
  state.category = tab.value;
  renderMenu();
  tab.scrollIntoView({ block: "nearest", inline: "nearest" });
});
search.addEventListener("input", renderMenu);
byId("clear-search").addEventListener("click", () => {
  search.value = "";
  renderMenu();
  search.focus({ preventScroll: true });
});
byId("reset").addEventListener("click", () => {
  state.category = "";
  search.value = "";
  renderMenu();
  search.focus();
  byId("menu").scrollIntoView();
});
byId("retry").addEventListener("click", loadMenu);
detail.addEventListener("click", (event) => {
  if (event.target !== detail) return;
  const rect = detail.getBoundingClientRect();
  if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) detail.close();
});

const mobileToggle = document.querySelector(".mobile-toggle");
const siteNav = byId("site-nav");
function setMobileNav(open) {
  mobileToggle.setAttribute("aria-expanded", String(open));
  mobileToggle.setAttribute("aria-label", open ? "بستن ناوبری" : "باز کردن ناوبری");
  mobileToggle.querySelector("use").setAttribute("href", open ? "#i-close" : "#i-menu");
  siteNav.classList.toggle("is-open", open);
}
mobileToggle.addEventListener("click", () => setMobileNav(!siteNav.classList.contains("is-open")));
siteNav.addEventListener("click", (event) => {
  if (event.target.closest("a")) setMobileNav(false);
});
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && siteNav.classList.contains("is-open")) {
    setMobileNav(false);
    mobileToggle.focus();
  }
});
document.querySelector(".search-link").addEventListener("click", (event) => {
  if (search.disabled) return;
  event.preventDefault();
  setMobileNav(false);
  byId("menu").scrollIntoView();
  search.focus({ preventScroll: true });
});

new IntersectionObserver(([entry]) => {
  byId("back-to-top").hidden = entry.isIntersecting || entry.boundingClientRect.top > 0;
}).observe(document.querySelector(".hero"));

loadJSON("settings").then(applySettings).catch((error) => console.warn("Café settings unavailable", error));
loadMenu();
