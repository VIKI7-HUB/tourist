const API_BASE = new URLSearchParams(window.location.search).get("api") || `http://${window.location.hostname || "localhost"}:5000`;

// Temporary presentation data. Engine 2's API becomes the source of results when available.
const demoPlaces = [
  { place_id: "p01", place_name: "Virupaksha Temple & Hampi Ruins", city: "Hampi", state: "Karnataka", categories: ["Historical", "Temple"], description: "Walk through an extraordinary landscape of temples, stone streets and Vijayanagara-era ruins.", rating: 4.9, popularity: 98, entry_fee: 50, kind: "heritage" },
  { place_id: "p02", place_name: "Vijaya Vittala Temple & Stone Chariot", city: "Hampi", state: "Karnataka", categories: ["Historical", "Temple"], description: "See the carved stone chariot and musical pillars at one of Hampi’s best-known monuments.", rating: 4.9, popularity: 99, entry_fee: 50, kind: "heritage" },
  { place_id: "p03", place_name: "Jog Falls Viewpoint", city: "Shivamogga", state: "Karnataka", categories: ["Nature", "Waterfall"], description: "Take in a dramatic waterfall framed by the forested Western Ghats.", rating: 4.7, popularity: 93, entry_fee: 50, kind: "water" },
  { place_id: "p04", place_name: "Unkal Lake & Park", city: "Hubballi", state: "Karnataka", categories: ["Nature", "Lake"], description: "A calm lakeside escape for an evening walk, a quiet pause or a family outing.", rating: 4.3, popularity: 82, entry_fee: 10, kind: "nature" },
  { place_id: "p05", place_name: "Chandramouleshwara Temple", city: "Hubballi", state: "Karnataka", categories: ["Temple", "Historical"], description: "Discover the stone carvings and Chalukyan architecture of this historic temple.", rating: 4.5, popularity: 78, entry_fee: 0, kind: "heritage" },
  { place_id: "p06", place_name: "Gokarna Om Beach", city: "Gokarna", state: "Karnataka", categories: ["Beach", "Nature"], description: "A sweeping coastline, rocky coves and a laid-back beach town atmosphere.", rating: 4.6, popularity: 92, entry_fee: 0, kind: "coast" },
  { place_id: "p07", place_name: "Badami Cave Temples", city: "Badami", state: "Karnataka", categories: ["Historical", "Temple"], description: "Explore rock-cut cave shrines overlooking the red sandstone cliffs and Agastya Lake.", rating: 4.7, popularity: 91, entry_fee: 30, kind: "heritage" },
  { place_id: "p08", place_name: "Dandeli River Rafting & Wildlife", city: "Dandeli", state: "Karnataka", categories: ["Wildlife", "Adventure", "Nature"], description: "River scenery, forest trails and outdoor adventures along the Kali River.", rating: 4.6, popularity: 94, entry_fee: 250, kind: "water" },
  { place_id: "p09", place_name: "Mullayanagiri Peak", city: "Chikkamagaluru", state: "Karnataka", categories: ["Hill Station", "Nature"], description: "A high mountain viewpoint with winding roads, cool air and wide hill-country views.", rating: 4.8, popularity: 96, entry_fee: 0, kind: "nature" },
  { place_id: "p10", place_name: "Mysore Palace", city: "Mysuru", state: "Karnataka", categories: ["Historical", "Architecture"], description: "Visit an ornate royal residence known for its grand halls and illuminated façade.", rating: 4.9, popularity: 98, entry_fee: 100, kind: "city" },
  { place_id: "p11", place_name: "Sathodi Falls", city: "Yellapur", state: "Karnataka", categories: ["Nature", "Waterfall"], description: "A forest waterfall reached by a scenic drive through Uttara Kannada.", rating: 4.5, popularity: 81, entry_fee: 30, kind: "water" },
  { place_id: "p12", place_name: "Murudeshwar Temple & Beach", city: "Murudeshwar", state: "Karnataka", categories: ["Temple", "Beach"], description: "A dramatic coastal landmark combining temple architecture with Arabian Sea views.", rating: 4.7, popularity: 95, entry_fee: 0, kind: "coast" }
];

// Presentation-only sample catalogue. The API is the source of truth for real results.
const extraPlaces = [
  ["Nrupatunga Betta Viewpoint", "Hubballi", 3, 20, 4.4, 80], ["Sadhankeri Park & Lake", "Dharwad", 3, 10, 4.2, 72],
  ["Kudle Beach", "Gokarna", 1, 0, 4.5, 88], ["Yana Rocks & Caves", "Kumta", 3, 20, 4.6, 85], ["Magod Falls", "Yellapur", 3, 20, 4.3, 76],
  ["Sirsi Marikamba Temple", "Sirsi", 4, 0, 4.8, 89], ["Ulavi Channabasaveshwara Temple", "Ulavi", 4, 0, 4.4, 79], ["Banavasi Madhukeshwara Temple", "Banavasi", 2, 0, 4.6, 83],
  ["Pattadakal UNESCO Monuments", "Pattadakal", 2, 40, 4.8, 90], ["Aihole Historical Complex", "Aihole", 2, 30, 4.5, 84], ["Gol Gumbaz", "Vijayapura", 2, 25, 4.6, 87], ["Chitradurga Fort", "Chitradurga", 2, 25, 4.7, 89],
  ["Agumbe Sunset Point", "Shivamogga", 6, 0, 4.5, 85], ["Baba Budangiri Shrine & Hills", "Chikkamagaluru", 6, 0, 4.4, 86], ["Kudremukh National Park", "Chikkamagaluru", 5, 200, 4.7, 88],
  ["Belur Chennakeshava Temple", "Belur", 2, 0, 4.8, 92], ["Halebidu Hoysaleshwara Temple", "Halebidu", 2, 0, 4.8, 91], ["Chamundi Hill & Temple", "Mysuru", 4, 0, 4.7, 90], ["Abbey Falls", "Madikeri", 3, 50, 4.5, 87],
  ["Raja Seat Viewpoint", "Madikeri", 6, 25, 4.4, 84], ["Malpe Beach & St Mary Island", "Udupi", 1, 300, 4.6, 91], ["Bandipur National Park Safari", "Bandipur", 5, 350, 4.7, 94]
].map(([place_name, city, categoryId, entry_fee, rating, popularity], index) => {
  const categories = { 1: ["Beach", "Nature"], 2: ["Historical", "Architecture"], 3: ["Nature"], 4: ["Temple", "Historical"], 5: ["Wildlife", "Nature"], 6: ["Hill Station", "Nature"] }[categoryId];
  const description = `${place_name} in ${city}, Karnataka. Explore this ${categories[0].toLowerCase()} destination and see its visitor rating and entry fee.`;
  return { place_id: `p${String(index + 13).padStart(2, "0")}`, place_name, city, state: "Karnataka", categories, description, rating, popularity, entry_fee, distance_km: 100, kind: "nature" };
});
demoPlaces.push(...extraPlaces);

const photoCache = new Map();
const photoFallback = "https://commons.wikimedia.org/w/api.php";
  
const elements = {
  form: document.querySelector("#searchForm"),
  query: document.querySelector("#query"),
  suggestions: document.querySelector("#placeSuggestions"),
  city: document.querySelector("#cityFilter"),
  category: document.querySelector("#categoryFilter"),
  preference: document.querySelector("#preferenceFilter"),
  budget: document.querySelector("#budgetFilter"),
  rating: document.querySelector("#ratingFilter"),
  sort: document.querySelector("#sortSelect"),
  grid: document.querySelector("#resultsGrid"),
  count: document.querySelector("#resultsCount"),
  empty: document.querySelector("#emptyState"),
  emptySuggestions: document.querySelector("#emptySuggestions"),
  demoNotice: document.querySelector("#demoNotice"),
  apiError: document.querySelector("#apiError"),
  tooManyResults: document.querySelector("#tooManyResults"),
  rankExplainer: document.querySelector("#rankExplainer"),
  placeDialog: document.querySelector("#placeDialog"),
  placeDialogContent: document.querySelector("#placeDialogContent"),
  adminLoginDialog: document.querySelector("#adminLoginDialog"),
  adminDialog: document.querySelector("#adminDialog"),
  adminSuccessPopup: document.querySelector("#adminSuccessPopup"),
  adminMessage: document.querySelector("#adminMessage"),
  adminTools: document.querySelector("#adminTools"),
  placeMessage: document.querySelector("#placeMessage"),
  userDialog: document.querySelector("#userDialog"),
  userAuthView: document.querySelector("#userAuthView"),
  userProfileView: document.querySelector("#userProfileView"),
  userAuthMessage: document.querySelector("#userAuthMessage"),
  userProfileMessage: document.querySelector("#userProfileMessage"),
  userSuccessPopup: document.querySelector("#userSuccessPopup"),
  toast: document.querySelector("#toast")
};

let toastTimer;
let currentPlaces = [];
let currentWeights = null;
let currentOptions = { cities: [], categories: [] };
let filterOptionsArePreview = true;
let currentIsPreview = true;
let categoryIdsByName = new Map();
let suggestionRequestId = 0;
let adminToken = sessionStorage.getItem("yatraAdminToken") || "";
let adminPlaces = [];
let lastAddedPlaceId = null;
let userToken = sessionStorage.getItem("yatraUserToken") || "";
let currentUser = null;
let pendingFavoritePlaceId = null;
const TOO_MANY_RESULTS_THRESHOLD = 200;

function isPlaceFavorited(placeId) {
  if (!currentUser || !Array.isArray(currentUser.favorites)) return false;
  return currentUser.favorites.some(id => String(id) === String(placeId));
}

function normalize(value) {
  return String(value ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
}

function categoriesOf(place) {
  if (Array.isArray(place.categories)) return place.categories;
  return String(place.categories ?? "").split(/[|,]/).map(value => value.trim()).filter(Boolean);
}

function fillSelect(select, values, firstLabel) {
  const current = select.value;
  select.replaceChildren(new Option(firstLabel, ""));
  [...new Set(values)].sort((a, b) => a.localeCompare(b)).forEach(value => select.add(new Option(value, value)));
  if ([...select.options].some(option => option.value === current)) select.value = current;
}

function optionsFromPlaces(places) {
  return {
    cities: [...new Set(places.map(place => place.city).filter(Boolean))].sort((a, b) => a.localeCompare(b)),
    categories: [...new Set(places.flatMap(categoriesOf))].sort((a, b) => a.localeCompare(b))
  };
}

function populateFilters(options) {
  currentOptions = {
    cities: Array.isArray(options.cities) ? options.cities : [],
    categories: Array.isArray(options.categories) ? options.categories : []
  };
  fillSelect(elements.city, currentOptions.cities, "Anywhere in Karnataka");
  fillSelect(elements.category, currentOptions.categories, "All places");
  fillSelect(elements.preference, currentOptions.categories, "No preference");
}

async function loadFilterOptions() {
  try {
    const [categoryResponse, placesResponse] = await Promise.all([
      fetch(`${API_BASE}/api/categories`, { headers: { Accept: "application/json" } }),
      fetch(`${API_BASE}/api/places?active=true`, { headers: { Accept: "application/json" } })
    ]);
    if (!categoryResponse.ok) throw new Error(`Category options request failed (${categoryResponse.status})`);
    if (!placesResponse.ok) throw new Error(`Place options request failed (${placesResponse.status})`);
    const categoryPayload = await categoryResponse.json();
    const placesPayload = await placesResponse.json();
    if (!Array.isArray(categoryPayload.categories) || !Array.isArray(placesPayload.places)) throw new Error("Engine 2 options response was invalid");
    categoryIdsByName = new Map(categoryPayload.categories.map(item => [item.category_name, Number(item.category_id)]));
    filterOptionsArePreview = false;
    populateFilters({
      cities: [...new Set(placesPayload.places.map(place => place.city).filter(Boolean))],
      categories: categoryPayload.categories.map(item => item.category_name).filter(Boolean)
    });
  } catch (error) {
    filterOptionsArePreview = true;
    populateFilters(optionsFromPlaces(demoPlaces));
    elements.apiError.textContent = `Engine 2 filter options are unavailable. Using preview filter choices. ${error.message}`;
    elements.apiError.hidden = false;
  }
}

function readFilters() {
  return {
    query: elements.query.value.trim(),
    city: elements.city.value,
    category: elements.category.value,
    preferredCategory: elements.preference.value,
    maxBudget: elements.budget.value,
    minRating: elements.rating.value,
    sort: elements.sort.value
  };
}

function matchesPreview(place, filters) {
  const queryWords = normalize(filters.query).split(/\s+/).filter(Boolean);
  const searchable = normalize([place.place_name, place.city, stateOf(place), ...categoriesOf(place), place.description].join(" "));
  const hasTextMatch = !queryWords.length || queryWords.every(word => searchable.includes(word));
  const cityMatch = !filters.city || normalize(place.city) === normalize(filters.city);
  const categoryMatch = !filters.category || categoriesOf(place).some(category => normalize(category) === normalize(filters.category));
  const budgetMatch = filters.maxBudget === "" || Number(place.entry_fee) <= Number(filters.maxBudget);
  const ratingMatch = filters.minRating === "" || Number(place.rating) >= Number(filters.minRating);
  return hasTextMatch && cityMatch && categoryMatch && budgetMatch && ratingMatch;
}

function stateOf(place) {
  return place.state || "";
}

function computePreviewScore(place, preferredCategory) {
  const rawBase = place.base_score ?? place.score ?? place.composite_score;
  let baseScore;
  if (rawBase !== undefined && rawBase !== null && rawBase !== "" && Number.isFinite(Number(rawBase))) {
    const numBase = Number(rawBase);
    baseScore = numBase > 1 ? Math.max(0, Math.min(1, (numBase - 1) / 4)) : Math.max(0, Math.min(1, numBase));
  } else {
    const rating = Number.isFinite(Number(place.rating)) ? Number(place.rating) : 0;
    const popularity = Number.isFinite(Number(place.popularity)) ? Number(place.popularity) : 0;
    const distance = Number.isFinite(Number(place.distance_km)) ? Number(place.distance_km) : 100;
    const normRating = Math.max(0, Math.min(1, rating / 5));
    const normPopularity = Math.max(0, Math.min(1, popularity / 100));
    const normProximity = Math.max(0, Math.min(1, 1 - distance / 500));
    baseScore = 0.40 * normRating + 0.30 * normPopularity + 0.10 * normProximity;
  }
  const hasPref = Boolean(preferredCategory) && categoriesOf(place).some(category => normalize(category) === normalize(preferredCategory));
  const clamped01 = Math.max(0, Math.min(1, baseScore + (hasPref ? 0.20 : 0)));
  return Math.max(1, Math.min(5, 1 + clamped01 * 4));
}

function comparePreviewPlaces(a, b) {
  const aScore = Math.round(Number(a.composite_score) * 10000);
  const bScore = Math.round(Number(b.composite_score) * 10000);
  if (aScore !== bScore) return bScore - aScore;
  if (Number(a.rating) !== Number(b.rating)) return Number(b.rating) - Number(a.rating);
  if (Number(a.popularity) !== Number(b.popularity)) return Number(b.popularity) - Number(a.popularity);
  return String(a.place_name || "").localeCompare(String(b.place_name || ""), "en", { sensitivity: "base" });
}

function rankPreviewPlaces(places, filters) {
  return places
    .filter(place => matchesPreview(place, filters))
    .map(place => ({ ...place, composite_score: computePreviewScore(place, filters.preferredCategory) }))
    .sort(comparePreviewPlaces);
}

function placeForUi(place) {
  const normalized = { ...place };
  if (!Array.isArray(normalized.categories)) {
    const category = normalized.category_name || [...categoryIdsByName].find(([, id]) => id === Number(normalized.category_id))?.[0];
    normalized.categories = category ? [category] : [];
  }
  if (normalized.score === undefined && normalized.composite_score !== undefined) normalized.score = normalized.composite_score;
  if (!normalized.score_components && normalized.breakdown) normalized.score_components = normalized.breakdown;
  return normalized;
}

function resultsForUi(places, filters) {
  return places.map(placeForUi).filter(place => {
    const cityMatches = !filters.city || normalize(place.city) === normalize(filters.city);
    const categoryMatches = !filters.category || categoriesOf(place).some(category => normalize(category) === normalize(filters.category));
    return cityMatches && categoryMatches;
  });
}

const STARTING_LOCATIONS = {
  Hubballi: { name: "Hubballi", latitude: 15.3647, longitude: 75.1240 },
  Bengaluru: { name: "Bengaluru", latitude: 12.9716, longitude: 77.5946 },
  Mysuru: { name: "Mysuru", latitude: 12.2958, longitude: 76.6394 },
  Mangaluru: { name: "Mangaluru", latitude: 12.9141, longitude: 74.8560 },
  Belagavi: { name: "Belagavi", latitude: 15.8497, longitude: 74.4977 },
  Shivamogga: { name: "Shivamogga", latitude: 13.9299, longitude: 75.5681 },
  Dharwad: { name: "Dharwad", latitude: 15.4589, longitude: 75.0078 },
  Udupi: { name: "Udupi", latitude: 13.3409, longitude: 74.7421 },
  Gokarna: { name: "Gokarna", latitude: 14.5479, longitude: 74.3188 },
  Hampi: { name: "Hampi", latitude: 15.3350, longitude: 76.4600 },
  Madikeri: { name: "Madikeri", latitude: 12.4244, longitude: 75.7382 },
  Kalaburagi: { name: "Kalaburagi", latitude: 17.3297, longitude: 76.8343 }
};

function getSelectedStartLocation() {
  const sel = document.querySelector("#startLocationFilter");
  const key = sel ? sel.value : "Hubballi";
  return STARTING_LOCATIONS[key] || STARTING_LOCATIONS.Hubballi;
}

async function searchPlaces(filters) {
  const preferredCategoryId = categoryIdsByName.get(filters.preferredCategory);
  const startLocation = getSelectedStartLocation();
  const response = await fetch(`${API_BASE}/api/rank`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify({
      keyword: filters.query,
      category_id: preferredCategoryId || 0,
      startLocation,
      max_budget: filters.maxBudget === "" ? -1 : Number(filters.maxBudget),
      max_distance: -1,
      min_rating: filters.minRating === "" ? 0 : Number(filters.minRating),
      top_k: 500,
      sort_by: filters.sort
    })
  });
  const payload = await response.json();
  if (!response.ok) throw new Error(payload.message || payload.error || `Search request failed (${response.status})`);
  if (!Array.isArray(payload.results)) throw new Error("Engine 2 response did not include a results list");
  return {
    results: resultsForUi(payload.results, filters),
    metadata: payload.metadata || {},
    weights: payload.metadata?.weights_applied || null
  };
}

function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, character => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[character]);
}

function kindFor(place) {
  const cats = normalize(categoriesOf(place).join(" "));
  if (cats.includes("beach") || cats.includes("coast")) return "coast";
  if (cats.includes("historical") || cats.includes("temple") || cats.includes("architecture")) return "heritage";
  if (cats.includes("waterfall") || normalize(place.place_name).includes("falls")) return "water";
  if (cats.includes("nature") || cats.includes("hill")) return "nature";
  return "city";
}

function feeLabel(place) {
  if (place.entry_fee === null || place.entry_fee === undefined || place.entry_fee === "") return "Fee not listed";
  const fee = Number(place.entry_fee);
  return Number.isFinite(fee) ? (fee === 0 ? "Free entry" : `₹${fee.toLocaleString("en-IN")}`) : "Fee not listed";
}

const VERIFIED_PLACE_PHOTOS = {
  "unkal lake & park": {
    file: "Unkal_lake.jpg",
    url: "https://thumb.wikimedia.org/wikipedia/commons/thumb/7/77/Unkal_lake.jpg/960px-Unkal_lake.jpg"
  },
  "unkal lake": {
    file: "Unkal_lake.jpg",
    url: "https://thumb.wikimedia.org/wikipedia/commons/thumb/7/77/Unkal_lake.jpg/960px-Unkal_lake.jpg"
  },
  "chandramouleshwara temple": {
    file: "Chandramouleshwara_temple_Unkal_3.JPG",
    url: "https://thumb.wikimedia.org/wikipedia/commons/thumb/e/eb/Chandramouleshwara_temple_Unkal_3.JPG/960px-Chandramouleshwara_temple_Unkal_3.JPG"
  },
  "chandramouleshwara": {
    file: "Chandramouleshwara_temple_Unkal_3.JPG",
    url: "https://thumb.wikimedia.org/wikipedia/commons/thumb/e/eb/Chandramouleshwara_temple_Unkal_3.JPG/960px-Chandramouleshwara_temple_Unkal_3.JPG"
  },
  "nrupatunga betta viewpoint": {
    file: "Panoramic_View_of_Hubli_City_from_Nrupatunga_Hill.jpg",
    url: "https://thumb.wikimedia.org/wikipedia/commons/thumb/9/93/Panoramic_View_of_Hubli_City_from_Nrupatunga_Hill.jpg/960px-Panoramic_View_of_Hubli_City_from_Nrupatunga_Hill.jpg"
  },
  "nrupatunga": {
    file: "Panoramic_View_of_Hubli_City_from_Nrupatunga_Hill.jpg",
    url: "https://thumb.wikimedia.org/wikipedia/commons/thumb/9/93/Panoramic_View_of_Hubli_City_from_Nrupatunga_Hill.jpg/960px-Panoramic_View_of_Hubli_City_from_Nrupatunga_Hill.jpg"
  },
  "sadhankeri park & lake": {
    file: "Sadhankeri_Park.jpg",
    url: "https://thumb.wikimedia.org/wikipedia/commons/thumb/0/0d/Sadhankeri_Park.jpg/960px-Sadhankeri_Park.jpg"
  },
  "sadhankeri": {
    file: "Sadhankeri_Park.jpg",
    url: "https://thumb.wikimedia.org/wikipedia/commons/thumb/0/0d/Sadhankeri_Park.jpg/960px-Sadhankeri_Park.jpg"
  },
  "gokarna om beach": {
    file: "PXL_20260103_101009613_People_and_Beach_Om_Beach_Gokarna,_Karnataka_08.jpg",
    url: "https://thumb.wikimedia.org/wikipedia/commons/thumb/d/d1/PXL_20260103_101009613_People_and_Beach_Om_Beach_Gokarna%2C_Karnataka_08.jpg/960px-PXL_20260103_101009613_People_and_Beach_Om_Beach_Gokarna%2C_Karnataka_08.jpg"
  },
  "gokarna": {
    file: "PXL_20260103_101009613_People_and_Beach_Om_Beach_Gokarna,_Karnataka_08.jpg",
    url: "https://thumb.wikimedia.org/wikipedia/commons/thumb/d/d1/PXL_20260103_101009613_People_and_Beach_Om_Beach_Gokarna%2C_Karnataka_08.jpg/960px-PXL_20260103_101009613_People_and_Beach_Om_Beach_Gokarna%2C_Karnataka_08.jpg"
  },
  "om beach": {
    file: "PXL_20260103_101009613_People_and_Beach_Om_Beach_Gokarna,_Karnataka_08.jpg",
    url: "https://thumb.wikimedia.org/wikipedia/commons/thumb/d/d1/PXL_20260103_101009613_People_and_Beach_Om_Beach_Gokarna%2C_Karnataka_08.jpg/960px-PXL_20260103_101009613_People_and_Beach_Om_Beach_Gokarna%2C_Karnataka_08.jpg"
  },
  "kudle beach": {
    file: "Kudle_beach_gokarna.jpg",
    url: "https://thumb.wikimedia.org/wikipedia/commons/thumb/8/8c/Kudle_beach_gokarna.jpg/960px-Kudle_beach_gokarna.jpg"
  },
  "murudeshwar temple & beach": {
    file: "Murudeshwar_temple_from_beach.jpg",
    url: "https://thumb.wikimedia.org/wikipedia/commons/thumb/6/66/Murudeshwar_temple_from_beach.jpg/960px-Murudeshwar_temple_from_beach.jpg"
  },
  "murudeshwar": {
    file: "Murudeshwar_temple_from_beach.jpg",
    url: "https://thumb.wikimedia.org/wikipedia/commons/thumb/6/66/Murudeshwar_temple_from_beach.jpg/960px-Murudeshwar_temple_from_beach.jpg"
  },
  "yana rocks & caves": {
    file: "Yana_caves_Gokarna.jpg",
    url: "https://thumb.wikimedia.org/wikipedia/commons/thumb/e/e3/Yana_caves_Gokarna.jpg/960px-Yana_caves_Gokarna.jpg"
  },
  "yana rocks": {
    file: "Yana_caves_Gokarna.jpg",
    url: "https://thumb.wikimedia.org/wikipedia/commons/thumb/e/e3/Yana_caves_Gokarna.jpg/960px-Yana_caves_Gokarna.jpg"
  },
  "sathodi falls": {
    file: "Satoddi_falls.jpg",
    url: "https://upload.wikimedia.org/wikipedia/commons/0/08/Satoddi_falls.jpg"
  },
  "magod falls": {
    file: "Magod_Falls_Karnataka.JPG",
    url: "https://thumb.wikimedia.org/wikipedia/commons/thumb/3/3c/Magod_Falls_Karnataka.JPG/960px-Magod_Falls_Karnataka.JPG"
  },
  "sirsi marikamba temple": {
    file: "Marikamba_temple_at_Sirsi.JPG",
    url: "https://thumb.wikimedia.org/wikipedia/commons/thumb/2/25/Marikamba_temple_at_Sirsi.JPG/960px-Marikamba_temple_at_Sirsi.JPG"
  },
  "marikamba": {
    file: "Marikamba_temple_at_Sirsi.JPG",
    url: "https://thumb.wikimedia.org/wikipedia/commons/thumb/2/25/Marikamba_temple_at_Sirsi.JPG/960px-Marikamba_temple_at_Sirsi.JPG"
  },
  "dandeli river rafting & wildlife": {
    file: "Dandeli_river_rafting.jpg",
    url: "https://thumb.wikimedia.org/wikipedia/commons/thumb/6/6e/Dandeli_river_rafting.jpg/960px-Dandeli_river_rafting.jpg"
  },
  "dandeli": {
    file: "Dandeli_river_rafting.jpg",
    url: "https://thumb.wikimedia.org/wikipedia/commons/thumb/6/6e/Dandeli_river_rafting.jpg/960px-Dandeli_river_rafting.jpg"
  },
  "ulavi channabasaveshwara temple": {
    file: null,
    url: "https://ak-d.tripcdn.com/images/0HJ0212000gfh0doy02CF.jpg",
    backupUrl: "https://hblimg.mmtcdn.com/content/hubble/img/ttd_images/mmt/activities/m_Dharwad_Ulavi_channabasaveshwara_temple_1_l_480_640.jpg",
    title: "Shri Ulavi Channabasaveshwara Temple, Ulavi",
    artist: "Trip.com Public Travel Gallery",
    license: "Public Travel Photo",
    page: "https://www.trip.com/travel-guide/attraction/uttara-kannada/shri-ulavi-channabasaveshwara-swamy-temple-137089493/"
  },
  "ulavi": {
    file: null,
    url: "https://ak-d.tripcdn.com/images/0HJ0212000gfh0doy02CF.jpg",
    backupUrl: "https://hblimg.mmtcdn.com/content/hubble/img/ttd_images/mmt/activities/m_Dharwad_Ulavi_channabasaveshwara_temple_1_l_480_640.jpg",
    title: "Shri Ulavi Channabasaveshwara Temple, Ulavi",
    artist: "Trip.com Public Travel Gallery",
    license: "Public Travel Photo",
    page: "https://www.trip.com/travel-guide/attraction/uttara-kannada/shri-ulavi-channabasaveshwara-swamy-temple-137089493/"
  },
  "banavasi madhukeshwara temple": {
    file: "Banavasi_Madhukeshwara_temple.JPG",
    url: "https://thumb.wikimedia.org/wikipedia/commons/thumb/0/02/Banavasi_Madhukeshwara_temple.JPG/960px-Banavasi_Madhukeshwara_temple.JPG"
  },
  "banavasi": {
    file: "Banavasi_Madhukeshwara_temple.JPG",
    url: "https://thumb.wikimedia.org/wikipedia/commons/thumb/0/02/Banavasi_Madhukeshwara_temple.JPG/960px-Banavasi_Madhukeshwara_temple.JPG"
  },
  "malpe beach & st mary island": {
    file: "St._Mary's_islands,_Udupi_1767.jpg",
    url: "https://thumb.wikimedia.org/wikipedia/commons/thumb/f/fc/St._Mary%27s_islands%2C_Udupi_1767.jpg/960px-St._Mary%27s_islands%2C_Udupi_1767.jpg"
  },
  "st mary": {
    file: "St._Mary's_islands,_Udupi_1767.jpg",
    url: "https://thumb.wikimedia.org/wikipedia/commons/thumb/f/fc/St._Mary%27s_islands%2C_Udupi_1767.jpg/960px-St._Mary%27s_islands%2C_Udupi_1767.jpg"
  },
  "malpe": {
    file: "St._Mary's_islands,_Udupi_1767.jpg",
    url: "https://thumb.wikimedia.org/wikipedia/commons/thumb/f/fc/St._Mary%27s_islands%2C_Udupi_1767.jpg/960px-St._Mary%27s_islands%2C_Udupi_1767.jpg"
  },
  "virupaksha temple & hampi ruins": {
    file: "Complex_of_Virupaksha_Temple,_Hampi_(04).jpg",
    url: "https://thumb.wikimedia.org/wikipedia/commons/thumb/b/b9/Complex_of_Virupaksha_Temple%2C_Hampi_%2804%29.jpg/960px-Complex_of_Virupaksha_Temple%2C_Hampi_%2804%29.jpg"
  },
  "virupaksha": {
    file: "Complex_of_Virupaksha_Temple,_Hampi_(04).jpg",
    url: "https://thumb.wikimedia.org/wikipedia/commons/thumb/b/b9/Complex_of_Virupaksha_Temple%2C_Hampi_%2804%29.jpg/960px-Complex_of_Virupaksha_Temple%2C_Hampi_%2804%29.jpg"
  },
  "vijaya vittala temple & stone chariot": {
    file: "Stone_Chariot_of_Vitthala_Temple,_Hampi.jpg",
    url: "https://thumb.wikimedia.org/wikipedia/commons/thumb/a/a8/Stone_Chariot_of_Vitthala_Temple%2C_Hampi.jpg/960px-Stone_Chariot_of_Vitthala_Temple%2C_Hampi.jpg"
  },
  "vittala": {
    file: "Stone_Chariot_of_Vitthala_Temple,_Hampi.jpg",
    url: "https://thumb.wikimedia.org/wikipedia/commons/thumb/a/a8/Stone_Chariot_of_Vitthala_Temple%2C_Hampi.jpg/960px-Stone_Chariot_of_Vitthala_Temple%2C_Hampi.jpg"
  },
  "badami cave temples": {
    file: "Vishnu_image_inside_cave_number_3_in_Badami.jpg",
    url: "https://thumb.wikimedia.org/wikipedia/commons/thumb/7/7b/Vishnu_image_inside_cave_number_3_in_Badami.jpg/960px-Vishnu_image_inside_cave_number_3_in_Badami.jpg"
  },
  "badami": {
    file: "Vishnu_image_inside_cave_number_3_in_Badami.jpg",
    url: "https://thumb.wikimedia.org/wikipedia/commons/thumb/7/7b/Vishnu_image_inside_cave_number_3_in_Badami.jpg/960px-Vishnu_image_inside_cave_number_3_in_Badami.jpg"
  },
  "pattadakal unesco monuments": {
    file: "Pattadakal_000.JPG",
    url: "https://thumb.wikimedia.org/wikipedia/commons/thumb/0/03/Pattadakal_000.JPG/960px-Pattadakal_000.JPG"
  },
  "pattadakal": {
    file: "Pattadakal_000.JPG",
    url: "https://thumb.wikimedia.org/wikipedia/commons/thumb/0/03/Pattadakal_000.JPG/960px-Pattadakal_000.JPG"
  },
  "aihole historical complex": {
    file: "8th_century_Durga_temple_exterior_view,_Aihole_Hindu_temples_and_monuments_3.jpg",
    url: "https://thumb.wikimedia.org/wikipedia/commons/thumb/b/b3/8th_century_Durga_temple_exterior_view%2C_Aihole_Hindu_temples_and_monuments_3.jpg/960px-8th_century_Durga_temple_exterior_view%2C_Aihole_Hindu_temples_and_monuments_3.jpg"
  },
  "aihole": {
    file: "8th_century_Durga_temple_exterior_view,_Aihole_Hindu_temples_and_monuments_3.jpg",
    url: "https://thumb.wikimedia.org/wikipedia/commons/thumb/b/b3/8th_century_Durga_temple_exterior_view%2C_Aihole_Hindu_temples_and_monuments_3.jpg/960px-8th_century_Durga_temple_exterior_view%2C_Aihole_Hindu_temples_and_monuments_3.jpg"
  },
  "gol gumbaz": {
    file: "Gol_Gumbaz_-4,_Bijapur,_Karnataka.jpg",
    url: "https://thumb.wikimedia.org/wikipedia/commons/thumb/0/08/Gol_Gumbaz_-4%2C_Bijapur%2C_Karnataka.jpg/960px-Gol_Gumbaz_-4%2C_Bijapur%2C_Karnataka.jpg"
  },
  "chitradurga fort": {
    file: "1_of_7_concentric_walled_layers_of_Chitradurga_fort.jpg",
    url: "https://thumb.wikimedia.org/wikipedia/commons/thumb/7/73/1_of_7_concentric_walled_layers_of_Chitradurga_fort.jpg/960px-1_of_7_concentric_walled_layers_of_Chitradurga_fort.jpg"
  },
  "jog falls viewpoint": {
    file: "Jog_Falls_05092016.jpg",
    url: "https://thumb.wikimedia.org/wikipedia/commons/thumb/f/f5/Jog_Falls_05092016.jpg/960px-Jog_Falls_05092016.jpg"
  },
  "jog falls": {
    file: "Jog_Falls_05092016.jpg",
    url: "https://thumb.wikimedia.org/wikipedia/commons/thumb/f/f5/Jog_Falls_05092016.jpg/960px-Jog_Falls_05092016.jpg"
  },
  "agumbe sunset point": {
    file: "Agumbe_View_point.jpg",
    url: "https://thumb.wikimedia.org/wikipedia/commons/thumb/4/4d/Agumbe_View_point.jpg/960px-Agumbe_View_point.jpg"
  },
  "agumbe": {
    file: "Agumbe_View_point.jpg",
    url: "https://thumb.wikimedia.org/wikipedia/commons/thumb/4/4d/Agumbe_View_point.jpg/960px-Agumbe_View_point.jpg"
  },
  "mullayanagiri peak": {
    file: "View_of_Mullayanagiri_and_Bababudangiri,_Chikkamagaluru.jpg",
    url: "https://thumb.wikimedia.org/wikipedia/commons/thumb/0/02/View_of_Mullayanagiri_and_Bababudangiri%2C_Chikkamagaluru.jpg/960px-View_of_Mullayanagiri_and_Bababudangiri%2C_Chikkamagaluru.jpg"
  },
  "mullayanagiri": {
    file: "View_of_Mullayanagiri_and_Bababudangiri,_Chikkamagaluru.jpg",
    url: "https://thumb.wikimedia.org/wikipedia/commons/thumb/0/02/View_of_Mullayanagiri_and_Bababudangiri%2C_Chikkamagaluru.jpg/960px-View_of_Mullayanagiri_and_Bababudangiri%2C_Chikkamagaluru.jpg"
  },
  "baba budangiri shrine & hills": {
    file: "Sri_Dattatreya_peetha,_Baba_Budangiri,_Chikmagalur_(2024)_19.jpg",
    url: "https://thumb.wikimedia.org/wikipedia/commons/thumb/f/f2/Sri_Dattatreya_peetha%2C_Baba_Budangiri%2C_Chikmagalur_%282024%29_19.jpg/960px-Sri_Dattatreya_peetha%2C_Baba_Budangiri%2C_Chikmagalur_%282024%29_19.jpg"
  },
  "baba budangiri": {
    file: "Sri_Dattatreya_peetha,_Baba_Budangiri,_Chikmagalur_(2024)_19.jpg",
    url: "https://thumb.wikimedia.org/wikipedia/commons/thumb/f/f2/Sri_Dattatreya_peetha%2C_Baba_Budangiri%2C_Chikmagalur_%282024%29_19.jpg/960px-Sri_Dattatreya_peetha%2C_Baba_Budangiri%2C_Chikmagalur_%282024%29_19.jpg"
  },
  "kudremukh national park": {
    file: "Shola_Grasslands_and_forests_in_the_Kudremukh_National_Park,_Western_Ghats,_Karnataka.jpg",
    url: "https://thumb.wikimedia.org/wikipedia/commons/thumb/3/3c/Shola_Grasslands_and_forests_in_the_Kudremukh_National_Park%2C_Western_Ghats%2C_Karnataka.jpg/960px-Shola_Grasslands_and_forests_in_the_Kudremukh_National_Park%2C_Western_Ghats%2C_Karnataka.jpg"
  },
  "kudremukh": {
    file: "Shola_Grasslands_and_forests_in_the_Kudremukh_National_Park,_Western_Ghats,_Karnataka.jpg",
    url: "https://thumb.wikimedia.org/wikipedia/commons/thumb/3/3c/Shola_Grasslands_and_forests_in_the_Kudremukh_National_Park%2C_Western_Ghats%2C_Karnataka.jpg/960px-Shola_Grasslands_and_forests_in_the_Kudremukh_National_Park%2C_Western_Ghats%2C_Karnataka.jpg"
  },
  "belur chennakeshava temple": {
    file: "Channakeshava_temple_,_Belur_,_hasan_,karnataka_india.jpg",
    url: "https://thumb.wikimedia.org/wikipedia/commons/thumb/6/69/Channakeshava_temple_%2C_Belur_%2C_hasan_%2Ckarnataka_india.jpg/960px-Channakeshava_temple_%2C_Belur_%2C_hasan_%2Ckarnataka_india.jpg"
  },
  "belur": {
    file: "Channakeshava_temple_,_Belur_,_hasan_,karnataka_india.jpg",
    url: "https://thumb.wikimedia.org/wikipedia/commons/thumb/6/69/Channakeshava_temple_%2C_Belur_%2C_hasan_%2Ckarnataka_india.jpg/960px-Channakeshava_temple_%2C_Belur_%2C_hasan_%2Ckarnataka_india.jpg"
  },
  "halebidu hoysaleshwara temple": {
    file: "Hoysaleshwara_temple_in_Monsoon.JPG",
    url: "https://thumb.wikimedia.org/wikipedia/commons/thumb/0/0d/Hoysaleshwara_temple_in_Monsoon.JPG/960px-Hoysaleshwara_temple_in_Monsoon.JPG"
  },
  "halebidu": {
    file: "Hoysaleshwara_temple_in_Monsoon.JPG",
    url: "https://thumb.wikimedia.org/wikipedia/commons/thumb/0/0d/Hoysaleshwara_temple_in_Monsoon.JPG/960px-Hoysaleshwara_temple_in_Monsoon.JPG"
  },
  "mysore palace": {
    file: "Mysore_Palace-Mysuru-Karnataka_05.jpg",
    url: "https://thumb.wikimedia.org/wikipedia/commons/thumb/8/8c/Mysore_Palace-Mysuru-Karnataka_05.jpg/960px-Mysore_Palace-Mysuru-Karnataka_05.jpg"
  },
  "chamundi hill & temple": {
    file: "Chamundeshwari_Temple_Mysore.jpg",
    url: "https://thumb.wikimedia.org/wikipedia/commons/thumb/d/d1/Chamundeshwari_Temple_Mysore.jpg/960px-Chamundeshwari_Temple_Mysore.jpg"
  },
  "chamundi hill": {
    file: "Chamundeshwari_Temple_Mysore.jpg",
    url: "https://thumb.wikimedia.org/wikipedia/commons/thumb/d/d1/Chamundeshwari_Temple_Mysore.jpg/960px-Chamundeshwari_Temple_Mysore.jpg"
  },
  "abbey falls": {
    file: "Abbey_Falls_New.jpg",
    url: "https://thumb.wikimedia.org/wikipedia/commons/thumb/7/7a/Abbey_Falls_New.jpg/960px-Abbey_Falls_New.jpg"
  },
  "raja seat viewpoint": {
    file: "Raja_seat_at_madikeri.JPG",
    url: "https://thumb.wikimedia.org/wikipedia/commons/thumb/d/de/Raja_seat_at_madikeri.JPG/960px-Raja_seat_at_madikeri.JPG"
  },
  "raja seat": {
    file: "Raja_seat_at_madikeri.JPG",
    url: "https://thumb.wikimedia.org/wikipedia/commons/thumb/d/de/Raja_seat_at_madikeri.JPG/960px-Raja_seat_at_madikeri.JPG"
  },
  "raja's seat": {
    file: "Raja_seat_at_madikeri.JPG",
    url: "https://thumb.wikimedia.org/wikipedia/commons/thumb/d/de/Raja_seat_at_madikeri.JPG/960px-Raja_seat_at_madikeri.JPG"
  },
  "bandipur national park safari": {
    file: "Bandipur_National_Park,_Karnataka.jpg",
    url: "https://thumb.wikimedia.org/wikipedia/commons/thumb/7/7f/Bandipur_National_Park%2C_Karnataka.jpg/960px-Bandipur_National_Park%2C_Karnataka.jpg"
  },
  "bandipur": {
    file: "Bandipur_National_Park,_Karnataka.jpg",
    url: "https://thumb.wikimedia.org/wikipedia/commons/thumb/7/7f/Bandipur_National_Park%2C_Karnataka.jpg/960px-Bandipur_National_Park%2C_Karnataka.jpg"
  }
};

const BAD_IMAGE_RE = /map|locator|location|district|plan|diagram|chart|logo|flag|coat_of_arms|emblem|collage|hubliwiki|blank|outline|india_karnataka|karnataka_in_india|\bbus\b|bus_stand|bus_terminal|ksrtc|nwkrts|brts|railway|airport|highway|traffic|street_view|locality/i;

let placeImagesPromise = null;
const placeImagesById = new Map();
const placeImagesByName = new Map();
const loadedImageUrls = new Set();

function cardImageUrl(url) {
  return String(url || "").replace(/\/960px-/, "/500px-");
}

function ensurePlaceImagesLoaded() {
  if (placeImagesPromise) return placeImagesPromise;
  placeImagesPromise = fetch(`${API_BASE}/api/places/images`)
    .then(res => (res.ok ? res.json() : { images: [] }))
    .then(payload => {
      const list = Array.isArray(payload) ? payload : (Array.isArray(payload?.images) ? payload.images : []);
      for (const item of list) {
        if (item.place_id !== undefined && item.place_id !== null) {
          placeImagesById.set(String(item.place_id), item);
        }
        if (item.place_name) {
          placeImagesByName.set(String(item.place_name).toLowerCase().trim(), item);
        }
      }
    })
    .catch(() => {});
  return placeImagesPromise;
}
ensurePlaceImagesLoaded();

function mappedPlaceImage(place) {
  const byId = place.place_id !== undefined && place.place_id !== null
    ? placeImagesById.get(String(place.place_id))
    : null;
  if (byId) return byId;
  const nameLower = String(place.place_name || "").toLowerCase().trim();
  return nameLower ? (placeImagesByName.get(nameLower) || null) : null;
}

function verifiedPhotoFor(place) {
  const mapped = mappedPlaceImage(place);
  if (mapped) {
    if (mapped.verification_status !== "VERIFIED" || !mapped.image_url) {
      return { unavailable: true };
    }
    return {
      url: mapped.image_url,
      backupUrl: null,
      title: mapped.place_name || place.place_name || "Destination photo",
      artist: mapped.image_source || "Wikimedia Commons",
      license: "CC / Public Domain",
      page: mapped.source_page || mapped.image_url
    };
  }
  const directUrl = String(place.image_url || "").trim();
  if (/^https?:\/\//i.test(directUrl) && !BAD_IMAGE_RE.test(directUrl)) {
    return {
      url: directUrl,
      backupUrl: null,
      title: String(place.place_name || "Destination photo"),
      artist: "Wikimedia Commons",
      license: "CC / Public Domain",
      page: directUrl
    };
  }
  const nameLower = String(place.place_name || "").toLowerCase().trim();
  if (!nameLower) return null;
  const buildEntryPhoto = entry => ({
    url: entry.url,
    backupUrl: entry.backupUrl || (entry.file ? `https://commons.wikimedia.org/wiki/Special:FilePath/${encodeURIComponent(entry.file)}?width=900` : null),
    title: entry.title || (entry.file ? entry.file.replace(/_/g, " ") : String(place.place_name || "Destination photo")),
    artist: entry.artist || "Wikimedia Commons",
    license: entry.license || "CC / Public Domain",
    page: entry.page || (entry.file ? `https://commons.wikimedia.org/wiki/File:${encodeURIComponent(entry.file)}` : entry.url)
  });
  if (VERIFIED_PLACE_PHOTOS[nameLower]) {
    return buildEntryPhoto(VERIFIED_PLACE_PHOTOS[nameLower]);
  }
  const sortedKeys = Object.keys(VERIFIED_PLACE_PHOTOS).sort((a, b) => b.length - a.length);
  for (const key of sortedKeys) {
    const escaped = key.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const boundaryRe = new RegExp(`(^|[^a-z0-9])${escaped}([^a-z0-9]|$)`, "i");
    if (boundaryRe.test(nameLower)) {
      return buildEntryPhoto(VERIFIED_PLACE_PHOTOS[key]);
    }
  }
  return null;
}

function setPhotoFallback(image, frame, credit, message) {
  if (image) {
    image.hidden = true;
    image.removeAttribute("src");
  }
  if (frame) {
    frame.classList.remove("is-loading", "has-photo");
    frame.classList.add("is-fallback");
  }
  if (credit) credit.textContent = message || "Image unavailable";
}

function applyPhotoToElement(place, photo, image, credit, { preferCardSize = false } = {}) {
  const frame = image?.closest(".photo-frame");
  if (!photo || photo.unavailable || !photo.url) {
    setPhotoFallback(image, frame, credit, "Image unavailable");
    return null;
  }
  const targetUrl = preferCardSize ? cardImageUrl(photo.url) : photo.url;
  const alreadyLoaded = loadedImageUrls.has(targetUrl);
  if (image) {
    let triedBackup = false;
    frame?.classList.remove("is-fallback");
    if (!alreadyLoaded) frame?.classList.add("is-loading");
    image.onload = () => {
      loadedImageUrls.add(image.currentSrc || targetUrl);
      image.hidden = false;
      frame?.classList.remove("is-loading", "is-fallback");
      frame?.classList.add("has-photo");
    };
    image.onerror = () => {
      if (!triedBackup && photo.backupUrl && image.src !== photo.backupUrl) {
        triedBackup = true;
        image.removeAttribute("srcset");
        image.src = photo.backupUrl;
        return;
      }
      setPhotoFallback(image, frame, credit, "Image unavailable");
    };
    image.referrerPolicy = "no-referrer";
    image.decoding = "async";
    image.alt = `${place.place_name}, ${place.city || "Karnataka"}`;
    if (preferCardSize && targetUrl !== photo.url) {
      image.srcset = `${targetUrl} 500w, ${photo.url} 960w`;
      image.sizes = "(max-width: 640px) 100vw, 380px";
    }
    if (image.getAttribute("src") !== targetUrl) {
      image.src = targetUrl;
    }
    if (alreadyLoaded || (image.complete && image.naturalWidth > 0)) {
      loadedImageUrls.add(targetUrl);
      image.hidden = false;
      frame?.classList.remove("is-loading", "is-fallback");
      frame?.classList.add("has-photo");
    }
  }
  if (credit) {
    credit.innerHTML = `Photo: <a href="${escapeHtml(photo.page)}" target="_blank" rel="noopener">${escapeHtml(photo.title)}</a> · ${escapeHtml(photo.artist)} · ${escapeHtml(photo.license)}`;
  }
  return photo;
}

async function placePhoto(place, image, credit, options = {}) {
  await ensurePlaceImagesLoaded();
  const frame = image?.closest(".photo-frame");
  const directPhoto = verifiedPhotoFor(place);
  if (directPhoto) {
    return applyPhotoToElement(place, directPhoto, image, credit, options);
  }

  const cleanName = String(place.place_name || "")
    .split("&")[0]
    .replace(/\b(viewpoint|park|ruins|sanctuary|safari|shrine|complex)\b/gi, "")
    .trim();
  const city = String(place.city || "").trim();
  const state = String(place.state || "Karnataka").trim();
  if (cleanName.length < 3) {
    setPhotoFallback(image, frame, credit, "Image unavailable");
    return null;
  }
  const cacheKey = `${normalize(place.place_name)}:${normalize(city)}:${normalize(state)}`;

  frame?.classList.remove("is-fallback");
  frame?.classList.add("is-loading");

  if (!photoCache.has(cacheKey)) {
    const cached = sessionStorage.getItem(`yatraPhoto:v5:${cacheKey}`);
    if (cached) {
      try { photoCache.set(cacheKey, JSON.parse(cached)); } catch { /* Ignore stale cached image data. */ }
    }
  }

  if (!photoCache.has(cacheKey)) {
    const request = (async () => {
      const queries = [...new Set([
        city ? `${place.place_name} ${city} ${state} India` : `${place.place_name} ${state} India`,
        city ? `${cleanName} ${city} ${state}` : `${cleanName} ${state}`,
        `${place.place_name} ${state}`.trim()
      ].filter(q => q && q.length >= 4))];
      const nameTokens = normalize(cleanName).split(/\s+/).filter(t => t.length >= 3);
      const isRelevantTitle = text => {
        const normText = normalize(text || "");
        return !nameTokens.length || nameTokens.some(t => normText.includes(t));
      };

      // Tier 1: Wikipedia PageImages (strictly matched with city/state/India, filtering maps/collages/buses)
      for (const query of queries) {
        try {
          const wpParams = new URLSearchParams({
            action: "query",
            generator: "search",
            gsrsearch: query,
            gsrlimit: "5",
            prop: "pageimages",
            piprop: "thumbnail",
            pithumbsize: "900",
            format: "json",
            origin: "*"
          });
          const res = await fetch(`https://en.wikipedia.org/w/api.php?${wpParams}`, { headers: { Accept: "application/json" } });
          if (!res.ok) continue;
          const data = await res.json();
          const pages = Object.values(data.query?.pages || {}).sort((a, b) => (a.index ?? 99) - (b.index ?? 99));
          const hit = pages.find(p => p.thumbnail?.source && !BAD_IMAGE_RE.test(p.thumbnail.source) && isRelevantTitle(p.title));
          if (hit) {
            const photo = {
              url: hit.thumbnail.source,
              backupUrl: null,
              title: hit.title,
              artist: "Wikipedia / Wikimedia Commons",
              license: "CC / Public Domain",
              page: `https://en.wikipedia.org/wiki/${encodeURIComponent(hit.title.replace(/ /g, "_"))}`
            };
            sessionStorage.setItem(`yatraPhoto:v5:${cacheKey}`, JSON.stringify(photo));
            return photo;
          }
        } catch { /* try next query */ }
      }

      // Tier 2: Wikimedia Commons file search (strictly real raster photos, skip maps/SVG/PDF/collages/buses)
      for (const query of queries) {
        try {
          const params = new URLSearchParams({
            action: "query",
            generator: "search",
            gsrsearch: query,
            gsrnamespace: "6",
            gsrlimit: "10",
            prop: "imageinfo",
            iiprop: "url|size|extmetadata",
            iiurlwidth: "900",
            format: "json",
            origin: "*"
          });
          const response = await fetch(`${photoFallback}?${params}`, { headers: { Accept: "application/json" } });
          if (!response.ok) continue;
          const payload = await response.json();
          const pages = Object.values(payload.query?.pages || {});
          const match = pages.find(page => {
            const info = page.imageinfo?.[0];
            return /\.(jpe?g|png|webp)$/i.test(page.title || "")
              && !BAD_IMAGE_RE.test(page.title || "")
              && isRelevantTitle(page.title)
              && info && (info.width || 0) >= 300
              && (info.thumburl || info.url);
          });
          if (!match?.imageinfo?.[0]) continue;
          const info = match.imageinfo[0];
          const metadata = info.extmetadata || {};
          const photo = {
            url: info.thumburl || info.url,
            backupUrl: null,
            title: match.title.replace(/^File:/, ""),
            artist: (metadata.Artist?.value || "Wikimedia Commons contributor").replace(/<[^>]*>/g, ""),
            license: metadata.LicenseShortName?.value || "See source page",
            page: info.descriptionurl
          };
          sessionStorage.setItem(`yatraPhoto:v5:${cacheKey}`, JSON.stringify(photo));
          return photo;
        } catch { /* try next query */ }
      }
      return null;
    })().catch(() => null);
    photoCache.set(cacheKey, request);
  }

  let photo = await photoCache.get(cacheKey);
  if (photo instanceof Promise) { photo = await photo; photoCache.set(cacheKey, photo); }
  return applyPhotoToElement(place, photo, image, credit, options);
}

function requestPhoto(place, container, options = {}) {
  const image = container.querySelector("img[data-place-photo]");
  const credit = container.querySelector("[data-photo-credit]");
  if (image) placePhoto(place, image, credit, options);
}

function scoreValue(place) {
  const rawScore = place.score ?? place.ranking_score ?? place.composite_score;
  if (rawScore === null || rawScore === undefined || rawScore === "") return null;
  const score = Number(rawScore);
  return Number.isFinite(score) ? score : null;
}

function cardMarkup(place, index, isPreview) {
  const categories = categoriesOf(place);
  const category = categories[0] || "Destination";
  const score = scoreValue(place);
  const scorePercent = score !== null ? Math.round((score / 5) * 100) : 0;
  const scoreMarkup = !isPreview && score !== null
    ? `<div class="score-strip" aria-label="Ranking score ${score.toFixed(2)} out of 5">
        <span>Score: <strong>${score.toFixed(2)} / 5</strong></span>
        <span class="score-track"><span class="score-fill" style="display:block;width:${Math.max(0, Math.min(100, scorePercent))}%"></span></span>
        <span class="score-value">${scorePercent}%</span>
      </div>`
    : `<div class="preview-label">${isPreview ? "Preview Mode (Offline)" : "Score pending calculation"}</div>`;
  const rating = place.rating !== null && place.rating !== undefined && place.rating !== "" ? Number(place.rating) : NaN;
  const ratingMarkup = Number.isFinite(rating) && rating > 0 ? `<span>★</span> ${rating.toFixed(1)}` : "Not rated";
  const hasDistance = place.distance_km !== null && place.distance_km !== undefined && place.distance_km !== "";
  const startLoc = getSelectedStartLocation();
  const distanceKm = hasDistance ? Number(place.distance_km) : NaN;
  const distanceStr = Number.isFinite(distanceKm) && distanceKm >= 0
    ? `${Math.round(distanceKm)} km from ${startLoc.name}`
    : "Distance unavailable";
  const hasPopularity = place.popularity !== null && place.popularity !== undefined && place.popularity !== "";
  const popularity = hasPopularity ? Number(place.popularity) : NaN;
  const popularityStr = Number.isFinite(popularity) ? `${popularity}% loved` : "Popularity not listed";
  const bestTime = place.best_time_to_visit || "Season not specified";
  const locationParts = [place.city, place.state].filter(Boolean);
  const locationText = locationParts.length ? locationParts.join(", ") : "Location not specified";
  const titleText = place.place_name || "Enter destination name";
  const descText = place.description || (isPreview ? "Enter a description to preview it here." : "Explore this destination in Karnataka and view visitor rating and ranking score.");
  const isNewlyAdded = Boolean(lastAddedPlaceId && String(place.place_id) === String(lastAddedPlaceId));
  const isFav = isPlaceFavorited(place.place_id);

  const isEager = index < 6;
  const directPhoto = verifiedPhotoFor(place);
  const directUrl = directPhoto && !directPhoto.unavailable && directPhoto.url ? cardImageUrl(directPhoto.url) : "";
  const isCached = Boolean(directUrl && loadedImageUrls.has(directUrl));
  const frameStateClass = directPhoto?.unavailable
    ? "is-fallback"
    : (isCached ? "has-photo" : "is-loading");
  const eagerAttrs = isEager && directUrl
    ? `src="${escapeHtml(directUrl)}" ${directUrl !== directPhoto.url ? `srcset="${escapeHtml(directUrl)} 500w, ${escapeHtml(directPhoto.url)} 960w" sizes="(max-width: 640px) 100vw, 380px"` : ""} fetchpriority="high"`
    : "";

  return `<article class="place-card ${isNewlyAdded ? "is-newly-added" : ""}">
    <button type="button" class="fav-heart-btn ${isFav ? "is-favorited" : ""}" data-fav-place-id="${escapeHtml(place.place_id)}" aria-label="${isFav ? "Remove from favorites" : "Add to favorites"}" aria-pressed="${isFav}">${isFav ? "♥" : "♡"}</button>
    <button class="place-visual photo-frame ${frameStateClass}" data-kind="${kindFor(place)}" type="button" data-place-id="${escapeHtml(place.place_id)}" aria-label="Preview ${escapeHtml(place.place_name)}">
      <div class="visual-sun"></div>
      <div class="visual-ridge"></div>
      <img data-place-photo alt="${escapeHtml(place.place_name)}, ${escapeHtml(place.city || "Karnataka")}" width="500" height="312" loading="${isEager ? "eager" : "lazy"}" decoding="async" referrerpolicy="no-referrer" ${eagerAttrs} ${directPhoto?.unavailable ? "hidden" : ""} />
      <span class="image-hint">View Destination <span aria-hidden="true">↗</span></span>
    </button>
    <div class="place-body">
      <div class="place-meta">
        <span class="place-category">${escapeHtml(categories.slice(0, 2).join(" · ") || "Category")}</span>
        <span class="place-rating">${ratingMarkup}</span>
      </div>
      <h3>${escapeHtml(titleText)}</h3>
      <p class="place-location">📍 ${escapeHtml(locationText)}</p>
      <p class="place-description">${escapeHtml(descText)}</p>
      
      <div class="place-quick-details">
        <span class="quick-detail-item" title="Straight-line (Haversine) distance from ${escapeHtml(startLoc.name)}"><span class="quick-icon">🚗</span> ${escapeHtml(distanceStr)}</span>
        <span class="quick-detail-item" title="Popularity score"><span class="quick-icon">❤️</span> ${escapeHtml(popularityStr)}</span>
        <span class="quick-detail-item" title="Best season to visit"><span class="quick-icon">🗓️</span> Best: ${escapeHtml(bestTime)}</span>
      </div>

      <div class="place-card-bottom">
        <span class="place-fee"><small>ENTRY FEE</small>${feeLabel(place)}</span>
        <button class="details-button" type="button" data-place-id="${escapeHtml(place.place_id)}">View Details <span aria-hidden="true">→</span></button>
      </div>
      ${scoreMarkup}
      ${(() => {
        const why = place.whyRecommended || "";
        const bd = place.breakdown || {};
        const items = [
          ["Relevance", bd.relevance],
          ["Bayes Rating", bd.bayesian_rating],
          ["Popularity", bd.popularity],
          ["Category", bd.category],
          ["Distance", bd.distance],
          ["Budget Fit", bd.budget_fit],
          ["Personalisation", bd.personalisation],
          ["Season", bd.season]
        ].filter(([, f]) => f && Number(f.weight) > 0);
        if (!why && !items.length) return "";
        const rows = items.map(([label, f]) =>
          `<div class="why-row"><span>${label}</span><span>${Math.round(Number(f.norm || 0) * 100)}% × ${Math.round(Number(f.weight || 0) * 100)}% = +${Number(f.contribution || 0).toFixed(3)}</span></div>`
        ).join("");
        return `<details class="why-this-box"><summary>Why this?</summary><p class="why-summary">${escapeHtml(why)}</p>${rows ? `<div class="why-breakdown">${rows}</div>` : ""}</details>`;
      })()}
    </div>
  </article>`;
}

function renderEmptySuggestions() {
  const cities = currentOptions.cities.slice(0, 5);
  const categories = currentOptions.categories.slice(0, 5);
  const sections = [];
  if (cities.length) sections.push(`<h4>Try an available location</h4>${cities.map(city => `<button class="suggestion-option" type="button" data-option-kind="city" data-option-value="${escapeHtml(city)}">${escapeHtml(city)}</button>`).join("")}`);
  if (categories.length) sections.push(`<h4>Try an available category</h4>${categories.map(category => `<button class="suggestion-option" type="button" data-option-kind="category" data-option-value="${escapeHtml(category)}">${escapeHtml(category)}</button>`).join("")}`);
  elements.emptySuggestions.innerHTML = sections.join("");
}

function renderResults(places, { isPreview = false, totalCount = places.length } = {}) {
  currentPlaces = places;
  currentIsPreview = isPreview;
  const visiblePlaces = totalCount > TOO_MANY_RESULTS_THRESHOLD ? places.slice(0, TOO_MANY_RESULTS_THRESHOLD) : places;
  elements.sort.disabled = isPreview;
  elements.demoNotice.hidden = !(isPreview || filterOptionsArePreview);
  elements.demoNotice.textContent = isPreview
    ? "Preview catalogue shown. Search and category preferences filter these sample places. Ranking and result sorting need Engine 2."
    : "Engine 2 filter options are unavailable; these filter choices are preview values.";
  if (elements.rankExplainer) elements.rankExplainer.hidden = true;
  elements.tooManyResults.hidden = totalCount <= TOO_MANY_RESULTS_THRESHOLD;
  elements.tooManyResults.textContent = `Engine 2 returned ${totalCount} results. Showing the first ${Math.min(visiblePlaces.length, TOO_MANY_RESULTS_THRESHOLD)} in API order. Narrow your search with a location, category, fee, or rating filter.`;
  elements.grid.setAttribute("aria-busy", "false");
  elements.count.textContent = `${totalCount} ${totalCount === 1 ? "PLACE" : "PLACES"} TO EXPLORE`;
  const heroDestStat = document.querySelector(".hero-stats .hero-stat strong");
  if (heroDestStat && !elements.query.value.trim() && !elements.city.value && !elements.category.value && !elements.budget.value && !elements.rating.value) {
    heroDestStat.textContent = String(totalCount);
  }
  elements.grid.innerHTML = visiblePlaces.map((place, index) => cardMarkup(place, index, isPreview)).join("");
  elements.empty.hidden = visiblePlaces.length > 0;
  elements.grid.hidden = visiblePlaces.length === 0;
  if (visiblePlaces.length === 0) renderEmptySuggestions();
  if (visiblePlaces.length) {
    elements.grid.querySelectorAll("[data-place-id]").forEach(button => button.addEventListener("click", () => showPlace(button.dataset.placeId)));
    elements.grid.querySelectorAll("[data-fav-place-id]").forEach(button => button.addEventListener("click", event => {
      event.stopPropagation();
      toggleFavorite(button.dataset.favPlaceId);
    }));
    const frames = Array.from(elements.grid.querySelectorAll(".photo-frame"));
    frames.slice(0, 6).forEach((frame, idx) => {
      const place = visiblePlaces[idx];
      if (place) requestPhoto(place, frame, { preferCardSize: true });
    });
    const lazyFrames = frames.slice(6);
    if (lazyFrames.length && "IntersectionObserver" in window) {
      const observer = new IntersectionObserver(entries => entries.forEach(entry => {
        if (!entry.isIntersecting) return;
        observer.unobserve(entry.target);
        const place = visiblePlaces.find(item => String(item.place_id) === entry.target.dataset.photoFor);
        if (place) requestPhoto(place, entry.target, { preferCardSize: true });
      }), { rootMargin: "350px 0px" });
      lazyFrames.forEach(frame => { frame.dataset.photoFor = frame.dataset.placeId; observer.observe(frame); });
    } else {
      lazyFrames.forEach(frame => {
        const place = visiblePlaces.find(item => String(item.place_id) === frame.dataset.placeId);
        if (place) requestPhoto(place, frame, { preferCardSize: true });
      });
    }
  }
}

async function runSearch() {
  elements.suggestions.hidden = true;
  elements.query.setAttribute("aria-expanded", "false");
  const filters = readFilters();
  if (userToken && currentUser && filters.query) {
    fetch(`${API_BASE}/api/users/me`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${userToken}` },
      body: JSON.stringify({ recent_search: filters.query })
    }).then(r => r.ok ? r.json() : null).then(p => { if (p?.user) currentUser = p.user; }).catch(() => {});
  }
  elements.grid.setAttribute("aria-busy", "true");
  elements.grid.innerHTML = "";
  try {
    const payload = await searchPlaces(filters);
    if (!Array.isArray(payload.results)) throw new Error("Search response did not include a results list");
    currentWeights = payload.weights || null;
    elements.apiError.hidden = true;
    renderResults(payload.results, { isPreview: false, totalCount: payload.results.length });
  } catch (error) {
    currentWeights = null;
    elements.apiError.textContent = `Engine 2 search is unavailable. Showing the preview catalogue without ranking scores. ${error.message}`;
    elements.apiError.hidden = false;
    const results = rankPreviewPlaces(demoPlaces, filters);
    renderResults(results, { isPreview: true, totalCount: results.length });
  }
}

const PLACE_TRAVEL_GUIDES = {
  "unkal lake": {
    highlights: "Peaceful walking promenade around the lake, central island featuring a statue of Swami Vivekananda, evening musical fountain shows, boating facilities, and scenic sunset views.",
    timings: "6:00 AM – 8:30 PM (Daily)",
    duration: "1 to 2 Hours",
    howToReach: "Located on Old PB Road, Hubballi. 6 km from Hubballi Railway Station, well connected by BRTS buses and local autos.",
    travelTip: "Visit around 5:00 PM for boating during sunset and try local North Karnataka evening snacks like Girmit and Mirchi Bhajji nearby."
  },
  "chandramouleshwara": {
    highlights: "Exquisite 900-year-old Western Chalukya dynasty stone architecture, unique four-faced Chaturlinga, intricately carved granite pillars, and mythological temple reliefs.",
    timings: "6:00 AM – 12:00 PM & 4:30 PM – 8:00 PM",
    duration: "1 to 1.5 Hours",
    howToReach: "Located near Unkal Lake in Hubballi. 8.5 km from city centre; easily reached by auto or cab.",
    travelTip: "Early mornings offer serene prayer atmosphere and gentle natural light perfect for admiring the Chalukyan stone carvings."
  },
  "nrupatunga": {
    highlights: "Panoramic 360-degree viewpoints over Hubballi and Dharwad, lush landscaped hilltop gardens, children's park, and cool breezy evening pavilions.",
    timings: "9:00 AM – 1:30 PM & 2:00 PM – 8:00 PM",
    duration: "1.5 to 2 Hours",
    howToReach: "Located on Unkal Hill, Hubballi (10 km). Battery-operated buggy vehicles are available from the entrance gate to the summit for elderly visitors.",
    travelTip: "Arrive an hour before sunset to witness dusk settle over the twin cities and the sparkling evening city lights."
  },
  "sadhankeri": {
    highlights: "Tranquil botanical garden and lake dedicated to Jnanpith laureate poet Da. Ra. Bendre, featuring poetry pavilions, bird-watching, and shaded walking paths.",
    timings: "6:00 AM – 7:30 PM",
    duration: "1 to 2 Hours",
    howToReach: "Located in Dharwad, 22 km from Hubballi. Direct city buses and BRTS connect Dharwad city terminal.",
    travelTip: "A serene spot for literature enthusiasts and morning walkers; bring a book and enjoy the peaceful garden atmosphere."
  },
  "gokarna": {
    file: "PXL_20260103_101009613_People_and_Beach_Om_Beach_Gokarna,_Karnataka_08.jpg",
    url: "https://thumb.wikimedia.org/wikipedia/commons/thumb/d/d1/PXL_20260103_101009613_People_and_Beach_Om_Beach_Gokarna%2C_Karnataka_08.jpg/960px-PXL_20260103_101009613_People_and_Beach_Om_Beach_Gokarna%2C_Karnataka_08.jpg"
  },
  "om beach": {
    highlights: "Iconic naturally formed Om (ॐ) shaped shoreline, scenic cliff walks connecting to Half Moon and Paradise beaches, dolphin watching boat rides, and watersports.",
    timings: "Open 24 Hours (Best daylight hours: 6:00 AM – 6:30 PM)",
    duration: "Half Day to Full Day",
    howToReach: "150 km from Hubballi via NH-67 and NH-66. Gokarna Road railway station is 9 km away; Goa Dabolim Airport is 140 km.",
    travelTip: "Wear comfortable grip sandals for the cliff trekking trails; high-tide waves can be strong so swim only in designated calm zones."
  },
  "kudle beach": {
    highlights: "Expansive crescent golden sand bay, relaxed coastal beach shacks, picturesque sunset vantage points, and morning yoga along the shore.",
    timings: "Open 24 Hours (Best visited sunrise to sunset)",
    duration: "3 to 4 Hours or Full Day",
    howToReach: "Accessible by a short 10-minute downhill walk from the Kudle hilltop parking area in Gokarna (152 km from Hubballi).",
    travelTip: "Stay for sunset dinner at beachside cafes serving fresh coastal cuisine, and bring a flashlight if returning to the hill parking after dark."
  },
  "murudeshwar": {
    highlights: "World's second-tallest Shiva statue (123 ft), majestic 20-storied (249 ft) Rajagopura with elevator to the top floor, panoramic Arabian Sea views on three sides, and coastal temple complex.",
    timings: "Temple: 6:00 AM – 1:00 PM & 3:00 PM – 8:30 PM | Gopura Lift: 7:00 AM – 8:00 PM",
    duration: "3 to 4 Hours",
    howToReach: "Located right on NH-66 coastal highway (185 km from Hubballi). Murudeshwar Railway Station is just 2 km away.",
    travelTip: "Take the fast elevator inside the Rajagopura to the 18th floor for unforgettable 360-degree sea and statue photographs; modest temple dress code is required."
  },
  "hampi": {
    highlights: "UNESCO World Heritage Site with monumental 14th-century Vijayanagara ruins, iconic Stone Chariot, musical pillars of Vijaya Vittala Temple, Lotus Mahal, Elephant Stables, and boulders by the Tungabhadra River.",
    timings: "Monuments: 6:00 AM – 6:00 PM (Virupaksha Temple open until 8:00 PM)",
    duration: "Full Day or 2 Days (Minimum 5–6 Hours)",
    howToReach: "165 km east of Hubballi via NH-67. Nearest railway junction is Hosapete (13 km), connected with overnight trains from Bengaluru and Hyderabad.",
    travelTip: "Hire a licensed guide or audio guide to discover the rich history; carry an umbrella/sun-hat, plenty of water, and wear comfortable walking shoes."
  },
  "virupaksha": {
    highlights: "Sacred continuously active 7th-century temple dedicated to Lord Shiva, 160-foot soaring eastern gopura, inverted pinhole camera shadow phenomenon, and temple elephant Lakshmi blessings.",
    timings: "6:00 AM – 1:00 PM & 5:00 PM – 9:00 PM",
    duration: "1 to 2 Hours",
    howToReach: "Located in Hampi Bazaar, 13 km from Hosapete Railway Station and 165 km from Hubballi.",
    travelTip: "Witness the morning pooja ceremonies and ask temple priests to show the optical pinhole camera inversion chamber inside the inner courtyard."
  },
  "badami": {
    highlights: "Four magnificent 6th-century rock-cut cave temples carved into red sandstone cliffs, intricate 18-armed dancing Shiva Nataraja relief, Agastya Lake, and Bhutanatha temple cluster.",
    timings: "9:00 AM – 5:30 PM (Daily)",
    duration: "2 to 3 Hours",
    howToReach: "105 km north-east of Hubballi via SH-34 and NH-218. Badami Railway Station is 5 km from the caves.",
    travelTip: "Late afternoon (3:30 PM to 5:30 PM) is the best time for photography when golden sunlight illuminates the red sandstone carvings; keep food items tucked away from monkeys."
  },
  "banashankari": {
    highlights: "Historic 7th-century temple of Goddess Shakambhari (Banashankari Amma), stone pushkarini (temple pond) surrounded by stone cloistered corridors, and Lamp Towers (Deepa Stambhas).",
    timings: "6:00 AM – 1:00 PM & 4:30 PM – 8:30 PM",
    duration: "1 Hour",
    howToReach: "Located at Cholachagudd, 5 km from Badami and 100 km from Hubballi along the Badami road.",
    travelTip: "Special turmeric and kumkuma pooja happens on Tuesdays and Fridays; visit the temple pushkarini for peaceful architectural views."
  },
  "pattadakal": {
    highlights: "UNESCO World Heritage complex showcasing the harmonious synthesis of North Indian Nagara and South Indian Dravidian architectural styles, Virupaksha temple, and Mallikarjuna shrines.",
    timings: "6:00 AM – 6:00 PM",
    duration: "2 to 3 Hours",
    howToReach: "22 km from Badami and 130 km from Hubballi. Easily combined with Badami and Aihole into a single heritage circuit.",
    travelTip: "A paradise for architecture and history lovers; comprehensive ASI signage provides historical context for each temple structure."
  },
  "aihole": {
    highlights: "Renowned as the 'Cradle of Hindu Rock Architecture' featuring over 120 stone temples, uniquely apsidal Durga Temple with peristyle verandas, Lad Khan Temple, and Ravana Phadi cave.",
    timings: "9:00 AM – 5:30 PM",
    duration: "2 to 3 Hours",
    howToReach: "35 km from Badami and 140 km from Hubballi; regular buses and day-hire taxis link Badami, Pattadakal, and Aihole.",
    travelTip: "Don't miss the Durga temple's chariot-like curved apsis and the on-site ASI Archaeological Museum."
  },
  "dandeli": {
    highlights: "Thrilling Grade 3 white-water rafting on the Kali River, jungle wildlife safari, Supa Dam reservoir vistas, kayaking, ziplining, and bird-watching.",
    timings: "7:00 AM – 6:00 PM (Rafting slots: 9:00 AM & 2:00 PM subject to water discharge)",
    duration: "Full Day or Weekend Trip",
    howToReach: "75 km from Hubballi via Alnavar/Haliyal. Nearest railheads are Alnavar (32 km) and Dharwad (55 km).",
    travelTip: "Carry dry-fit clothing, strap-on sports sandals, and waterproof pouches for cameras; rafting operations peak between October and May."
  },
  "syntheri": {
    highlights: "Stunning 300-foot monolithic granite rock formation on the banks of River Kaneri in dense Dandeli reserve forest, deep hollows formed by water erosion, and nesting rock pigeons.",
    timings: "8:30 AM – 5:00 PM",
    duration: "2 Hours",
    howToReach: "32 km from Dandeli town inside the wildlife sanctuary; reachable via forest safari or private vehicle.",
    travelTip: "Descend the stone steps carefully through the forest trail; swimming in the river here is strictly prohibited due to strong underwater currents."
  },
  "jog falls": {
    highlights: "India's renowned second-highest plunge waterfall, dropping 253 meters (830 ft) in four distinct cascades named Raja, Roarer, Rocket, and Rani over the Sharavathi River gorge.",
    timings: "7:00 AM – 7:00 PM (Laser show in the evening)",
    duration: "3 to 4 Hours",
    howToReach: "160 km from Hubballi via Sirsi and Siddapur. Talguppa railway station is 14 km away; well connected from Shimoga.",
    travelTip: "Monsoon and post-monsoon (August to November) showcase maximum water force; the Watkins viewpoint provides clear photographic angles."
  },
  "agumbe": {
    highlights: "Dubbed the 'Cherrapunji of the South', famous for breathtaking sunset viewpoints over the Arabian Sea, dense rainforests, Onake Abbi Falls, and King Cobra research station.",
    timings: "Open throughout daylight hours (Sunset viewpoint best: 4:30 PM – 6:30 PM)",
    duration: "2 to 3 Hours",
    howToReach: "215 km south-west of Hubballi via Sringeri/Thirthahalli route; 90 km from Udupi.",
    travelTip: "Carry an umbrella or raincoat; the hairpin curve viewpoints get misty quickly, so check weather forecasts for clear evening skies."
  },
  "kudremukh": {
    highlights: "Horse-face shaped peak (1,894 m) nestled inside Kudremukh National Park, rolling green shola meadows, mist-covered valleys, and pristine Western Ghats biodiversity.",
    timings: "6:00 AM – 5:00 PM (Trekking permits strictly required from Forest Dept)",
    duration: "Full Day Trek (8–9 Hours round-trip)",
    howToReach: "260 km from Hubballi; accessible via Kalasa or Karkala. Nearest airport is Mangaluru (100 km).",
    travelTip: "Plastic is strictly banned inside the national park; apply for trekking permits online in advance as daily visitor numbers are capped."
  },
  "mullayanagiri": {
    highlights: "Highest peak in Karnataka at 1,930 meters (6,330 ft), scenic drive through coffee estates, small hilltop Shiva shrine, panoramic cloud walks, and thrilling trekking trails.",
    timings: "6:00 AM – 6:00 PM",
    duration: "3 to 4 Hours",
    howToReach: "220 km from Hubballi; 22 km from Chikmagalur town via motorable road followed by around 450 stone steps to the summit.",
    travelTip: "Start early by 6:30 AM to beat afternoon fog and high vehicle traffic along the narrow ghat road."
  },
  "baba budangiri": {
    highlights: "Sacred mountain range associated with Sufi saint Hazrat Dada Hayat Mir Qalandar and Dattatreya, birthplace of Indian coffee cultivation, Manikyadhara Falls, and trekking paths.",
    timings: "8:00 AM – 5:00 PM",
    duration: "2 to 3 Hours",
    howToReach: "30 km from Chikmagalur town and 230 km from Hubballi; winding scenic road through coffee estates.",
    travelTip: "Experience the cool mountain winds and buy authentic locally harvested Arabica coffee beans from estate outlets along the route."
  },
  "mysore palace": {
    highlights: "Grand royal residence of the Wadiyar dynasty, world-famous Indo-Saracenic architecture, Durbar Hall, stained glass ceilings, golden royal howdah, and magnificent Sunday illumination with nearly 100,000 bulbs.",
    timings: "10:00 AM – 5:30 PM (Illumination Sundays & Public Holidays: 7:00 PM – 7:45 PM)",
    duration: "2 to 3 Hours",
    howToReach: "340 km south of Hubballi via NH-48/SH; Mysuru Railway Station is just 2 km away, with direct trains from Hubballi and Bengaluru.",
    travelTip: "Audio guides in multiple languages are available at the entrance; footwear must be deposited at the free security counters before entering palace halls."
  },
  "chamundi": {
    highlights: "Ancient hilltop temple of Goddess Chamundeshwari, commanding panoramic views of Mysuru city, massive 16-foot monolithic Nandi bull statue, and historic 1,000-step stone staircase.",
    timings: "7:30 AM – 2:00 PM & 3:30 PM – 6:00 PM & 7:30 PM – 9:00 PM",
    duration: "1.5 to 2 Hours",
    howToReach: "13 km from Mysuru city centre; frequent KSRTC Chamundi Hill buses ply from Mysuru city bus stand.",
    travelTip: "Early morning visits offer calm darshan and cool weather; stop at the viewpoint halfway up for a panoramic photo of the city layout."
  },
  "abbey falls": {
    highlights: "Picturesque roaring waterfall tumbling from 70 feet amidst lush coffee and pepper plantations, wooden suspension bridge vantage point, and invigorating misty air.",
    timings: "9:00 AM – 5:00 PM",
    duration: "1.5 to 2 Hours",
    howToReach: "8 km from Madikeri town (Coorg), 320 km from Hubballi. Easily reached by private vehicle or taxi from Madikeri.",
    travelTip: "A 500m walk down paved steps through coffee estates leads to the viewing bridge; swimming in the gorge pool is strictly prohibited."
  },
  "raja seat": {
    highlights: "Historic cliffside garden pavilion where Kodagu Kings enjoyed sunsets, commanding sweeping valley vistas, seasonal flower gardens, toy train, and musical fountain.",
    timings: "6:00 AM – 8:00 PM (Musical fountain: 7:00 PM onwards on weekends)",
    duration: "1 to 2 Hours",
    howToReach: "Centrally located in Madikeri town, Coorg. Walking distance from main Madikeri bus stop.",
    travelTip: "Visit around 5:30 PM to watch the mist roll into the deep green valleys as the sun dips below the Western Ghats."
  },
  "belur": {
    highlights: "Masterpiece of 12th-century Hoysala craftsmanship, ornate soapstone sculptures, 42 exquisite Darpanasundari (mirror maiden) bracket figures, and gravity-defying carved ceiling canopies.",
    timings: "7:30 AM – 6:30 PM",
    duration: "2 to 3 Hours",
    howToReach: "270 km from Hubballi; 38 km from Hassan railway station. Frequent buses connect Belur with Hassan and Halebeedu.",
    travelTip: "Engage a certified Karnataka Tourism guide who will use a flashlight to illuminate intricate interior ceiling carvings inside the sanctum."
  },
  "halebidu": {
    highlights: "Twin-shrined Hoysaleshwara temple with over 20,000 relief sculptures on outer friezes depicting elephants, lions, horses, floral scrolls, and epic stories of Mahabharata and Ramayana.",
    timings: "6:30 AM – 6:30 PM",
    duration: "2 Hours",
    howToReach: "16 km from Belur, 32 km from Hassan, and 280 km from Hubballi; easily visited together with Belur.",
    travelTip: "Walk counter-clockwise (pradakshina) around the star-shaped temple base to trace the stone friezes in narrative order."
  },
  "chitradurga": {
    highlights: "Impregnable 'Fort of Seven Rounds' (Elusuttina Kote) built across rocky hills, massive granite gateways, ancient rainwater harvesting reservoirs, and the legendary Obavvana Kindi crevice.",
    timings: "6:00 AM – 6:00 PM",
    duration: "3 to 4 Hours",
    howToReach: "200 km from Hubballi on NH-48 towards Bengaluru. Chitradurga railway station is 2 km from the fort gate.",
    travelTip: "Involves moderate climbing over stone ramps; wear sturdy shoes, carry water bottles, and visit either early morning or late afternoon to avoid midday sun."
  },
  "gol gumbaz": {
    highlights: "Mausoleum of Mohammed Adil Shah featuring the second-largest unsupported dome in the world (44m diameter), astonishing Whispering Gallery that echoes whispers 10+ times, and four minaret towers.",
    timings: "6:00 AM – 6:00 PM",
    duration: "2 Hours",
    howToReach: "195 km north-east of Hubballi via NH-218/NH-50. Vijayapura (Bijapur) railway station is 2 km away.",
    travelTip: "Climb the circular staircase up the octagonal towers to test the whispering acoustic phenomenon in the dome gallery; visit early morning for fewer crowds."
  },
  "st mary": {
    highlights: "Fascinating geological national monument of hexagonal columnar basaltic lava rock formations rising out of the turquoise Arabian Sea, shell-strewn beaches, and crystal clear water.",
    timings: "9:00 AM – 5:00 PM (Ferries operate October to May; closed during heavy monsoon)",
    duration: "3 to 4 Hours",
    howToReach: "Ferry boat takes 20 minutes from Malpe Harbour near Udupi (200 km from Hubballi).",
    travelTip: "Ferry services depend on sea conditions; carry sun protection and slippers; plastic and food waste must be brought back to the mainland."
  },
  "vibhooti": {
    highlights: "Hidden gem perennial multi-tier waterfall tucked inside lush evergreen forests near Yana limestone rocks, limestone water with distinct milky clarity, and serene natural bathing pools.",
    timings: "8:00 AM – 5:00 PM",
    duration: "2 to 3 Hours",
    howToReach: "140 km from Hubballi via Sirsi/Kumta route. Accessible by a scenic 1.5 km forest walk from the parking area.",
    travelTip: "The 15-minute forest walk is refreshing; pack an extra set of clothes and wear sandals with good wet-surface grip."
  }
};

function getPlaceGuide(place) {
  const name = (place.place_name || "").toLowerCase();
  for (const [key, guide] of Object.entries(PLACE_TRAVEL_GUIDES)) {
    if (name.includes(key)) return guide;
  }
  const category = (place.category_name || (Array.isArray(place.categories) ? place.categories.join(" ") : "")).toLowerCase();
  const city = place.city || "Karnataka";
  const dist = Number(place.distance_km);
  const transitDesc = Number.isFinite(dist) && dist >= 0
    ? `${dist} km from Hubballi. Accessible via state highway networks, regional KSRTC buses, and local cabs.`
    : `Located in ${city}. Reachable via regional bus transit and local road network.`;

  if (category.includes("temple")) {
    return {
      highlights: "Historic sacred sanctuary featuring traditional stone carvings, serene sanctum for prayers, and cultural heritage dating back centuries.",
      timings: "6:00 AM – 12:30 PM & 4:30 PM – 8:30 PM",
      duration: "1 to 2 Hours",
      howToReach: transitDesc,
      travelTip: "Modest attire is customary. Early mornings and evening Aarti ceremonies provide the most peaceful experience."
    };
  }
  if (category.includes("beach")) {
    return {
      highlights: "Picturesque shoreline with golden sand, soothing Arabian Sea waves, sunset vistas, and seaside strolling paths.",
      timings: "Open 24 Hours (Best visited 6:00 AM – 6:30 PM)",
      duration: "2 to 4 Hours or Full Day",
      howToReach: transitDesc,
      travelTip: "Check sea tide flags before swimming. Carry sunscreen, beach footwear, and stay hydrated."
    };
  }
  if (category.includes("fall") || category.includes("waterfall")) {
    return {
      highlights: "Spectacular cascades tumbling through scenic forest gorges, lush greenery, mist-shrouded viewpoints, and refreshing nature walks.",
      timings: "7:00 AM – 5:30 PM",
      duration: "2 to 3 Hours",
      howToReach: transitDesc,
      travelTip: "Footwear with good wet grip is recommended along stone trails. Peak flow is experienced from July to November."
    };
  }
  if (category.includes("hill") || category.includes("peak")) {
    return {
      highlights: "Panoramic mountain summits, rolling Western Ghats vistas, mist-covered valleys, refreshing mountain breeze, and scenic trekking trails.",
      timings: "6:00 AM – 6:00 PM",
      duration: "3 to 4 Hours",
      howToReach: transitDesc,
      travelTip: "Wear comfortable shoes and bring a light windcheater. Early morning visits avoid afternoon clouds."
    };
  }
  if (category.includes("wildlife") || category.includes("safari")) {
    return {
      highlights: "Thriving forest biosphere, open-jeep jungle safaris, native wildlife spotting, and rich avian bird-watching trails.",
      timings: "Morning: 6:00 AM – 9:00 AM | Evening: 3:30 PM – 6:00 PM",
      duration: "3 to 4 Hours",
      howToReach: transitDesc,
      travelTip: "Book safari slots in advance. Wear muted, earth-toned clothing and maintain silence during forest drives."
    };
  }
  return {
    highlights: "Remarkable scenic and cultural landmark showcasing Karnataka's rich landscape, architectural wonder, and tranquil surroundings.",
    timings: "8:00 AM – 6:00 PM",
    duration: "2 to 3 Hours",
    howToReach: transitDesc,
    travelTip: "Carry water and sun protection. Photography is welcome during daylight hours."
  };
}

function showPlace(id, fallbackPlace = null) {
  const place = fallbackPlace || currentPlaces.find(item => String(item.place_id) === String(id)) || adminPlaces.find(item => String(item.place_id) === String(id)) || demoPlaces.find(item => String(item.place_id) === String(id));
  if (!place) return;
  const hasDistance = place.distance_km !== null && place.distance_km !== undefined && place.distance_km !== "";
  const startLocModal = getSelectedStartLocation();
  const distanceKm = hasDistance ? Number(place.distance_km) : NaN;
  const distanceLabel = Number.isFinite(distanceKm) && distanceKm >= 0
    ? `${Math.round(distanceKm)} km from ${startLocModal.name} (straight-line)`
    : "Distance unavailable";
  const bestTime = place.best_time_to_visit || "Season not specified";
  const guide = getPlaceGuide(place);
  const isFav = isPlaceFavorited(place.place_id);

  elements.placeDialogContent.innerHTML = `<div class="dialog-visual photo-frame" data-kind="${kindFor(place)}">
    <div class="visual-sun"></div>
    <div class="visual-ridge"></div>
    <img data-place-photo alt="" hidden />
    <span class="image-hint">Destination photo</span>
  </div>
  <div class="dialog-content">
    <p class="photo-credit" data-photo-credit>Finding a photo for this destination…</p>
    <div class="dialog-title-row">
      <div>
        <p class="section-kicker">${escapeHtml(categoriesOf(place).join(" · ") || "DESTINATION")}</p>
        <h2 id="dialogTitle">${escapeHtml(place.place_name)}</h2>
      </div>
      <button type="button" class="dialog-fav-pill ${isFav ? "is-favorited" : ""}" data-fav-place-id="${escapeHtml(place.place_id)}">
        ${isFav ? "♥ Saved to Favorites" : "♡ Add to Favorites"}
      </button>
    </div>
    <p class="place-location">📍 ${escapeHtml(place.city)}${place.state ? `, ${escapeHtml(place.state)}` : ""}</p>
    <p class="place-description">${escapeHtml(place.description || "More destination information will be added by the administrator.")}</p>
    
    <div class="dialog-facts">
      <div class="dialog-fact"><span>Visitor Rating</span><strong>${place.rating !== null && place.rating !== undefined && place.rating !== "" && Number(place.rating) > 0 ? `★ ${Number(place.rating).toFixed(1)} / 5.0` : "Not rated"}</strong></div>
      <div class="dialog-fact"><span>Popularity</span><strong>${place.popularity !== null && place.popularity !== undefined && place.popularity !== "" && Number.isFinite(Number(place.popularity)) ? `${Number(place.popularity)} / 100` : "Not listed"}</strong></div>
      <div class="dialog-fact"><span>Entry Fee</span><strong>${feeLabel(place)}</strong></div>
      <div class="dialog-fact"><span>Distance</span><strong>${distanceLabel}</strong></div>
      <div class="dialog-fact"><span>Best Season</span><strong>${escapeHtml(bestTime)}</strong></div>
      <div class="dialog-fact"><span>Category</span><strong>${escapeHtml(categoriesOf(place).join(", "))}</strong></div>
    </div>

    <div class="destination-guide">
      <div class="guide-section">
        <h3>✨ Highlights &amp; Key Experiences</h3>
        <p class="guide-highlights">${escapeHtml(guide.highlights)}</p>
      </div>

      <div class="guide-grid">
        <div class="guide-card">
          <div class="guide-icon">🕒</div>
          <div class="guide-card-content">
            <span class="guide-card-label">Visiting Timings</span>
            <strong>${escapeHtml(guide.timings)}</strong>
          </div>
        </div>

        <div class="guide-card">
          <div class="guide-icon">⏳</div>
          <div class="guide-card-content">
            <span class="guide-card-label">Ideal Visit Duration</span>
            <strong>${escapeHtml(guide.duration)}</strong>
          </div>
        </div>

        <div class="guide-card">
          <div class="guide-icon">🚗</div>
          <div class="guide-card-content">
            <span class="guide-card-label">How to Reach &amp; Transit</span>
            <p>${escapeHtml(guide.howToReach)}</p>
          </div>
        </div>

        <div class="guide-card">
          <div class="guide-icon">💡</div>
          <div class="guide-card-content">
            <span class="guide-card-label">Travel Tips &amp; Advice</span>
            <p>${escapeHtml(guide.travelTip)}</p>
          </div>
        </div>
      </div>
    </div>
  </div>`;
  elements.placeDialog.showModal();
  elements.placeDialogContent.querySelector("[data-fav-place-id]")?.addEventListener("click", event => {
    toggleFavorite(event.currentTarget.dataset.favPlaceId);
  });
  requestPhoto(place, elements.placeDialogContent);
}

async function renderSuggestions() {
  const requestId = ++suggestionRequestId;
  const rawQuery = elements.query.value.trim();
  const query = normalize(rawQuery);
  if (query.length < 2) { elements.suggestions.hidden = true; elements.query.setAttribute("aria-expanded", "false"); return; }

  let matches;
  if (!filterOptionsArePreview) {
    try {
      const response = await fetch(`${API_BASE}/api/places/autocomplete?q=${encodeURIComponent(rawQuery)}`, { headers: { Accept: "application/json" } });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.message || payload.error || `Autocomplete failed (${response.status})`);
      if (!Array.isArray(payload.suggestions)) throw new Error("Engine 2 autocomplete response was invalid");
      matches = payload.suggestions.map(placeForUi);
    } catch {
      matches = demoPlaces.filter(place => normalize(`${place.place_name} ${place.city} ${categoriesOf(place).join(" ")}`).includes(query) || query.split(" ").every(word => normalize(`${place.place_name} ${place.city} ${categoriesOf(place).join(" ")}`).includes(word))).slice(0, 5);
    }
  } else {
    matches = demoPlaces.filter(place => normalize(`${place.place_name} ${place.city} ${categoriesOf(place).join(" ")}`).includes(query) || query.split(" ").every(word => normalize(`${place.place_name} ${place.city} ${categoriesOf(place).join(" ")}`).includes(word))).slice(0, 5);
  }

  if (requestId !== suggestionRequestId) return;
  elements.suggestions.innerHTML = matches.map(place => `<button class="suggestion-item" type="button" role="option" data-suggestion-id="${escapeHtml(place.place_id)}"><span class="suggestion-image photo-frame" data-kind="${kindFor(place)}"><img data-place-photo alt="" hidden /></span><span class="suggestion-label"><strong>${escapeHtml(place.place_name)}</strong><small>${escapeHtml(place.city)} · ${escapeHtml(categoriesOf(place)[0] || "Destination")}</small></span><span class="suggestion-arrow" aria-hidden="true">↗</span></button>`).join("");
  elements.suggestions.hidden = matches.length === 0;
  elements.query.setAttribute("aria-expanded", String(matches.length > 0));
  elements.suggestions.querySelectorAll("[data-suggestion-id]").forEach(button => button.addEventListener("click", async () => {
    const id = button.dataset.suggestionId;
    const place = matches.find(item => String(item.place_id) === id);
    if (!place) return;
    elements.query.value = place.place_name;
    elements.suggestions.hidden = true;
    elements.query.setAttribute("aria-expanded", "false");
    if (filterOptionsArePreview) {
      currentPlaces = demoPlaces;
      currentIsPreview = true;
      showPlace(id);
      return;
    }
    await runSearch();
    const rankedPlace = currentPlaces.find(item => String(item.place_id) === id);
    if (rankedPlace) showPlace(id);
  }));
  elements.suggestions.querySelectorAll(".suggestion-item").forEach(button => {
    const place = matches.find(item => String(item.place_id) === button.dataset.suggestionId);
    if (place) requestPhoto(place, button);
  });
}

function syncCategoryPills(selectedCategory = "") {
  document.querySelectorAll("#quickCategoryPills .category-pill").forEach(pill => {
    pill.classList.toggle("active", (pill.dataset.category || "") === (selectedCategory || ""));
  });
}

function clearFilters() {
  elements.form.reset();
  syncCategoryPills("");
  runSearch();
}

function showToast(message, type = "success", duration = 3500) {
  if (!elements.toast || !message) return;
  // Mount toast inside the top-most open <dialog> so it never hides behind modals/backdrops.
  const openDialogs = document.querySelectorAll("dialog[open]");
  const host = openDialogs.length ? openDialogs[openDialogs.length - 1] : document.body;
  if (elements.toast.parentElement !== host) {
    host.appendChild(elements.toast);
  }
  const normalizedType = type === "error" ? "error" : (type === "warning" ? "warning" : "success");
  const icon = normalizedType === "error" ? "!" : (normalizedType === "warning" ? "⚠" : "✓");
  elements.toast.className = `toast toast--${normalizedType}`;
  elements.toast.innerHTML = `<span class="toast-icon" aria-hidden="true">${icon}</span><span>${escapeHtml(message)}</span>`;
  void elements.toast.offsetWidth;
  elements.toast.classList.add("show");
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => {
    elements.toast.classList.remove("show");
  }, duration);
}

function showConfirmDialog({ title, message, confirmLabel = "Yes, Logout", cancelLabel = "Cancel" }) {
  const dlg = document.querySelector("#confirmDialog");
  if (!dlg) return Promise.resolve(false);
  document.querySelector("#confirmDialogTitle").textContent = title;
  document.querySelector("#confirmDialogMessage").textContent = message;
  const okBtn = document.querySelector("#confirmOkBtn");
  const cancelBtn = document.querySelector("#confirmCancelBtn");
  okBtn.textContent = confirmLabel;
  cancelBtn.textContent = cancelLabel;
  okBtn.disabled = false;

  return new Promise(resolve => {
    const cleanup = result => {
      okBtn.removeEventListener("click", onOk);
      cancelBtn.removeEventListener("click", onCancel);
      dlg.removeEventListener("cancel", onEsc);
      if (dlg.open) dlg.close();
      resolve(result);
    };
    const onOk = () => cleanup(true);
    const onCancel = () => cleanup(false);
    // Pressing Escape closes the dialog without logging out. Clicking outside does nothing.
    const onEsc = event => { event.preventDefault(); cleanup(false); };
    okBtn.addEventListener("click", onOk);
    cancelBtn.addEventListener("click", onCancel);
    dlg.addEventListener("cancel", onEsc);
    dlg.showModal();
  });
}

function signOutAdmin(message = "") {
  adminToken = "";
  adminPlaces = [];
  sessionStorage.removeItem("yatraAdminToken");
  if (elements.adminDialog?.open) elements.adminDialog.close();
  if (elements.adminSuccessPopup) elements.adminSuccessPopup.hidden = true;
  elements.adminMessage.textContent = message;
  resetPlaceForm();
}

async function readApiJson(response, fallbackMessage) {
  let payload = {};
  try { payload = await response.json(); } catch { payload = {}; }
  if (response.status === 401 || response.status === 403) {
    const message = payload.message || "Your admin session is no longer valid. Please sign in again.";
    signOutAdmin(message);
    const error = new Error(message);
    error.status = response.status;
    throw error;
  }
  if (!response.ok) throw new Error(payload.message || fallbackMessage);
  return payload;
}

async function openAdmin() {
  if (adminToken) {
    try {
      const response = await fetch(`${API_BASE}/auth/session`, {
        headers: { Authorization: `Bearer ${adminToken}` }
      });
      if (!response.ok) throw new Error("Session expired or invalid");
      const session = await response.json();
      if (session.role !== "admin") throw new Error("Unauthorized role");

      // Valid session: open the Admin Dashboard directly
      if (elements.adminLoginDialog?.open) elements.adminLoginDialog.close();
      if (elements.adminSuccessPopup) elements.adminSuccessPopup.hidden = true;
      if (elements.adminTools) elements.adminTools.hidden = false;
      const badge = document.querySelector("#adminTools .auth-pill-badge");
      if (badge && session.username) badge.textContent = `🔒 Authenticated Admin: ${session.username}`;
      elements.adminDialog.showModal();
      switchAdminTab("overview");
      updatePlaceLivePreview();
      await Promise.all([loadAdminOverview(), loadAdminPlaces()]);
      return;
    } catch {
      signOutAdmin();
    }
  }

  // Strictly enforce: unauthenticated state opens ONLY the separate Admin Login box
  if (elements.adminDialog?.open) elements.adminDialog.close();
  elements.adminMessage.textContent = "";
  elements.adminLoginDialog.showModal();
  document.querySelector("#adminPassword")?.focus();
}

function numOr(value, fallback) {
  if (value === "" || value === null || value === undefined) return fallback;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

function haversineKm(lat1, lng1, lat2, lng2) {
  const toRad = deg => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function estimateDistanceFromHubballi(place) {
  const nameLower = String(place.place_name || "").toLowerCase().trim();
  const cityLower = String(place.city || "").toLowerCase().trim();
  let targetCoords = null;
  for (const [key, coords] of Object.entries(PLACE_COORDS_OVERRIDES)) {
    if (nameLower && nameLower.includes(key)) { targetCoords = coords; break; }
  }
  if (!targetCoords && cityLower && KARNATAKA_CITY_COORDS[cityLower]) {
    targetCoords = KARNATAKA_CITY_COORDS[cityLower];
  }
  if (!targetCoords && nameLower) {
    for (const [cityKey, coords] of Object.entries(KARNATAKA_CITY_COORDS)) {
      if (nameLower.includes(cityKey)) { targetCoords = coords; break; }
    }
  }
  if (!targetCoords) return null;
  const [hubLat, hubLng] = KARNATAKA_CITY_COORDS.hubballi;
  if (Math.abs(targetCoords[0] - hubLat) < 0.02 && Math.abs(targetCoords[1] - hubLng) < 0.02) return 0;
  return Math.round(haversineKm(hubLat, hubLng, targetCoords[0], targetCoords[1]) * 1.22);
}

let previewPhotoTimer = null;
let previewPhotoSeq = 0;

function getPlaceFormData() {
  const form = document.querySelector("#placeForm");
  if (!form) return null;
  const placeId = form.elements.place_id?.value.trim() || "";
  const name = form.elements.place_name?.value.trim() || "";
  const city = form.elements.city?.value.trim() || "";
  const state = form.elements.state?.value.trim() || "";
  const categoriesRaw = form.elements.categories?.value.trim() || "";
  const categories = categoriesRaw ? categoriesRaw.split(",").map(c => c.trim()).filter(Boolean) : [];
  const desc = form.elements.description?.value.trim() || "";
  const fee = numOr(form.elements.entry_fee?.value, null);
  const rating = numOr(form.elements.rating?.value, null);
  const rawDistance = numOr(form.elements.distance_km?.value, null);
  const distanceKm = rawDistance !== null ? rawDistance : estimateDistanceFromHubballi({ place_name: name, city });
  const popularity = numOr(form.elements.popularity?.value, null);
  const bestTime = form.elements.best_time_to_visit?.value.trim() || "";

  const existing = placeId ? adminPlaces.find(item => String(item.place_id) === String(placeId)) : null;
  const draft = {
    place_id: placeId || "preview-temp",
    place_name: name,
    city,
    state,
    categories,
    category_name: categories[0] || "",
    description: desc,
    entry_fee: fee,
    rating,
    distance_km: distanceKm,
    popularity,
    best_time_to_visit: bestTime,
    ...(existing?.image_url ? { image_url: existing.image_url } : {})
  };
  const verified = verifiedPhotoFor(draft);
  if (verified && !verified.unavailable && verified.url) {
    draft.image_url = verified.url;
  }
  return draft;
}

function updatePlaceLivePreview() {
  const container = document.querySelector("#adminLivePreviewCard");
  if (!container) return;
  const place = getPlaceFormData();
  if (!place) return;

  container.innerHTML = cardMarkup(place, 0, true);
  const frame = container.querySelector(".photo-frame");
  if (!frame) return;

  if (previewPhotoTimer) {
    clearTimeout(previewPhotoTimer);
    previewPhotoTimer = null;
  }
  const seq = ++previewPhotoSeq;
  const verified = verifiedPhotoFor(place);
  if (verified) {
    requestPhoto(place, frame, { preferCardSize: true });
    return;
  }
  if (!place.place_name || place.place_name.trim().length < 3) {
    setPhotoFallback(frame.querySelector("img[data-place-photo]"), frame, null, "Image unavailable");
    return;
  }
  previewPhotoTimer = setTimeout(() => {
    if (seq !== previewPhotoSeq) return;
    const latestFrame = document.querySelector("#adminLivePreviewCard .photo-frame");
    if (latestFrame) requestPhoto(place, latestFrame, { preferCardSize: true });
  }, 400);
}

function renderAdminPlaces(places) {
  const list = document.querySelector("#adminPlacesList");
  const term = String(document.querySelector("#adminPlacesSearch")?.value || "").trim().toLowerCase();
  const catFilter = String(document.querySelector("#adminPlacesCategory")?.value || "").trim().toLowerCase();
  const filtered = places.filter(p => {
    const matchText = !term || String(p.place_name || "").toLowerCase().includes(term) || String(p.city || "").toLowerCase().includes(term);
    const cats = categoriesOf(p).map(c => c.toLowerCase());
    const matchCat = !catFilter || cats.includes(catFilter);
    return matchText && matchCat;
  });
  if (!filtered.length) {
    list.innerHTML = '<p class="catalogue-empty">No matching place records found.</p>';
    return;
  }
  list.innerHTML = filtered.map(place => {
    const isActive = String(place.status || "ACTIVE").toUpperCase() === "ACTIVE";
    return `<article class="admin-place-row">
      <div>
        <strong>${escapeHtml(place.place_name)} ${isActive ? "" : '<span class="admin-status-pill is-bad">INACTIVE</span>'}</strong>
        <span>${escapeHtml(place.city)} · ${escapeHtml(categoriesOf(place).join(", "))}</span>
      </div>
      <div class="admin-place-actions">
        <button class="text-button" type="button" data-edit-place="${escapeHtml(place.place_id)}">Edit</button>
        <button class="text-button" type="button" data-toggle-place-status="${escapeHtml(place.place_id)}" data-next-status="${isActive ? "INACTIVE" : "ACTIVE"}">${isActive ? "Deactivate" : "Activate"}</button>
        <button class="text-button deactivate-button" type="button" data-delete-place="${escapeHtml(place.place_id)}">Delete</button>
      </div>
    </article>`;
  }).join("");
  list.querySelectorAll("[data-edit-place]").forEach(button => button.addEventListener("click", () => beginEdit(button.dataset.editPlace)));
  list.querySelectorAll("[data-toggle-place-status]").forEach(button => button.addEventListener("click", () => togglePlaceStatus(button.dataset.togglePlaceStatus, button.dataset.nextStatus)));
  list.querySelectorAll("[data-delete-place]").forEach(button => button.addEventListener("click", () => deletePlacePermanently(button.dataset.deletePlace)));
}

async function togglePlaceStatus(placeId, nextStatus) {
  const verb = nextStatus === "ACTIVE" ? "activate" : "deactivate";
  if (!window.confirm(`Are you sure you want to ${verb} this destination?`)) return;
  try {
    const response = await fetch(`${API_BASE}/admin/places/${encodeURIComponent(placeId)}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${adminToken}` },
      body: JSON.stringify({ status: nextStatus })
    });
    await readApiJson(response, `Could not ${verb} place.`);
    showToast(`Place ${nextStatus === "ACTIVE" ? "activated" : "deactivated"}.`);
    await Promise.all([loadAdminPlaces(), loadAdminOverview()]);
    runSearch();
    refreshKarnatakaLiveMap();
  } catch (error) {
    showToast(error.message);
  }
}

async function deletePlacePermanently(placeId) {
  if (!window.confirm("Permanently delete this destination? This cannot be undone.")) return;
  try {
    const response = await fetch(`${API_BASE}/admin/places/${encodeURIComponent(placeId)}?hard=true`, {
      method: "DELETE",
      headers: { Authorization: `Bearer ${adminToken}` }
    });
    await readApiJson(response, "Could not delete place.");
    showToast("Place permanently deleted.");
    await Promise.all([loadAdminPlaces(), loadAdminOverview()]);
    runSearch();
    refreshKarnatakaLiveMap();
  } catch (error) {
    showToast(error.message);
  }
}

async function loadAdminPlaces() {
  const list = document.querySelector("#adminPlacesList");
  list.innerHTML = '<p class="catalogue-empty">Loading place records…</p>';
  try {
    const response = await fetch(`${API_BASE}/admin/places`, { headers: { Accept: "application/json", Authorization: `Bearer ${adminToken}` } });
    const payload = await readApiJson(response, "Could not load place records.");
    adminPlaces = Array.isArray(payload) ? payload : (payload.places || []);
    const catSelect = document.querySelector("#adminPlacesCategory");
    if (catSelect) {
      const cats = [...new Set(adminPlaces.flatMap(p => categoriesOf(p)))].sort();
      catSelect.innerHTML = `<option value="">All categories</option>` + cats.map(c => `<option value="${escapeHtml(c)}">${escapeHtml(c)}</option>`).join("");
    }
    renderAdminPlaces(adminPlaces);
  } catch (error) {
    list.innerHTML = `<p class="catalogue-empty">${escapeHtml(error.message.includes("Failed to fetch") ? "Catalogue management will be available when the Engine 2 API is connected." : error.message)}</p>`;
  }
}

function switchAdminTab(tabName) {
  document.querySelectorAll("[data-admin-tab]").forEach(btn => {
    const active = btn.dataset.adminTab === tabName;
    btn.classList.toggle("active", active);
    btn.setAttribute("aria-selected", String(active));
  });
  document.querySelectorAll("[data-admin-panel]").forEach(panel => {
    panel.hidden = panel.dataset.adminPanel !== tabName;
  });
  if (tabName === "overview") loadAdminOverview();
  if (tabName === "images") loadAdminImages();
  if (tabName === "users") loadAdminUsers();
  if (tabName === "ranking") { loadAdminWeights(); loadAdminAuditLogs(); }
  if (tabName === "security") loadAdminSecurity();
}

async function loadAdminSecurity() {
  const box = document.querySelector("#adminSecurityStatusBox");
  const banner = document.querySelector("#adminSecurityBanner");
  if (!box || !adminToken) return;
  try {
    const res = await fetch(`${API_BASE}/api/admin/security`, { headers: { Authorization: `Bearer ${adminToken}` } });
    const s = await readApiJson(res, "Could not load security status.");
    if (banner) banner.hidden = !s.password_change_required;
    const rows = [
      ["Configuration", s.configured ? "CONFIGURED (scrypt salted hash)" : "INCOMPLETE"],
      ["Password Strength", s.strength_status || "UNKNOWN"],
      ["Breach Check (HIBP)", s.breach_status || "UNKNOWN"],
      ["Last Successful Login", s.last_login_at ? s.last_login_at.replace("T", " ").slice(0, 19) : "First session"],
      ["Failed Login Attempts", String(s.failed_attempts_total ?? 0)],
      ["Session Expires", s.session_expires_at ? s.session_expires_at.replace("T", " ").slice(0, 19) : "Active"]
    ];
    box.innerHTML = rows.map(([k, v]) => `<div class="admin-mini-row"><strong>${escapeHtml(k)}</strong><span>${escapeHtml(v)}</span></div>`).join("");
  } catch (err) {
    box.innerHTML = `<p class="catalogue-empty">${escapeHtml(err.message)}</p>`;
  }
}

async function loadAdminOverview() {
  const grid = document.querySelector("#adminOverviewStats");
  if (!grid || !adminToken) return;
  try {
    const res = await fetch(`${API_BASE}/api/admin/overview`, { headers: { Authorization: `Bearer ${adminToken}` } });
    const d = await readApiJson(res, "Could not load overview.");
    grid.innerHTML = [
      ["Total Places", d.total_places],
      ["Active Places", d.active_places],
      ["Inactive Places", d.inactive_places],
      ["Categories", d.total_categories],
      ["Registered Users", `${d.active_users}/${d.total_users}`],
      ["Missing Images", d.missing_images],
      ["Unverified Images", d.unverified_images],
      ["Database Status", `${d.database} (${d.database === "CONNECTED" ? "MySQL" : "JSON Fallback"})`]
    ].map(([label, val]) => `<div class="admin-stat-card"><span>${escapeHtml(label)}</span><strong>${escapeHtml(String(val))}</strong></div>`).join("");

    const recentPlacesEl = document.querySelector("#adminRecentPlaces");
    if (recentPlacesEl) {
      recentPlacesEl.innerHTML = (d.recent_places || []).map(p => `<div class="admin-mini-row"><strong>${escapeHtml(p.place_name)}</strong><span>${escapeHtml(p.city)} · ${escapeHtml(p.status)}</span></div>`).join("") || '<p class="catalogue-empty">No recent additions.</p>';
    }
    const recentActEl = document.querySelector("#adminRecentActivity");
    if (recentActEl) {
      recentActEl.innerHTML = (d.recent_logs || []).map(l => `<div class="admin-mini-row"><strong>${escapeHtml(l.action_type)}</strong><span>${escapeHtml(l.summary || "")}</span></div>`).join("") || '<p class="catalogue-empty">No activity recorded yet.</p>';
    }
  } catch (err) {
    grid.innerHTML = `<p class="catalogue-empty">${escapeHtml(err.message)}</p>`;
  }
}

async function loadAdminImages() {
  const box = document.querySelector("#adminImagesList");
  if (!box || !adminToken) return;
  box.innerHTML = '<p class="catalogue-empty">Loading images…</p>';
  try {
    const res = await fetch(`${API_BASE}/api/admin/images`, { headers: { Authorization: `Bearer ${adminToken}` } });
    const data = await readApiJson(res, "Could not load images.");
    box.innerHTML = (data.images || []).map(img => {
      const statusClass = img.verification_status === "VERIFIED" ? "is-ok" : (img.verification_status === "MISSING_IMAGE" ? "is-bad" : "is-warn");
      const thumbUrl = img.image_url ? cardImageUrl(img.image_url) : "";
      return `<article class="admin-image-card">
        ${thumbUrl ? `<img class="admin-image-thumb" src="${escapeHtml(thumbUrl)}" alt="${escapeHtml(img.place_name)}" loading="lazy" referrerpolicy="no-referrer" />` : `<div class="admin-image-thumb" style="display:flex;align-items:center;justify-content:center;color:#64748b;font-size:12px;">Image unavailable</div>`}
        <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;">
          <strong>${escapeHtml(img.place_name)}</strong>
          <span class="admin-status-pill ${statusClass}">${escapeHtml(img.verification_status)}</span>
        </div>
        <small style="color:#64748b;">${escapeHtml(img.city)} · Source: ${escapeHtml(img.image_source || "None")}</small>
        <input type="url" value="${escapeHtml(img.image_url || "")}" placeholder="Paste verified Wikimedia/photo URL…" data-img-input="${escapeHtml(img.place_id)}" />
        <button type="button" class="text-button" data-save-img="${escapeHtml(img.place_id)}">Save Verified Image</button>
      </article>`;
    }).join("");
    box.querySelectorAll("[data-save-img]").forEach(btn => {
      btn.addEventListener("click", async () => {
        const id = btn.dataset.saveImg;
        const input = box.querySelector(`[data-img-input="${CSS.escape(id)}"]`);
        const image_url = input?.value.trim() || "";
        btn.disabled = true;
        try {
          const r = await fetch(`${API_BASE}/api/admin/images/${encodeURIComponent(id)}`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json", Authorization: `Bearer ${adminToken}` },
            body: JSON.stringify({ image_url, verification_status: image_url ? "VERIFIED" : "MISSING_IMAGE" })
          });
          await readApiJson(r, "Could not update image.");
          showToast("✓ Destination image updated.");
          loadAdminImages();
          loadAdminOverview();
          runSearch();
        } catch (err) {
          showToast(err.message);
        } finally { btn.disabled = false; }
      });
    });
  } catch (err) {
    box.innerHTML = `<p class="catalogue-empty">${escapeHtml(err.message)}</p>`;
  }
}

async function loadAdminUsers() {
  const box = document.querySelector("#adminUsersList");
  if (!box || !adminToken) return;
  const q = encodeURIComponent(document.querySelector("#adminUsersSearch")?.value.trim() || "");
  try {
    const res = await fetch(`${API_BASE}/api/admin/users?q=${q}`, { headers: { Authorization: `Bearer ${adminToken}` } });
    const data = await readApiJson(res, "Could not load users.");
    if (!data.users?.length) {
      box.innerHTML = '<p class="catalogue-empty">No matching users found.</p>';
      return;
    }
    box.innerHTML = data.users.map(u => {
      const isActive = u.status === "ACTIVE";
      return `<article class="admin-user-row">
        <div class="admin-user-meta">
          <strong>${escapeHtml(u.name)} <span class="admin-status-pill ${isActive ? "is-ok" : "is-bad"}">${escapeHtml(u.status)}</span></strong>
          <small>${escapeHtml(u.email)} · ${escapeHtml(u.city || "City N/A")} · Joined ${escapeHtml(String(u.created_at || "").slice(0, 10))} · ♥ ${u.favorites_count} favorites</small>
        </div>
        <button type="button" class="text-button" data-toggle-user="${escapeHtml(u.user_id)}" data-user-next="${isActive ? "INACTIVE" : "ACTIVE"}">${isActive ? "Deactivate" : "Activate"}</button>
      </article>`;
    }).join("");
    box.querySelectorAll("[data-toggle-user]").forEach(btn => {
      btn.addEventListener("click", async () => {
        const nextStatus = btn.dataset.userNext;
        if (!window.confirm(`Change user status to ${nextStatus}?`)) return;
        const r = await fetch(`${API_BASE}/api/admin/users/${encodeURIComponent(btn.dataset.toggleUser)}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json", Authorization: `Bearer ${adminToken}` },
          body: JSON.stringify({ status: nextStatus })
        });
        await readApiJson(r, "Could not update user.");
        showToast(`User status updated to ${nextStatus}.`);
        loadAdminUsers();
        loadAdminOverview();
      });
    });
  } catch (err) {
    box.innerHTML = `<p class="catalogue-empty">${escapeHtml(err.message)}</p>`;
  }
}

async function loadAdminWeights() {
  const form = document.querySelector("#adminWeightsForm");
  if (!form || !adminToken) return;
  try {
    const res = await fetch(`${API_BASE}/api/admin/weights`, { headers: { Authorization: `Bearer ${adminToken}` } });
    const data = await readApiJson(res, "Could not load weights.");
    const w = data.weights || {};
    form.elements.wRating.value = w.wRating ?? 0.4;
    form.elements.wPopularity.value = w.wPopularity ?? 0.3;
    form.elements.wPreference.value = w.wPreference ?? 0.2;
    form.elements.wDistance.value = w.wDistance ?? 0.1;
    form.elements.wCost.value = w.wCost ?? 0;
  } catch { /* ignore */ }
}

async function loadAdminAuditLogs() {
  const box = document.querySelector("#adminAuditLogsList");
  if (!box || !adminToken) return;
  try {
    const res = await fetch(`${API_BASE}/api/audit-logs?limit=50`, { headers: { Authorization: `Bearer ${adminToken}` } });
    const data = await readApiJson(res, "Could not load audit logs.");
    if (!data.audit_logs?.length) {
      box.innerHTML = '<p class="catalogue-empty">No audit logs recorded yet.</p>';
      return;
    }
    box.innerHTML = data.audit_logs.map(l => `<article class="admin-audit-row">
      <div class="admin-audit-meta">
        <strong>${escapeHtml(l.action_type)}</strong>
        <small>${escapeHtml(l.summary || `Place #${l.place_id || ""}`)} · By ${escapeHtml(l.performed_by || "system")}</small>
      </div>
      <small>${escapeHtml(String(l.performed_at || "").replace("T", " ").slice(0, 19))}</small>
    </article>`).join("");
  } catch (err) {
    box.innerHTML = `<p class="catalogue-empty">${escapeHtml(err.message)}</p>`;
  }
}

function beginEdit(placeId) {
  const place = adminPlaces.find(item => String(item.place_id) === String(placeId));
  if (!place) return;
  const form = document.querySelector("#placeForm");
  form.elements.place_id.value = place.place_id;
  form.elements.place_name.value = place.place_name || "";
  form.elements.city.value = place.city || "";
  form.elements.state.value = place.state || "Karnataka";
  form.elements.categories.value = categoriesOf(place).join(", ");
  form.elements.description.value = place.description || "";
  form.elements.entry_fee.value = place.entry_fee ?? "";
  form.elements.rating.value = place.rating ?? "";
  if (form.elements.distance_km) form.elements.distance_km.value = place.distance_km ?? "";
  if (form.elements.popularity) form.elements.popularity.value = place.popularity ?? "";
  if (form.elements.best_time_to_visit) form.elements.best_time_to_visit.value = place.best_time_to_visit || "";
  document.querySelector("#placeSaveButton").innerHTML = 'Update place <span aria-hidden="true">→</span>';
  const cancelBtn = document.querySelector("#cancelEdit");
  if (cancelBtn) cancelBtn.hidden = false;
  updatePlaceLivePreview();
  document.querySelector("#placeName").focus();
}

async function deactivatePlace(placeId) {
  if (!window.confirm("Deactivate this place? It will no longer appear in public search.")) return;
  try {
    const response = await fetch(`${API_BASE}/admin/places/${encodeURIComponent(placeId)}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${adminToken}` },
      body: JSON.stringify({ status: "INACTIVE" })
    });
    await readApiJson(response, "The place could not be deactivated.");
    showToast("Place deactivated.");
    await loadAdminPlaces();
    runSearch();
    refreshKarnatakaLiveMap();


  } catch (error) {
    showToast(error.message.includes("Failed to fetch") ? "Place management will be available when the Engine 2 API is connected." : error.message);
  }
}

function resetPlaceForm() {
  const form = document.querySelector("#placeForm");
  if (!form) return;
  form.reset();
  form.elements.place_id.value = "";
  if (form.elements.state) form.elements.state.value = "Karnataka";
  if (form.elements.entry_fee) form.elements.entry_fee.value = "";
  if (form.elements.rating) form.elements.rating.value = "";
  if (form.elements.distance_km) form.elements.distance_km.value = "";
  if (form.elements.popularity) form.elements.popularity.value = "";
  if (form.elements.best_time_to_visit) form.elements.best_time_to_visit.value = "";
  document.querySelector("#placeSaveButton").innerHTML = 'Save place <span aria-hidden="true">→</span>';
  const cancelBtn = document.querySelector("#cancelEdit");
  if (cancelBtn) cancelBtn.hidden = true;
  updatePlaceLivePreview();
}

document.querySelectorAll("[data-close-dialog]").forEach(button => button.addEventListener("click", () => button.closest("dialog").close()));
document.querySelector("#adminOpen")?.addEventListener("click", openAdmin);
elements.form.addEventListener("submit", event => { event.preventDefault(); runSearch(); });
elements.query.addEventListener("input", renderSuggestions);
elements.query.addEventListener("keydown", event => {
  if (event.key === "Escape") { elements.suggestions.hidden = true; elements.query.setAttribute("aria-expanded", "false"); }
  if (event.key === "ArrowDown" && !elements.suggestions.hidden) { event.preventDefault(); elements.suggestions.querySelector("button")?.focus(); }
});
elements.suggestions.addEventListener("keydown", event => {
  if (event.key === "Escape") { elements.suggestions.hidden = true; elements.query.setAttribute("aria-expanded", "false"); elements.query.focus(); }
  if (event.key === "ArrowDown" || event.key === "ArrowUp") {
    const buttons = [...elements.suggestions.querySelectorAll("button")];
    const index = buttons.indexOf(document.activeElement);
    const next = event.key === "ArrowDown" ? Math.min(index + 1, buttons.length - 1) : Math.max(index - 1, 0);
    if (buttons[next]) { event.preventDefault(); buttons[next].focus(); }
  }
});
document.addEventListener("click", event => {
  if (!event.target.closest(".search-main-field")) { elements.suggestions.hidden = true; elements.query.setAttribute("aria-expanded", "false"); }
});
[elements.city, elements.category, elements.preference, elements.rating, elements.sort].forEach(control => control.addEventListener("change", runSearch));
elements.category.addEventListener("change", () => syncCategoryPills(elements.category.value));
document.querySelectorAll("#quickCategoryPills .category-pill").forEach(button => {
  button.addEventListener("click", () => {
    elements.category.value = button.dataset.category || "";
    syncCategoryPills(button.dataset.category || "");
    runSearch();
  });
});
elements.budget.addEventListener("change", runSearch);
document.querySelector("#clearFilters").addEventListener("click", clearFilters);
document.querySelector("#emptyClear").addEventListener("click", clearFilters);
document.querySelector("#startLocationFilter")?.addEventListener("change", () => {
  const loc = getSelectedStartLocation();
  showToast(`Starting from ${loc.name} — updating straight-line distances.`, "success", 2500);
  runSearch();
});
document.querySelectorAll(".map-node[data-search]").forEach(node => {
  node.addEventListener("click", () => {
    const term = node.dataset.search;
    if (!term) return;
    elements.query.value = term;
    elements.query.scrollIntoView({ behavior: "smooth", block: "center" });
    runSearch();
  });
});
elements.emptySuggestions.addEventListener("click", event => {
  const optionButton = event.target.closest("[data-option-kind]");
  if (!optionButton) return;
  if (optionButton.dataset.optionKind === "city") elements.city.value = optionButton.dataset.optionValue;
  if (optionButton.dataset.optionKind === "category") elements.category.value = optionButton.dataset.optionValue;
  runSearch();
});

document.querySelector("#adminLoginForm")?.addEventListener("submit", async event => {
  event.preventDefault();
  const formElement = event.currentTarget;
  const submitBtn = document.querySelector("#adminLoginSubmit");
  if (submitBtn?.disabled) return;
  const formData = new FormData(formElement);
  const username = String(formData.get("username") || "").trim();
  const password = String(formData.get("password") || "");
  if (submitBtn) { submitBtn.disabled = true; submitBtn.textContent = "Verifying…"; }
  elements.adminMessage.textContent = "Verifying credentials…";
  try {
    const response = await fetch(`${API_BASE}/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({ username, password })
    });
    const payload = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(payload.message || "Invalid admin credentials.");
    adminToken = payload.token;
    sessionStorage.setItem("yatraAdminToken", adminToken);
    formElement.reset();
    if (formElement.elements.username) formElement.elements.username.value = username || "Vivek";
    elements.adminMessage.textContent = "";
    elements.adminLoginDialog.close();
    if (elements.adminSuccessPopup) {
      const msgP = elements.adminSuccessPopup.querySelector("p");
      if (msgP) msgP.textContent = `Welcome, ${payload.username || username}. Manage destinations, images, users, ranking weights, and audit logs.`;
      elements.adminSuccessPopup.hidden = false;
    }
    const badge = document.querySelector("#adminTools .auth-pill-badge");
    if (badge) badge.textContent = `🔒 Authenticated Admin: ${payload.username || username}`;
    if (elements.adminTools) elements.adminTools.hidden = false;
    const banner = document.querySelector("#adminSecurityBanner");
    if (banner) banner.hidden = !payload.password_change_required;
    if (elements.adminDialog) elements.adminDialog.showModal();
    switchAdminTab("overview");
    updatePlaceLivePreview();
    await Promise.all([loadAdminOverview(), loadAdminPlaces()]);
  } catch (error) {
    elements.adminMessage.textContent = error.message;
  } finally {
    if (submitBtn) { submitBtn.disabled = false; submitBtn.innerHTML = 'Verify &amp; Continue <span aria-hidden="true">→</span>'; }
  }
});

document.querySelectorAll("[data-toggle-pw]").forEach(btn => {
  btn.addEventListener("click", () => {
    const input = document.querySelector(btn.dataset.togglePw);
    if (!input) return;
    const isHidden = input.type === "password";
    input.type = isHidden ? "text" : "password";
    btn.textContent = isHidden ? "Hide" : "Show";
    btn.setAttribute("aria-label", isHidden ? "Hide password" : "Show password");
  });
});

document.querySelectorAll("[data-admin-tab]").forEach(btn => {
  btn.addEventListener("click", () => switchAdminTab(btn.dataset.adminTab));
});

document.querySelector("#adminChangePasswordForm")?.addEventListener("submit", async event => {
  event.preventDefault();
  const form = event.currentTarget;
  const msg = document.querySelector("#adminChangePwMessage");
  const btn = document.querySelector("#adminChangePwBtn");
  if (btn?.disabled) return;
  const data = Object.fromEntries(new FormData(form).entries());
  if (String(data.new_password || "").length < 12) {
    msg.textContent = "New password must be at least 12 characters.";
    return;
  }
  if (data.new_password !== data.confirm_password) {
    msg.textContent = "New password and confirmation do not match.";
    return;
  }
  if (btn) { btn.disabled = true; btn.textContent = "Updating…"; }
  msg.textContent = "Validating strength & screening password…";
  try {
    const res = await fetch(`${API_BASE}/api/admin/change-password`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${adminToken}` },
      body: JSON.stringify(data)
    });
    const payload = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(payload.error || payload.message || "Could not update password.");
    adminToken = payload.token;
    sessionStorage.setItem("yatraAdminToken", adminToken);
    form.reset();
    msg.textContent = "✓ Password updated and old sessions invalidated.";
    const banner = document.querySelector("#adminSecurityBanner");
    if (banner) banner.hidden = true;
    showToast("✓ Admin password updated securely.");
    loadAdminSecurity();
    loadAdminAuditLogs();
  } catch (err) {
    msg.textContent = err.message;
  } finally {
    if (btn) { btn.disabled = false; btn.innerHTML = 'Update Password &amp; Rotate Session <span aria-hidden="true">→</span>'; }
  }
});

document.querySelector("#adminPlacesSearch")?.addEventListener("input", () => renderAdminPlaces(adminPlaces));
document.querySelector("#adminPlacesCategory")?.addEventListener("change", () => renderAdminPlaces(adminPlaces));
document.querySelector("#adminUsersSearch")?.addEventListener("input", () => loadAdminUsers());
document.querySelector("#refreshAuditLogsBtn")?.addEventListener("click", loadAdminAuditLogs);

async function downloadAdminExport(format) {
  if (!adminToken) return;
  try {
    const res = await fetch(`${API_BASE}/api/admin/export?format=${format}`, {
      headers: { Authorization: `Bearer ${adminToken}` }
    });
    if (!res.ok) throw new Error("Export failed.");
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `yatra_places_export.${format}`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    showToast(`✓ Exported ${format.toUpperCase()} catalogue.`);
  } catch (err) {
    showToast(err.message);
  }
}
document.querySelector("#adminExportCsv")?.addEventListener("click", () => downloadAdminExport("csv"));
document.querySelector("#adminExportJson")?.addEventListener("click", () => downloadAdminExport("json"));

function readWeightsFromForm() {
  const form = document.querySelector("#adminWeightsForm");
  if (!form) return null;
  return {
    wRating: Number(form.elements.wRating.value),
    wPopularity: Number(form.elements.wPopularity.value),
    wPreference: Number(form.elements.wPreference.value),
    wDistance: Number(form.elements.wDistance.value),
    wCost: Number(form.elements.wCost.value)
  };
}

document.querySelector("#previewWeightsBtn")?.addEventListener("click", async () => {
  const msg = document.querySelector("#adminWeightsMessage");
  const previewBox = document.querySelector("#adminWeightsPreview");
  const weights = readWeightsFromForm();
  if (!weights || !previewBox) return;
  const sum = Object.values(weights).reduce((a, b) => a + b, 0);
  if (Object.values(weights).some(v => !Number.isFinite(v) || v < 0) || Math.abs(sum - 1) > 0.005) {
    msg.textContent = `Weights must be non-negative and sum to 1.00 (current: ${sum.toFixed(2)}).`;
    previewBox.hidden = true;
    return;
  }
  msg.textContent = "";
  const res = await fetch(`${API_BASE}/api/rank`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ weights, top_k: 5 })
  });
  const data = await res.json();
  previewBox.hidden = false;
  previewBox.innerHTML = (data.results || []).map((p, idx) => `<div class="admin-mini-row"><strong>#${idx + 1} ${escapeHtml(p.place_name)}</strong><span>Score: ${Number(p.composite_score).toFixed(2)} / 5 (★ ${Number(p.rating).toFixed(1)})</span></div>`).join("");
});

document.querySelector("#adminWeightsForm")?.addEventListener("submit", async event => {
  event.preventDefault();
  const msg = document.querySelector("#adminWeightsMessage");
  const weights = readWeightsFromForm();
  const sum = Object.values(weights).reduce((a, b) => a + b, 0);
  if (Object.values(weights).some(v => !Number.isFinite(v) || v < 0) || Math.abs(sum - 1) > 0.005) {
    msg.textContent = `Weights must be non-negative and sum to 1.00 (current: ${sum.toFixed(2)}).`;
    return;
  }
  msg.textContent = "Saving weights…";
  try {
    const res = await fetch(`${API_BASE}/api/admin/weights`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${adminToken}` },
      body: JSON.stringify({ weights })
    });
    await readApiJson(res, "Could not save weights.");
    msg.textContent = "✓ Weights applied.";
    showToast("✓ Ranking weights updated.");
    loadAdminAuditLogs();
    runSearch();
  } catch (err) {
    msg.textContent = err.message;
  }
});

document.querySelector("#closeLoginSuccessPopup")?.addEventListener("click", () => {
  if (elements.adminSuccessPopup) elements.adminSuccessPopup.hidden = true;
});

document.querySelector("#adminLogout")?.addEventListener("click", async () => {
  try {
    await fetch(`${API_BASE}/auth/logout`, {
      method: "POST",
      headers: { Authorization: `Bearer ${adminToken}` }
    });
  } catch {
    /* Token is still removed locally */
  }
  signOutAdmin();
  showToast("You are signed out.");
});

document.querySelector("#placeForm")?.addEventListener("submit", async event => {
  event.preventDefault();
  elements.placeMessage.textContent = "";

  // Strict enforcement: no one can add a place without a valid login
  if (!adminToken) {
    elements.placeMessage.textContent = "Unauthorized: please sign in as an admin to add a place.";
    signOutAdmin();
    return;
  }

  const previewData = getPlaceFormData();
  const formData = new FormData(event.currentTarget);
  const payload = Object.fromEntries(formData.entries());
  const placeId = payload.place_id;
  delete payload.place_id;
  payload.entry_fee = numOr(payload.entry_fee, 0);
  payload.rating = numOr(payload.rating, 4.5);
  payload.distance_km = previewData?.distance_km ?? numOr(payload.distance_km, null);
  payload.popularity = numOr(payload.popularity, 80);
  payload.best_time_to_visit = String(payload.best_time_to_visit || "").trim() || "October to March";
  payload.categories = payload.categories.split(",").map(value => value.trim()).filter(Boolean);
  if (previewData?.image_url) payload.image_url = previewData.image_url;

  try {
    const response = await fetch(placeId ? `${API_BASE}/admin/places/${encodeURIComponent(placeId)}` : `${API_BASE}/admin/places`, {
      method: placeId ? "PATCH" : "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${adminToken}`
      },
      body: JSON.stringify(payload)
    });
    const result = await readApiJson(response, "The place could not be saved.");
    const savedPlace = result.place || { ...payload, place_id: placeId || Date.now() };

    lastAddedPlaceId = savedPlace.place_id;
    showToast(placeId ? `✓ Updated "${savedPlace.place_name}"` : `✨ Added "${savedPlace.place_name}" to catalogue!`);
    resetPlaceForm();
    await loadAdminPlaces();
    await loadFilterOptions();
    await runSearch();
    refreshKarnatakaLiveMap();



    // Close admin modal and immediately display the full travel guide preview of the place mentioned
    elements.adminDialog.close();
    showPlace(savedPlace.place_id, savedPlace);

  } catch (error) {
    if (error.status === 401 || (error.message && error.message.toLowerCase().includes("unauthorized"))) {
      signOutAdmin();
      elements.adminMessage.textContent = "Admin session expired or invalid. Please sign in again.";
    } else {
      elements.placeMessage.textContent = error.message.includes("Failed to fetch")
        ? "Place management will be available when the Engine 2 API is connected."
        : error.message;
    }
  }
});

document.querySelector("#cancelEdit")?.addEventListener("click", resetPlaceForm);

const placeFormElem = document.querySelector("#placeForm");
if (placeFormElem) {
  placeFormElem.addEventListener("input", updatePlaceLivePreview);
  placeFormElem.addEventListener("change", updatePlaceLivePreview);
}

document.querySelector("#adminPreviewGuideBtn")?.addEventListener("click", () => {
  const previewData = getPlaceFormData();
  if (previewData) {
    showPlace(previewData.place_id, previewData);
  }
});

function initHeroVideo() {
  const video = document.querySelector("#ktVideoPlayer");
  const playBtn = document.querySelector("#ktPlayPauseBtn");
  const muteBtn = document.querySelector("#ktMuteBtn");
  if (!video) return;

  if (playBtn) {
    playBtn.addEventListener("click", () => {
      if (video.paused) {
        video.play();
        playBtn.textContent = "⏸";
      } else {
        video.pause();
        playBtn.textContent = "▶";
      }
    });
  }

  if (muteBtn) {
    muteBtn.addEventListener("click", () => {
      video.muted = !video.muted;
      muteBtn.textContent = video.muted ? "🔇" : "🔊";
    });
  }
}

initHeroVideo();
loadFilterOptions().finally(runSearch);

/* ========================================================
   KARNATAKA LIVE MAP (All Live Places)
   ======================================================== */
const KARNATAKA_CITY_COORDS = {
  "hubballi": [15.3647, 75.1240],
  "hubli": [15.3647, 75.1240],
  "dharwad": [15.4589, 75.0078],
  "hampi": [15.3350, 76.4600],
  "hospet": [15.2689, 76.3909],
  "hosapete": [15.2689, 76.3909],
  "badami": [15.9189, 75.6767],
  "pattadakal": [15.9489, 75.8167],
  "aihole": [16.0196, 75.8825],
  "vijayapura": [16.8302, 75.7100],
  "bijapur": [16.8302, 75.7100],
  "gokarna": [14.5479, 74.3188],
  "murudeshwar": [14.0942, 74.4845],
  "kumta": [14.4285, 74.4184],
  "yellapur": [14.9628, 74.7124],
  "dandeli": [15.2361, 74.6173],
  "sirsi": [14.6196, 74.8354],
  "ulavi": [15.0061, 74.5131],
  "banavasi": [14.5346, 75.0165],
  "shivamogga": [13.9299, 75.5681],
  "chikkamagaluru": [13.3161, 75.7720],
  "chikmagalur": [13.3161, 75.7720],
  "chitradurga": [14.2251, 76.3980],
  "belur": [13.1623, 75.8648],
  "halebidu": [13.2127, 75.9942],
  "halebeedu": [13.2127, 75.9942],
  "hassan": [13.0033, 76.1004],
  "mysuru": [12.2958, 76.6394],
  "mysore": [12.2958, 76.6394],
  "madikeri": [12.4244, 75.7382],
  "coorg": [12.4244, 75.7382],
  "kodagu": [12.4244, 75.7382],
  "bandipur": [11.6664, 76.6285],
  "udupi": [13.3409, 74.7421],
  "mangaluru": [12.9141, 74.8560],
  "mangalore": [12.9141, 74.8560],
  "bengaluru": [12.9716, 77.5946],
  "bangalore": [12.9716, 77.5946],
  "karwar": [14.8136, 74.1297],
  "belagavi": [15.8497, 74.4977],
  "kalaburagi": [17.3297, 76.8343],
  "bidar": [17.9104, 77.5199],
  "ballari": [15.1394, 76.9214]
};

const PLACE_COORDS_OVERRIDES = {
  "jog falls": [14.2294, 74.8124],
  "agumbe": [13.5087, 75.0959],
  "mullayanagiri": [13.3909, 75.7213],
  "baba budangiri": [13.4372, 75.7747],
  "kudremukh": [13.2226, 75.2496],
  "hebbe falls": [13.5416, 75.7248],
  "sathodi falls": [15.0592, 74.5975],
  "magod falls": [14.8473, 74.7495],
  "yana": [14.5882, 74.5597],
  "vibhooti": [14.5819, 74.5210],
  "om beach": [14.5196, 74.3228],
  "kudle beach": [14.5342, 74.3144],
  "st. mary": [13.3792, 74.6731],
  "malpe": [13.3522, 74.7037],
  "abbey falls": [12.4563, 75.7166],
  "raja seat": [12.4161, 75.7365],
  "raja's seat": [12.4161, 75.7365],
  "chamundi": [12.2725, 76.6708],
  "mysore palace": [12.3052, 76.6552],
  "unkal lake": [15.3792, 75.1111],
  "nrupatunga": [15.3746, 75.1433],
  "sadhankeri": [15.4487, 74.9963],
  "virupaksha": [15.3350, 76.4596],
  "vijaya vittala": [15.3422, 76.4754],
  "gol gumbaz": [16.8303, 75.7361]
};

let karnatakaMap = null;
let karnatakaMarkersLayer = null;
let lastLiveMapPlaces = [];

function coordsForPlace(place, index) {
  const lat = Number(place.latitude ?? place.lat);
  const lng = Number(place.longitude ?? place.lng);
  if (Number.isFinite(lat) && Number.isFinite(lng) && lat !== 0 && lng !== 0) {
    return [lat, lng];
  }
  const nameLower = String(place.place_name || "").toLowerCase();
  for (const [key, coords] of Object.entries(PLACE_COORDS_OVERRIDES)) {
    if (nameLower.includes(key)) return coords;
  }
  const cityKey = String(place.city || "").trim().toLowerCase();
  const base = KARNATAKA_CITY_COORDS[cityKey] || [14.6, 75.7];
  // Small deterministic offset so places in the same city do not stack invisibly
  const angle = ((Number(place.place_id) || index + 1) * 137.5) * (Math.PI / 180);
  const radius = 0.008;
  return [base[0] + Math.sin(angle) * radius, base[1] + Math.cos(angle) * radius];
}

function initKarnatakaLiveMap() {
  const container = document.querySelector("#karnatakaLiveMap");
  if (!container || typeof L === "undefined") return null;
  if (!karnatakaMap) {
    karnatakaMap = L.map(container, { scrollWheelZoom: false }).setView([14.5204, 75.7224], 7);
    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: "&copy; OpenStreetMap contributors",
      maxZoom: 18
    }).addTo(karnatakaMap);
    karnatakaMarkersLayer = L.layerGroup().addTo(karnatakaMap);
  }
  return karnatakaMap;
}

function renderLiveMapMarkers(places) {
  const map = initKarnatakaLiveMap();
  const countEl = document.querySelector("#liveMapCount");
  if (!map || !karnatakaMarkersLayer) return;

  lastLiveMapPlaces = places;
  karnatakaMarkersLayer.clearLayers();
  const bounds = [];

  places.forEach((place, index) => {
    const [lat, lng] = coordsForPlace(place, index);
    bounds.push([lat, lng]);
    const category = categoriesOf(place)[0] || "Destination";
    const ratingText = Number(place.rating) > 0 ? `★ ${Number(place.rating).toFixed(1)}` : "Unrated";

    const marker = L.circleMarker([lat, lng], {
      radius: 8,
      fillColor: "#1b4332",
      color: "#ffffff",
      weight: 2,
      opacity: 1,
      fillOpacity: 0.92
    });

    const popupHtml = `
      <div class="live-map-popup">
        <div class="live-map-popup-cat">${escapeHtml(category)} · ${ratingText}</div>
        <h4>${escapeHtml(place.place_name)}</h4>
        <p>📍 ${escapeHtml(place.city)}${place.state ? `, ${escapeHtml(place.state)}` : ""} · ${feeLabel(place)}</p>
        <button type="button" class="live-map-popup-btn" data-map-place-id="${escapeHtml(place.place_id)}">View Details →</button>
      </div>
    `;
    marker.bindPopup(popupHtml);
    marker.on("popupopen", () => {
      const btn = document.querySelector(`.live-map-popup-btn[data-map-place-id="${CSS.escape(String(place.place_id))}"]`);
      if (btn) {
        btn.addEventListener("click", () => showPlace(place.place_id, place));
      }
    });
    marker.addTo(karnatakaMarkersLayer);
  });

  if (countEl) {
    countEl.textContent = `● ${places.length} Live ${places.length === 1 ? "Place" : "Places"} Mapped`;
  }
  if (bounds.length) {
    map.fitBounds(bounds, { padding: [36, 36], maxZoom: 11 });
  }
}

async function refreshKarnatakaLiveMap() {
  try {
    const response = await fetch(`${API_BASE}/api/places`, { headers: { Accept: "application/json" } });
    if (response.ok) {
      const payload = await response.json();
      const livePlaces = Array.isArray(payload.places) ? payload.places.map(placeForUi) : [];
      if (livePlaces.length) {
        renderLiveMapMarkers(livePlaces);
        return;
      }
    }
  } catch {
    /* Fall back to currentPlaces or demoPlaces */
  }
  const fallback = currentPlaces.length ? currentPlaces : demoPlaces;
  renderLiveMapMarkers(fallback);
}

document.querySelector("#exploreKarnatakaBtn")?.addEventListener("click", event => {
  event.preventDefault();
  const mapSection = document.querySelector("#karnataka-live-map");
  if (!mapSection) return;
  mapSection.scrollIntoView({ behavior: "smooth", block: "start" });
  setTimeout(() => {
    if (karnatakaMap) karnatakaMap.invalidateSize();
    refreshKarnatakaLiveMap();


  }, 350);
});

document.querySelector("#liveMapFitBtn")?.addEventListener("click", () => {
  if (karnatakaMap) karnatakaMap.invalidateSize();
  renderLiveMapMarkers(lastLiveMapPlaces.length ? lastLiveMapPlaces : (currentPlaces.length ? currentPlaces : demoPlaces));
});

refreshKarnatakaLiveMap();

/* ========================================================
   USER LOGIN, PROFILE DETAILS & PER-USER FAVORITES
   ======================================================== */
function updateUserUi() {
  const userBtn = document.querySelector("#userOpenBtn");
  const userLabel = document.querySelector("#userPillLabel");
  const favCountEl = document.querySelector("#favPillCount");
  const favCount = currentUser && Array.isArray(currentUser.favorites) ? currentUser.favorites.length : 0;

  if (userLabel && userBtn) {
    if (currentUser) {
      const firstName = String(currentUser.name || "User").trim().split(/\s+/)[0];
      userLabel.textContent = firstName;
      userBtn.classList.add("is-signed-in");
    } else {
      userLabel.textContent = "Login";
      userBtn.classList.remove("is-signed-in");
    }
  }
  if (favCountEl) favCountEl.textContent = String(favCount);

  // Sync all heart buttons on cards and open modal
  document.querySelectorAll(".fav-heart-btn[data-fav-place-id]").forEach(btn => {
    const fav = isPlaceFavorited(btn.dataset.favPlaceId);
    btn.classList.toggle("is-favorited", fav);
    btn.textContent = fav ? "♥" : "♡";
    btn.setAttribute("aria-pressed", String(fav));
    btn.setAttribute("aria-label", fav ? "Remove from favorites" : "Add to favorites");
  });

  document.querySelectorAll(".dialog-fav-pill[data-fav-place-id]").forEach(btn => {
    const fav = isPlaceFavorited(btn.dataset.favPlaceId);
    btn.classList.toggle("is-favorited", fav);
    btn.textContent = fav ? "♥ Saved to Favorites" : "♡ Add to Favorites";
  });

  renderUserProfileAndFavorites();
}

function renderUserProfileAndFavorites() {
  if (!currentUser) return;
  const heading = document.querySelector("#userProfileNameHeading");
  if (heading) heading.textContent = currentUser.name ? currentUser.name : "My Account";

  const profileForm = document.querySelector("#userProfileForm");
  if (profileForm) {
    profileForm.elements.name.value = currentUser.name || "";
    profileForm.elements.email.value = currentUser.email || "";
    profileForm.elements.city.value = currentUser.city || "";
    profileForm.elements.phone.value = currentUser.phone || "";
  }

  const prefsForm = document.querySelector("#userPreferencesForm");
  if (prefsForm) {
    const prefs = currentUser.preferences || {};
    if (prefsForm.elements.pref_category) prefsForm.elements.pref_category.value = String(prefs.category_id ?? 0);
    if (prefsForm.elements.pref_budget) prefsForm.elements.pref_budget.value = prefs.max_budget >= 0 ? String(prefs.max_budget) : "";
    if (prefsForm.elements.pref_rating) prefsForm.elements.pref_rating.value = prefs.min_rating > 0 ? String(prefs.min_rating) : "";
    if (prefsForm.elements.pref_distance) prefsForm.elements.pref_distance.value = prefs.max_distance >= 0 ? String(prefs.max_distance) : "";
  }

  const recentEl = document.querySelector("#userRecentSearches");
  if (recentEl) {
    const searches = Array.isArray(currentUser.recent_searches) ? currentUser.recent_searches : [];
    if (!searches.length) {
      recentEl.innerHTML = '<p class="catalogue-empty">No recent searches yet.</p>';
    } else {
      recentEl.innerHTML = searches.map(term => `<button type="button" class="user-recent-chip" data-recent-q="${escapeHtml(term)}">${escapeHtml(term)}</button>`).join("");
      recentEl.querySelectorAll("[data-recent-q]").forEach(btn => {
        btn.addEventListener("click", () => {
          elements.userDialog?.close();
          elements.query.value = btn.dataset.recentQ;
          elements.query.scrollIntoView({ behavior: "smooth", block: "center" });
          runSearch();
        });
      });
    }
  }

  const favIds = Array.isArray(currentUser.favorites) ? currentUser.favorites : [];
  const countSpan = document.querySelector("#userFavoritesCount");
  if (countSpan) countSpan.textContent = String(favIds.length);

  const listEl = document.querySelector("#userFavoritesList");
  if (!listEl) return;

  if (!favIds.length) {
    listEl.innerHTML = '<p class="catalogue-empty">No favorite places saved yet. Click the ♥ icon on any place to save it here.</p>';
    return;
  }

  const pool = [...lastLiveMapPlaces, ...currentPlaces, ...demoPlaces];
  listEl.innerHTML = favIds.map(id => {
    const place = pool.find(p => String(p.place_id) === String(id));
    const name = place ? place.place_name : `Destination #${id}`;
    const city = place ? place.city : "Karnataka";
    return `<article class="user-fav-row">
      <div class="user-fav-info">
        <strong>♥ ${escapeHtml(name)}</strong>
        <span>📍 ${escapeHtml(city)}</span>
      </div>
      <div class="user-fav-actions">
        <button type="button" class="user-fav-view-btn" data-fav-view="${escapeHtml(id)}">View</button>
        <button type="button" class="user-fav-remove-btn" data-fav-remove="${escapeHtml(id)}">Remove</button>
      </div>
    </article>`;
  }).join("");

  listEl.querySelectorAll("[data-fav-view]").forEach(btn => {
    btn.addEventListener("click", () => {
      elements.userDialog?.close();
      showPlace(btn.dataset.favView);
    });
  });

  listEl.querySelectorAll("[data-fav-remove]").forEach(btn => {
    btn.addEventListener("click", () => toggleFavorite(btn.dataset.favRemove));
  });
}

function switchUserAuthTab(mode) {
  const loginTab = document.querySelector("#tabUserLogin");
  const regTab = document.querySelector("#tabUserRegister");
  const loginForm = document.querySelector("#userLoginForm");
  const regForm = document.querySelector("#userRegisterForm");
  const isLogin = mode === "login";

  loginTab?.classList.toggle("active", isLogin);
  loginTab?.setAttribute("aria-selected", String(isLogin));
  regTab?.classList.toggle("active", !isLogin);
  regTab?.setAttribute("aria-selected", String(!isLogin));
  if (loginForm) loginForm.hidden = !isLogin;
  if (regForm) regForm.hidden = isLogin;
  if (elements.userAuthMessage) elements.userAuthMessage.textContent = "";
  const loginErr = document.querySelector("#userLoginError");
  if (loginErr) { loginErr.textContent = ""; loginErr.hidden = true; }
}

function switchUserProfileTab(tab = "profile") {
  const tabs = {
    profile: { btn: document.querySelector("#userTabProfile"), panel: document.querySelector("#userPanelProfile") },
    favorites: { btn: document.querySelector("#userTabFavorites"), panel: document.querySelector("#userPanelFavorites") },
    preferences: { btn: document.querySelector("#userTabPreferences"), panel: document.querySelector("#userPanelPreferences") }
  };
  Object.entries(tabs).forEach(([key, entry]) => {
    const active = key === tab;
    entry.btn?.classList.toggle("active", active);
    entry.btn?.setAttribute("aria-selected", String(active));
    if (entry.panel) entry.panel.hidden = !active;
  });
}

let userProfileCloseTimer;

function openUserDialog(notice = "", tab = "profile") {
  if (!elements.userDialog) return;
  window.clearTimeout(userProfileCloseTimer);
  if (currentUser) {
    if (elements.userAuthView) elements.userAuthView.hidden = true;
    if (elements.userProfileView) elements.userProfileView.hidden = false;
    if (elements.userProfileMessage) elements.userProfileMessage.textContent = "";
    const prefsMsg = document.querySelector("#userPrefsMessage");
    if (prefsMsg) prefsMsg.textContent = "";
    renderUserProfileAndFavorites();
    switchUserProfileTab(tab);
  } else {
    if (elements.userAuthView) elements.userAuthView.hidden = false;
    if (elements.userProfileView) elements.userProfileView.hidden = true;
    switchUserAuthTab("login");
    if (elements.userAuthMessage && notice) elements.userAuthMessage.textContent = notice;
  }
  elements.userDialog.showModal();
}

async function toggleFavorite(placeId) {
  if (!placeId) return;
  if (!currentUser || !userToken) {
    pendingFavoritePlaceId = placeId;
    openUserDialog("Please sign in or create an account to save places to your favorites.");
    return;
  }
  try {
    const response = await fetch(`${API_BASE}/api/users/favorites/toggle`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${userToken}`
      },
      body: JSON.stringify({ place_id: String(placeId) })
    });
    const payload = await response.json();
    if (response.status === 401) {
      signOutUser();
      pendingFavoritePlaceId = placeId;
      openUserDialog("Session expired. Please sign in again.");
      return;
    }
    if (!response.ok) throw new Error(payload.message || "Could not update favorites.");
    currentUser.favorites = Array.isArray(payload.favorites) ? payload.favorites : [];
    updateUserUi();
    showToast(payload.favorited ? "♥ Saved to your favorites!" : "Removed from favorites.");
  } catch (error) {
    showToast(error.message || "Could not update favorites.");
  }
}

function signOutUser() {
  userToken = "";
  currentUser = null;
  pendingFavoritePlaceId = null;
  sessionStorage.removeItem("yatraUserToken");
  updateUserUi();
}

async function restoreUserSession() {
  if (!userToken) {
    updateUserUi();
    return;
  }
  try {
    const response = await fetch(`${API_BASE}/api/users/me`, {
      headers: { Authorization: `Bearer ${userToken}` }
    });
    if (!response.ok) throw new Error("Session invalid");
    const payload = await response.json();
    currentUser = payload.user || null;
  } catch {
    signOutUser();
  }
  updateUserUi();
}

async function completeUserAuth(payload, isRegister) {
  userToken = payload.token;
  currentUser = payload.user;
  sessionStorage.setItem("yatraUserToken", userToken);

  if (isRegister) {
    // New accounts must always start completely empty (no default favorites or preferences).
    pendingFavoritePlaceId = null;
  } else if (pendingFavoritePlaceId) {
    const favId = pendingFavoritePlaceId;
    pendingFavoritePlaceId = null;
    await toggleFavorite(favId);
  }

  updateUserUi();
  if (elements.userAuthView) elements.userAuthView.hidden = true;
  if (elements.userProfileView) elements.userProfileView.hidden = false;
  switchUserProfileTab("profile");
  showToast(isRegister ? `Account created. Welcome, ${currentUser.name}!` : "Login successful! Welcome to YATRA.", "success");
}

document.querySelector("#userOpenBtn")?.addEventListener("click", () => openUserDialog("", "profile"));
document.querySelector("#favoritesOpenBtn")?.addEventListener("click", () => {
  if (!currentUser) {
    openUserDialog("Sign in to view your saved favorite places.");
  } else {
    openUserDialog("", "favorites");
  }
});
document.querySelector("#userTabProfile")?.addEventListener("click", () => switchUserProfileTab("profile"));
document.querySelector("#userTabFavorites")?.addEventListener("click", () => switchUserProfileTab("favorites"));
document.querySelector("#userTabPreferences")?.addEventListener("click", () => switchUserProfileTab("preferences"));
document.querySelector("#tabUserLogin")?.addEventListener("click", () => switchUserAuthTab("login"));
document.querySelector("#tabUserRegister")?.addEventListener("click", () => switchUserAuthTab("register"));

document.querySelector("#userLoginForm")?.addEventListener("submit", async event => {
  event.preventDefault();
  const formEl = event.currentTarget;
  const submitBtn = document.querySelector("#userLoginSubmit");
  const loginErr = document.querySelector("#userLoginError");
  if (submitBtn?.disabled) return;
  if (loginErr) { loginErr.textContent = ""; loginErr.hidden = true; }
  const data = Object.fromEntries(new FormData(formEl).entries());
  if (submitBtn) { submitBtn.disabled = true; submitBtn.textContent = "Signing in…"; }
  if (elements.userAuthMessage) elements.userAuthMessage.textContent = "";
  try {
    const response = await fetch(`${API_BASE}/api/users/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data)
    });
    const payload = await response.json();
    if (!response.ok) {
      const errMsg = response.status === 401
        ? "Invalid email or password. Please check your credentials and try again."
        : (payload.message || "Login failed. Please try again.");
      throw new Error(errMsg);
    }
    formEl.reset();
    await completeUserAuth(payload, false);
  } catch (error) {
    const msg = error.message || "Invalid email or password. Please check your credentials and try again.";
    if (loginErr) { loginErr.textContent = msg; loginErr.hidden = false; }
    if (formEl.elements.password) formEl.elements.password.value = "";
    showToast(msg, "error");
  } finally {
    if (submitBtn) { submitBtn.disabled = false; submitBtn.innerHTML = 'Sign In <span aria-hidden="true">→</span>'; }
  }
});

document.querySelector("#userRegisterForm")?.addEventListener("submit", async event => {
  event.preventDefault();
  const formEl = event.currentTarget;
  const submitBtn = document.querySelector("#userRegisterSubmit");
  if (submitBtn?.disabled) return;
  const data = Object.fromEntries(new FormData(formEl).entries());
  if (String(data.password || "").length < 6 || !/[a-zA-Z]/.test(data.password) || !/[0-9]/.test(data.password)) {
    elements.userAuthMessage.textContent = "Password must be at least 6 characters and include both letters and numbers.";
    return;
  }
  if (data.password !== data.confirm_password) {
    elements.userAuthMessage.textContent = "Password and confirm password do not match.";
    return;
  }
  if (submitBtn) { submitBtn.disabled = true; submitBtn.textContent = "Creating account…"; }
  elements.userAuthMessage.textContent = "Creating account…";
  try {
    const response = await fetch(`${API_BASE}/api/users/register`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data)
    });
    const payload = await response.json();
    if (!response.ok) throw new Error(payload.message || "Could not create account.");
    formEl.reset();
    await completeUserAuth(payload, true);
  } catch (error) {
    const msg = error.message || "Invalid email or password.";
    elements.userAuthMessage.textContent = msg;
    showToast(msg, "error");
  } finally {
    if (submitBtn) { submitBtn.disabled = false; submitBtn.innerHTML = 'Create Account <span aria-hidden="true">→</span>'; }
  }
});

document.querySelector("#userProfileForm")?.addEventListener("submit", async event => {
  event.preventDefault();
  if (!userToken) return;
  const formEl = event.currentTarget;
  const data = {
    name: formEl.elements.name.value.trim(),
    city: formEl.elements.city.value.trim(),
    phone: formEl.elements.phone.value.trim()
  };
  if (elements.userProfileMessage) elements.userProfileMessage.textContent = "Saving…";
  try {
    const response = await fetch(`${API_BASE}/api/users/me`, {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${userToken}`
      },
      body: JSON.stringify(data)
    });
    const payload = await response.json();
    if (!response.ok) throw new Error(payload.message || "Could not update profile.");
    currentUser = payload.user;
    updateUserUi();
    if (elements.userProfileMessage) elements.userProfileMessage.textContent = "Saved.";
    showToast("Profile details saved.");
  } catch (error) {
    if (elements.userProfileMessage) elements.userProfileMessage.textContent = error.message;
  }
});

document.querySelector("#userPreferencesForm")?.addEventListener("submit", async event => {
  event.preventDefault();
  if (!userToken) return;
  const formEl = event.currentTarget;
  const prefsMsg = document.querySelector("#userPrefsMessage");
  const data = {
    preferences: {
      category_id: Number(formEl.elements.pref_category?.value || 0),
      max_budget: formEl.elements.pref_budget?.value !== "" ? Number(formEl.elements.pref_budget.value) : -1,
      min_rating: formEl.elements.pref_rating?.value !== "" ? Number(formEl.elements.pref_rating.value) : 0,
      max_distance: formEl.elements.pref_distance?.value !== "" ? Number(formEl.elements.pref_distance.value) : -1
    }
  };
  if (prefsMsg) prefsMsg.textContent = "Saving…";
  try {
    const response = await fetch(`${API_BASE}/api/users/me`, {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${userToken}`
      },
      body: JSON.stringify(data)
    });
    const payload = await response.json();
    if (!response.ok) throw new Error(payload.message || "Could not save preferences.");
    currentUser = payload.user;
    updateUserUi();
    if (prefsMsg) prefsMsg.textContent = "Preferences saved.";
    showToast("Travel preferences saved.");
  } catch (error) {
    if (prefsMsg) prefsMsg.textContent = error.message;
  }
});

document.querySelector("#applyUserPrefsBtn")?.addEventListener("click", () => {
  if (!currentUser?.preferences) return;
  const prefs = currentUser.preferences;
  if (elements.preference) {
    const matchedCat = prefs.category_id
      ? [...categoryIdsByName].find(([, id]) => id === Number(prefs.category_id))?.[0]
      : "";
    elements.preference.value = matchedCat || "";
  }
  if (elements.budget) elements.budget.value = prefs.max_budget >= 0 ? String(prefs.max_budget) : "";
  if (elements.rating) elements.rating.value = prefs.min_rating > 0 ? String(prefs.min_rating) : "";
  elements.userDialog?.close();
  elements.query.scrollIntoView({ behavior: "smooth", block: "center" });
  runSearch();
  showToast("✓ Applied your saved travel preferences.");
});

document.querySelector("#userQuickSearchBtn")?.addEventListener("click", () => {
  elements.userDialog?.close();
  elements.query.scrollIntoView({ behavior: "smooth", block: "center" });
  elements.query.focus();
});

document.querySelector("#userDialog")?.addEventListener("close", () => {
  window.clearTimeout(userProfileCloseTimer);
  if (elements.toast && elements.toast.parentElement !== document.body) {
    document.body.appendChild(elements.toast);
  }
});

let userLoggingOut = false;
document.querySelector("#userLogoutBtn")?.addEventListener("click", async () => {
  if (userLoggingOut) return;
  const confirmed = await showConfirmDialog({
    title: "Confirm Logout",
    message: "Are you sure you want to log out of YATRA?",
    confirmLabel: "Yes, Logout",
    cancelLabel: "Cancel"
  });
  if (!confirmed) return;

  userLoggingOut = true;
  const btn = document.querySelector("#userLogoutBtn");
  if (btn) btn.disabled = true;
  try {
    const res = await fetch(`${API_BASE}/api/users/logout`, {
      method: "POST",
      headers: { Authorization: `Bearer ${userToken}` }
    });
    if (!res.ok) {
      const payload = await res.json().catch(() => ({}));
      throw new Error(payload.message || "Logout failed. Please try again.");
    }
    signOutUser();
    if (elements.userDialog?.open) elements.userDialog.close();
    showToast("You have been logged out successfully.", "success");
  } catch (error) {
    showToast(error.message || "Logout failed. Please try again.", "error");
  } finally {
    userLoggingOut = false;
    if (btn) btn.disabled = false;
  }
});

restoreUserSession();

const goTopBtn = document.querySelector("#goTopBtn");
function updateGoTopVisibility() {
  if (!goTopBtn) return;
  const maxScroll = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
  const ratio = maxScroll > 0 ? window.scrollY / maxScroll : 0;
  const shouldShow = ratio >= 0.2;
  goTopBtn.classList.toggle("is-visible", shouldShow);
  goTopBtn.setAttribute("aria-hidden", String(!shouldShow));
}
if (goTopBtn) {
  updateGoTopVisibility();
  window.addEventListener("scroll", updateGoTopVisibility, { passive: true });
  window.addEventListener("resize", updateGoTopVisibility, { passive: true });
  goTopBtn.addEventListener("click", () => {
    window.scrollTo({ top: 0, behavior: "smooth" });
  });
}

async function openTrendingPlaces() {
  const dialog = document.querySelector("#trendingDialog");
  const grid = document.querySelector("#trendingGrid");
  if (!dialog || !grid) return;

  grid.innerHTML = '<p class="catalogue-empty">Loading trending destinations…</p>';
  dialog.showModal();

  let pool = [];
  try {
    const res = await fetch(`${API_BASE}/api/places`, { headers: { Accept: "application/json" } });
    if (res.ok) {
      const data = await res.json();
      if (Array.isArray(data.places)) pool = data.places.map(placeForUi);
    }
  } catch { /* fallback below */ }

  if (!pool.length) {
    pool = currentPlaces.length ? currentPlaces : demoPlaces;
  }

  const trending = pool
    .slice()
    .sort((a, b) => (Number(b.popularity) || 0) - (Number(a.popularity) || 0) || (Number(b.rating) || 0) - (Number(a.rating) || 0))
    .slice(0, 8);

  grid.innerHTML = trending.map((place, idx) => {
    const cat = categoriesOf(place)[0] || "Destination";
    const pop = Number.isFinite(Number(place.popularity)) ? `${Number(place.popularity)}% loved` : "Popular";
    const rating = Number(place.rating) > 0 ? `★ ${Number(place.rating).toFixed(1)}` : "";
    return `<article class="trending-card">
      <div class="trending-card-visual photo-frame" data-kind="${kindFor(place)}" data-trending-id="${escapeHtml(place.place_id)}">
        <div class="visual-sun"></div>
        <div class="visual-ridge"></div>
        <img data-place-photo alt="" hidden />
        <span class="trending-rank-pill">🔥 TRENDING #${idx + 1}</span>
      </div>
      <div class="trending-card-body">
        <div class="trending-card-meta">
          <span>${escapeHtml(cat)}</span>
          <span>${rating}</span>
        </div>
        <h3>${escapeHtml(place.place_name)}</h3>
        <p class="trending-card-loc">📍 ${escapeHtml(place.city)} · ${feeLabel(place)}</p>
        <div class="trending-card-footer">
          <span>❤️ ${pop}</span>
          <button type="button" class="details-button" data-trending-view="${escapeHtml(place.place_id)}">View Details →</button>
        </div>
      </div>
    </article>`;
  }).join("");

  trending.forEach(place => {
    const frame = grid.querySelector(`.trending-card-visual[data-trending-id="${CSS.escape(String(place.place_id))}"]`);
    if (frame) requestPhoto(place, frame);
  });

  grid.querySelectorAll("[data-trending-view]").forEach(btn => {
    btn.addEventListener("click", () => {
      const placeId = btn.dataset.trendingView;
      const place = trending.find(p => String(p.place_id) === String(placeId));
      dialog.close();
      showPlace(placeId, place || null);
    });
  });
}

document.querySelector("#whatsTrendingBtn")?.addEventListener("click", event => {
  event.preventDefault();
  openTrendingPlaces();
});

const CURATED_ITINERARIES = [
  {
    duration: "1 DAY",
    meta: "0–25 km · Family & Evening",
    title: "Hubballi–Dharwad Twin City Trail",
    desc: "Relaxed local loop covering lakeside walks, 900-year-old Chalukyan stone carvings, hilltop sunsets, and Bendre's literary park.",
    stops: ["Unkal Lake & Park", "Chandramouleshwara Temple", "Nrupatunga Betta Viewpoint", "Sadhankeri Park & Lake"]
  },
  {
    duration: "2 DAYS",
    meta: "110–170 km · UNESCO Heritage",
    title: "Chalukya & Vijayanagara Heritage Circuit",
    desc: "Journey through Karnataka's iconic rock-cut cave shrines, UNESCO temple clusters, and the ancient boulders of Hampi.",
    stops: ["Badami Cave Temples", "Pattadakal UNESCO Monuments", "Aihole Historical Complex", "Virupaksha Temple & Hampi Ruins"]
  },
  {
    duration: "WEEKEND",
    meta: "150–200 km · Coast & Temples",
    title: "Karavali Coast & Gokarna Escape",
    desc: "Golden crescent beaches, cliffside sunsets, coastal temple towers, and hexagonal basalt island formations along the Arabian Sea.",
    stops: ["Gokarna Om Beach", "Kudle Beach", "Murudeshwar Temple & Beach", "Malpe Beach & St Mary Island"]
  },
  {
    duration: "3 DAYS",
    meta: "180–320 km · Hills & Waterfalls",
    title: "Western Ghats Mist & Waterfalls",
    desc: "Roaring cascades, rainforest sunset points, Karnataka's highest peak, and coffee-estate waterfalls across Shivamogga, Chikkamagaluru, and Coorg.",
    stops: ["Jog Falls Viewpoint", "Agumbe Sunset Point", "Mullayanagiri Peak", "Abbey Falls"]
  }
];

async function openItinerariesModal() {
  const dialog = document.querySelector("#itinerariesDialog");
  const grid = document.querySelector("#itinerariesGrid");
  if (!dialog || !grid) return;

  let pool = [];
  try {
    const res = await fetch(`${API_BASE}/api/places`, { headers: { Accept: "application/json" } });
    if (res.ok) {
      const data = await res.json();
      if (Array.isArray(data.places)) pool = data.places.map(placeForUi);
    }
  } catch { /* fallback below */ }
  if (!pool.length) pool = currentPlaces.length ? currentPlaces : demoPlaces;

  grid.innerHTML = CURATED_ITINERARIES.map((item, idx) => `
    <article class="itinerary-card">
      <div class="itinerary-top-row">
        <span class="itinerary-duration-pill">${escapeHtml(item.duration)}</span>
        <span class="itinerary-meta">${escapeHtml(item.meta)}</span>
      </div>
      <h3>${escapeHtml(item.title)}</h3>
      <p class="itinerary-desc">${escapeHtml(item.desc)}</p>
      <span class="itinerary-stops-label">Route Stops (Click to Preview)</span>
      <div class="itinerary-stops">
        ${item.stops.map(stopName => `<button type="button" class="itinerary-stop-btn" data-itinerary-stop="${escapeHtml(stopName)}" data-itinerary-idx="${idx}">${escapeHtml(stopName)} →</button>`).join("")}
      </div>
    </article>
  `).join("");

  grid.querySelectorAll("[data-itinerary-stop]").forEach(btn => {
    btn.addEventListener("click", () => {
      const stopName = btn.dataset.itineraryStop.toLowerCase();
      const match = pool.find(p => String(p.place_name || "").toLowerCase().includes(stopName) || stopName.includes(String(p.place_name || "").toLowerCase()));
      dialog.close();
      if (match) {
        showPlace(match.place_id, match);
      } else {
        elements.query.value = btn.dataset.itineraryStop;
        elements.query.scrollIntoView({ behavior: "smooth", block: "center" });
        runSearch();
      }
    });
  });

  dialog.showModal();
}

document.querySelector("#exploreItinerariesBtn")?.addEventListener("click", event => {
  event.preventDefault();
  openItinerariesModal();
});
