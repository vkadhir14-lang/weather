const $ = (sel, parent = document) => parent.querySelector(sel);
const $$ = (sel, parent = document) => [...parent.querySelectorAll(sel)];

const state = {
  unit: localStorage.getItem("unit") || "c", // 'c' or 'f'
  place: localStorage.getItem("place") || "San Francisco",
  lastResult: null,
  reqId: 0
};

const el = {
  input: $("#search-input"),
  searchBtn: $("#search-btn"),
  geoBtn: $("#geo-btn"),
  unitC: $("#unit-c"),
  unitF: $("#unit-f"),
  currentIcon: $("#current-icon"),
  currentTemp: $("#current-temp"),
  currentUnit: $("#current-unit"),
  currentDesc: $("#current-desc"),
  locationName: $("#location-name"),
  localTime: $("#local-time"),
  feelsLike: $("#feels-like"),
  humidity: $("#humidity"),
  wind: $("#wind"),
  forecast: $("#forecast"),
  currentCard: $("#current-card"),
  sunrise: $("#sunrise"),
  sunset: $("#sunset"),
  precip: $("#precip"),
  uv: $("#uv"),
  hourlyRow: $("#hourly-row"),
  suggest: $("#suggest"),
  ydayIcon: $("#yday-icon"),
  ydayDesc: $("#yday-desc"),
  ydayTmax: $("#yday-tmax"),
  ydayTmin: $("#yday-tmin"),
  sunrise2: $("#sunrise-2"),
  sunset2: $("#sunset-2"),
  uvBadge: $("#uv-badge"),
  uvLabel: $("#uv-label"),
  visValue: $("#vis-value"),
  humValue: $("#hum-value"),
  dewpoint: $("#dewpoint"),
  pressure: $("#pressure"),
  pressureUnit: $("#pressure-unit"),
  windSpeedLg: $("#wind-speed-lg"),
  windFrom: $("#wind-from"),
  windDir: $("#wind-dir"),
  sunArc: $("#sun-arc"),
  aqiValue: $("#aqi-value"),
  aqiLabel: $("#aqi-label"),
  tileTempValue: $("#tile-temp-value"),
  tileFeels: $("#tile-feels"),
  tileHighLow: $("#tile-high-low"),
};

const wmo = {
  0: { t: "Clear", i: "☀️" },
  1: { t: "Mainly clear", i: "🌤️" },
  2: { t: "Partly cloudy", i: "⛅" },
  3: { t: "Overcast", i: "☁️" },
  45: { t: "Fog", i: "🌫️" },
  48: { t: "Depositing rime fog", i: "🌫️" },
  51: { t: "Light drizzle", i: "🌦️" },
  53: { t: "Drizzle", i: "🌦️" },
  55: { t: "Dense drizzle", i: "🌦️" },
  56: { t: "Freezing drizzle", i: "🌧️" },
  57: { t: "Heavy freezing drizzle", i: "🌧️" },
  61: { t: "Light rain", i: "🌧️" },
  63: { t: "Rain", i: "🌧️" },
  65: { t: "Heavy rain", i: "🌧️" },
  66: { t: "Freezing rain", i: "🌧️" },
  67: { t: "Heavy freezing rain", i: "🌧️" },
  71: { t: "Light snow", i: "❄️" },
  73: { t: "Snow", i: "❄️" },
  75: { t: "Heavy snow", i: "❄️" },
  77: { t: "Snow grains", i: "🌨️" },
  80: { t: "Rain showers", i: "🌦️" },
  81: { t: "Heavy rain showers", i: "🌧️" },
  82: { t: "Violent rain showers", i: "⛈️" },
  85: { t: "Snow showers", i: "🌨️" },
  86: { t: "Heavy snow showers", i: "🌨️" },
  95: { t: "Thunderstorm", i: "⛈️" },
  96: { t: "Thunderstorm with hail", i: "⛈️" },
  99: { t: "Thunderstorm with hail", i: "⛈️" },
};

function setUnit(u){
  state.unit = u;
  localStorage.setItem("unit", u);
  el.unitC.classList.toggle("active", u === "c");
  el.unitF.classList.toggle("active", u === "f");
  el.currentUnit.textContent = u === "c" ? "°C" : "°F";
  if(state.lastResult){
    render(state.lastResult);
  }
}

async function geocode(name){
  const url = new URL("https://geocoding-api.open-meteo.com/v1/search");
  url.searchParams.set("name", name);
  url.searchParams.set("count", "1");
  url.searchParams.set("language", "en");
  url.searchParams.set("format", "json");
  const res = await fetch(url);
  if(!res.ok) throw new Error("Geocoding failed");
  const data = await res.json();
  if(!data.results || !data.results.length) throw new Error("City not found");
  const r = data.results[0];
  return {
    name: `${r.name}${r.admin1 ? ", "+r.admin1 : ""}${r.country ? ", "+r.country : ""}`,
    lat: r.latitude,
    lon: r.longitude,
    timezone: r.timezone
  };
}

async function weather(lat, lon, timezone){
  const url = new URL("https://api.open-meteo.com/v1/forecast");
  url.searchParams.set("latitude", lat);
  url.searchParams.set("longitude", lon);
  url.searchParams.set("current", [
    "temperature_2m",
    "apparent_temperature",
    "relative_humidity_2m",
    "is_day",
    "weather_code",
    "wind_speed_10m",
    "wind_direction_10m"
  ].join(","));
  url.searchParams.set("daily", [
    "weather_code",
    "temperature_2m_max",
    "temperature_2m_min",
    "sunrise",
    "sunset",
    "precipitation_probability_max",
    "precipitation_sum",
    "uv_index_max"
  ].join(","));
  url.searchParams.set("hourly", [
    "temperature_2m",
    "precipitation_probability",
    "weather_code",
    "visibility",
    "surface_pressure",
    "dew_point_2m"
  ].join(","));
  url.searchParams.set("past_days", "1");
  url.searchParams.set("timezone", timezone || "auto");
  url.searchParams.set("temperature_unit", state.unit === "c" ? "celsius" : "fahrenheit");
  url.searchParams.set("wind_speed_unit", state.unit === "c" ? "kmh" : "mph");
  const res = await fetch(url);
  if(!res.ok) throw new Error("Weather request failed");
  return await res.json();
}

function toLocalTimeStr(iso, tz){
  try{
    const dt = new Date(iso);
    return dt.toLocaleString(undefined, { hour:'2-digit', minute:'2-digit', weekday:'short', timeZone: tz });
  }catch{ return "—" }
}

function dayName(iso, tz){
  try{ return new Date(iso).toLocaleDateString(undefined, { weekday:'short', timeZone: tz }); }
  catch{ return "—" }
}

function pad(n){ return String(n).padStart(2, "0"); }
function shortTime(iso, tz){
  try{
    const d = new Date(iso);
    return d.toLocaleTimeString(undefined, { hour:'numeric', minute:'2-digit', hour12:true, timeZone: tz });
  }catch{ return "—" }
}
function cardinal(deg){
  if (typeof deg !== "number" || isNaN(deg)) return "—";
  const dirs = ["N","NE","E","SE","S","SW","W","NW","N"];
  return dirs[Math.round(deg / 45)];
}
function mmToIn(mm){ return mm / 25.4; }
function mToMi(m){ return m / 1609.344; }
function mToKm(m){ return m / 1000; }
function hPaToInHg(h){ return h * 0.0295299830714; }
function uvLabel(v){
  if(v == null) return "—";
  if(v < 3) return "Low";
  if(v < 6) return "Moderate";
  if(v < 8) return "High";
  if(v < 11) return "Very High";
  return "Extreme";
}

function render(data){
  state.lastResult = data;
  const cur = data.current;
  const daily = data.daily;
  const tz = data.timezone;
  const currentDateStr = (data.current?.time || "").slice(0,10);
  let todayIdx = Array.isArray(daily.time) ? daily.time.indexOf(currentDateStr) : -1;
  if (todayIdx < 0) todayIdx = Math.min(1, (daily.time?.length || 1)-1);
  const code = cur.weather_code;
  const meta = wmo[code] || { t:"—", i:"❔" };

  el.currentIcon.textContent = meta.i;
  el.currentTemp.textContent = Math.round(cur.temperature_2m);
  el.currentDesc.textContent = meta.t;
  el.localTime.textContent = toLocalTimeStr(data.current.time, tz);
  el.feelsLike.textContent = Math.round(cur.apparent_temperature) + (state.unit === "c" ? "°C" : "°F");
  el.humidity.textContent = cur.relative_humidity_2m + "%";
  el.wind.textContent = Math.round(cur.wind_speed_10m) + (state.unit === "c" ? " km/h" : " mph");
  if(el.windSpeedLg){ el.windSpeedLg.textContent = Math.round(cur.wind_speed_10m) + (state.unit === "c" ? " km/h" : " mph"); }
  if(el.windFrom){ el.windFrom.textContent = "From " + cardinal(cur.wind_direction_10m); }
  if(el.windDir){ el.windDir.style.transform = `translateX(-50%) rotate(${cur.wind_direction_10m}deg)`; }
  if(el.tileTempValue){ el.tileTempValue.textContent = Math.round(cur.temperature_2m) + (state.unit === "c" ? "°C" : "°F"); }
  if(el.tileFeels){ el.tileFeels.textContent = "Feels like " + Math.round(cur.apparent_temperature) + (state.unit === "c" ? "°C" : "°F"); }
  themeFor(code, cur.is_day);
  el.currentIcon.classList.remove("bounce");
  requestAnimationFrame(()=> el.currentIcon.classList.add("bounce"));

  if(daily.sunrise && daily.sunrise[todayIdx]){
    el.sunrise.textContent = toLocalTimeStr(daily.sunrise[todayIdx], tz).split(", ").pop();
    if(el.sunrise2) el.sunrise2.textContent = shortTime(daily.sunrise[todayIdx], tz);
  }
  if(daily.sunset && daily.sunset[todayIdx]){
    el.sunset.textContent = toLocalTimeStr(daily.sunset[todayIdx], tz).split(", ").pop();
    if(el.sunset2) el.sunset2.textContent = shortTime(daily.sunset[todayIdx], tz);
  }
  // Precipitation total for today
  if(el.tileHighLow && daily.temperature_2m_max?.[todayIdx] != null && daily.temperature_2m_min?.[todayIdx] != null){
    const hi = Math.round(daily.temperature_2m_max[todayIdx]);
    const lo = Math.round(daily.temperature_2m_min[todayIdx]);
    el.tileHighLow.textContent = `H ${hi}° • L ${lo}°`;
  }
  const precipSum = daily.precipitation_sum?.[todayIdx];
  if(precipSum != null){
    if(state.unit === "f"){
      const inches = mmToIn(precipSum).toFixed(2);
      const val = parseFloat(inches) < 0.01 ? "<0.01" : inches;
      const txt = `${val} in`;
      const elP = document.getElementById("precip-total");
      if(elP) elP.textContent = txt;
    }else{
      const val = precipSum < 0.1 ? "<0.1" : precipSum.toFixed(1);
      const txt = `${val} mm`;
      const elP = document.getElementById("precip-total");
      if(elP) elP.textContent = txt;
    }
  }
  // UV
  if(daily.uv_index_max && daily.uv_index_max[todayIdx] != null){
    el.uv.textContent = daily.uv_index_max[todayIdx];
    if(el.uvBadge) el.uvBadge.textContent = daily.uv_index_max[todayIdx];
    if(el.uvLabel) el.uvLabel.textContent = uvLabel(daily.uv_index_max[todayIdx]);
  }
  // Visibility, Pressure, Dew point from hourly near now
  const times = data.hourly.time;
  const now = new Date(data.current.time);
  let hi = times.findIndex(t => new Date(t) >= now);
  if(hi < 0) hi = times.length - 1;
  const vis = data.hourly.visibility?.[hi];
  if(vis != null){
    if(state.unit === "f"){
      const mi = mToMi(vis);
      el.visValue.textContent = `${mi.toFixed(0)} mi`;
    }else{
      const km = mToKm(vis);
      el.visValue.textContent = `${km.toFixed(0)} km`;
    }
  }
  const press = data.hourly.surface_pressure?.[hi];
  if(press != null && el.pressure){
    if(state.unit === "f"){
      el.pressure.textContent = hPaToInHg(press).toFixed(2);
      el.pressureUnit.textContent = "inHg";
    }else{
      el.pressure.textContent = Math.round(press);
      el.pressureUnit.textContent = "hPa";
    }
  }
  const dp = data.hourly.dew_point_2m?.[hi];
  if(dp != null && el.dewpoint){
    el.dewpoint.textContent = Math.round(dp) + (state.unit === "c" ? "°C" : "°F");
  }
  if(el.humValue) el.humValue.textContent = cur.relative_humidity_2m + "%";
  drawSunArc(el.sunArc, daily.sunrise?.[todayIdx], daily.sunset?.[todayIdx], now);
  renderHourlyRow(data, hi);

  // Yesterday
  try{
    const yIdx = 0; // with past_days=1, first daily entry is yesterday
    const yCode = daily.weather_code?.[yIdx];
    if (yCode != null) {
      const yMeta = wmo[yCode] || { t:"—", i:"❔" };
      el.ydayIcon.textContent = yMeta.i;
      el.ydayDesc.textContent = yMeta.t;
      el.ydayTmax.textContent = Math.round(daily.temperature_2m_max[yIdx]) + "°";
      el.ydayTmin.textContent = Math.round(daily.temperature_2m_min[yIdx]) + "°";
    }
  }catch{}

  // Forecast
  el.forecast.innerHTML = "";
  const start = 1; // skip yesterday
  for(let i=start;i<Math.min(start+5, daily.time.length); i++){
    const t = $("#forecast-item").content.firstElementChild.cloneNode(true);
    const dCode = daily.weather_code[i];
    const dMeta = wmo[dCode] || { t:"—", i:"❔" };
    $(".day-name", t).textContent = dayName(daily.time[i], tz);
    $(".day-icon", t).textContent = dMeta.i;
    $(".day-desc", t).textContent = dMeta.t;
    $(".tmax", t).textContent = Math.round(daily.temperature_2m_max[i]) + (state.unit === "c" ? "°" : "°");
    $(".tmin", t).textContent = Math.round(daily.temperature_2m_min[i]) + (state.unit === "c" ? "°" : "°");
    el.forecast.appendChild(t);
  }
}

function setLoading(on){
  el.currentCard.classList.toggle("shimmer", on);
  if(on){
    el.currentDesc.textContent = "Loading…";
  }
}

async function searchAndRender(name){
  const myId = ++state.reqId;
  try{
    setLoading(true);
    el.locationName.textContent = name;
    const g = await geocode(name);
    if(myId !== state.reqId) return; // stale
    const w = await weather(g.lat, g.lon, g.timezone);
    if(myId !== state.reqId) return;
    const aq = await airQuality(g.lat, g.lon, g.timezone).catch(()=>null);
    if(myId !== state.reqId) return;
    el.locationName.textContent = g.name;
    render(w);
    if(aq) renderAQI(aq, w);
    state.place = g.name;
    localStorage.setItem("place", state.place);
  }catch(err){
    if(myId === state.reqId){
      showError(err.message || "Something went wrong");
    }
  }finally{
    if(myId === state.reqId){
      setLoading(false);
    }
  }
}

function showError(msg){
  el.currentDesc.textContent = msg;
}

async function useGeolocation(){
  if(!navigator.geolocation){
    showError("Geolocation not supported");
    return;
  }
  setLoading(true);
  navigator.geolocation.getCurrentPosition(async pos=>{
    try{
      const lat = pos.coords.latitude;
      const lon = pos.coords.longitude;
      const w = await weather(lat, lon);
      el.locationName.textContent = "My location";
      render(w);
    }catch(e){
      showError("Failed to fetch weather");
    }finally{
      setLoading(false);
    }
  }, err=>{
    setLoading(false);
    showError("Location access denied");
  }, { enableHighAccuracy:false, timeout:8000 });
}

function themeFor(code, isDay){
  const root = document.documentElement;
  const palettes = {
    clear: ["#22d3ee","#f59e0b"],
    clouds: ["#60a5fa","#a78bfa"],
    rain: ["#38bdf8","#0ea5e9"],
    storm: ["#8b5cf6","#0ea5e9"],
    snow: ["#bae6fd","#a5b4fc"],
    night: ["#0ea5e9","#1f2937"]
  };
  let k = "clear";
  if([2,3,45,48].includes(code)) k = "clouds";
  if([51,53,55,61,63,65,66,67,80,81,82].includes(code)) k = "rain";
  if([95,96,99].includes(code)) k = "storm";
  if([71,73,75,77,85,86].includes(code)) k = "snow";
  if(!isDay) k = "night";
  const [g1,g2] = palettes[k];
  root.style.setProperty("--g1", g1);
  root.style.setProperty("--g2", g2);
}

function drawSunArc(canvas, sunriseIso, sunsetIso, nowDate){
  if(!canvas || !sunriseIso || !sunsetIso) return;
  const ctx = canvas.getContext("2d");
  const w = canvas.width, h = canvas.height;
  ctx.clearRect(0,0,w,h);
  ctx.strokeStyle = "rgba(255,255,255,.7)";
  ctx.lineWidth = 3;
  const cx = w/2, cy = h - 8, r = Math.min(w, h*2)/2 - 8;
  ctx.beginPath();
  ctx.arc(cx, cy, r, Math.PI, 0, false);
  ctx.stroke();
  const sr = new Date(sunriseIso);
  const ss = new Date(sunsetIso);
  const now = nowDate || new Date();
  const t = Math.max(0, Math.min(1, (now - sr) / (ss - sr)));
  const ang = Math.PI + t * Math.PI;
  const x = cx + r * Math.cos(ang);
  const y = cy + r * Math.sin(ang);
  ctx.fillStyle = "#fde68a";
  ctx.beginPath();
  ctx.arc(x, y, 6, 0, Math.PI*2);
  ctx.fill();
}

function renderHourlyRow(data, startIdx){
  const row = el.hourlyRow;
  if(!row) return;
  row.innerHTML = "";
  const times = data.hourly.time;
  const temps = data.hourly.temperature_2m;
  const probs = data.hourly.precipitation_probability || [];
  const codes = data.hourly.weather_code || [];
  const tz = data.timezone;
  const cnt = 12;
  const s = Math.max(0, startIdx);
  for(let i=s; i<Math.min(s+cnt, times.length); i++){
    const div = document.createElement("div");
    div.className = "hourly-item";
    const meta = wmo[codes[i]] || { i:"⛅" };
    const tTxt = new Date(times[i]).toLocaleTimeString(undefined, { hour:'numeric', hour12:true, timeZone: tz });
    div.innerHTML = `
      <div class="t">${Math.round(temps[i])}°</div>
      <div class="icon">${meta.i}</div>
      <div class="sub">${tTxt}</div>
      <div class="sub">${probs[i] != null ? probs[i] : 0}%</div>
    `;
    row.appendChild(div);
  }
}

function debounce(fn, ms){
  let t;
  return (...args)=>{
    clearTimeout(t);
    t = setTimeout(()=>fn(...args), ms);
  };
}

async function suggest(q){
  const url = new URL("https://geocoding-api.open-meteo.com/v1/search");
  url.searchParams.set("name", q);
  url.searchParams.set("count", "5");
  url.searchParams.set("language", "en");
  url.searchParams.set("format", "json");
  const res = await fetch(url);
  if(!res.ok) return [];
  const data = await res.json();
  return (data.results || []).map(r=>({
    name: `${r.name}${r.admin1 ? ", "+r.admin1 : ""}${r.country ? ", "+r.country : ""}`,
    lat: r.latitude, lon: r.longitude, timezone: r.timezone
  }));
}

function renderSuggest(items){
  const box = el.suggest;
  box.innerHTML = "";
  if(!items.length){ box.classList.remove("open"); return; }
  items.forEach((it, idx)=>{
    const div = document.createElement("div");
    div.className = "suggest-item" + (idx===0 ? " active":"");
    div.setAttribute("role","option");
    div.textContent = it.name;
    div.addEventListener("click", ()=>{
      el.input.value = it.name;
      box.classList.remove("open");
      searchAndRender(it.name);
    });
    box.appendChild(div);
  });
  box.classList.add("open");
}

function wireEvents(){
  el.searchBtn.addEventListener("click", ()=>{
    const name = el.input.value.trim();
    if(name) searchAndRender(name);
  });
  el.input.addEventListener("keydown", (e)=>{
    if(e.key === "Enter"){
      const name = el.input.value.trim();
      if(name) searchAndRender(name);
      el.suggest.classList.remove("open");
    } else if(e.key === "ArrowDown" || e.key === "ArrowUp"){
      const items = $$(".suggest-item", el.suggest);
      if(!items.length) return;
      let idx = items.findIndex(n => n.classList.contains("active"));
      if(e.key === "ArrowDown") idx = Math.min(idx+1, items.length-1);
      if(e.key === "ArrowUp") idx = Math.max(idx-1, 0);
      items.forEach(n=>n.classList.remove("active"));
      items[idx].classList.add("active");
      e.preventDefault();
    } else if(e.key === "Tab"){
      el.suggest.classList.remove("open");
    }
  });
  el.input.addEventListener("input", debounce(async ()=>{
    const q = el.input.value.trim();
    if(q.length < 2){ el.suggest.classList.remove("open"); return; }
    const items = await suggest(q);
    renderSuggest(items);
  }, 300));
  el.geoBtn.addEventListener("click", useGeolocation);
  el.unitC.addEventListener("click", ()=> setUnit("c"));
  el.unitF.addEventListener("click", ()=> setUnit("f"));
}

async function airQuality(lat, lon, tz){
  const url = new URL("https://air-quality-api.open-meteo.com/v1/air-quality");
  url.searchParams.set("latitude", lat);
  url.searchParams.set("longitude", lon);
  url.searchParams.set("hourly", "us_aqi,pm2_5,pm10,ozone");
  url.searchParams.set("timezone", tz || "auto");
  const res = await fetch(url);
  if(!res.ok) throw new Error("Air quality request failed");
  return await res.json();
}

function renderAQI(aq, weatherData){
  try{
    const times = aq.hourly.time;
    const now = new Date(weatherData.current.time);
    let i = times.findIndex(t => new Date(t) >= now);
    if(i < 0) i = times.length - 1;
    const v = aq.hourly.us_aqi?.[i];
    if(v == null) return;
    if(el.aqiValue) el.aqiValue.textContent = Math.round(v);
    if(el.aqiLabel) el.aqiLabel.textContent = aqiLabel(v);
  }catch{}
}

function aqiLabel(v){
  if(v <= 50) return "Good";
  if(v <= 100) return "Moderate";
  if(v <= 150) return "Unhealthy for sensitive";
  if(v <= 200) return "Unhealthy";
  if(v <= 300) return "Very Unhealthy";
  return "Hazardous";
}

function init(){
  wireEvents();
  setUnit(state.unit);
  if(state.place){
    el.input.value = state.place;
    searchAndRender(state.place);
  }else{
    searchAndRender("San Francisco");
  }
}

init();
