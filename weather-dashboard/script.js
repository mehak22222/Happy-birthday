// Weather dashboard using Nominatim (geocoding) + Open-Meteo (forecast)

const $ = id => document.getElementById(id);
const searchBtn = $('search-btn');
const cityInput = $('city-input');
const results = $('results');
const errorEl = $('error');

searchBtn.addEventListener('click', onSearch);
cityInput.addEventListener('keydown', (e)=>{ if(e.key==='Enter') onSearch(); });

async function onSearch(){
  const q = cityInput.value.trim();
  if(!q) return showError('Please enter a city name.');
  clearError();
  showLoading(true);
  try{
    const geo = await geocode(q);
    if(!geo) throw new Error('Location not found. Try a different query.');
    const weather = await fetchWeather(geo.lat, geo.lon);
    render(geo, weather);
  }catch(err){
    showError(err.message || 'Failed to load weather.');
  }finally{ showLoading(false); }
}

async function geocode(query){
  // Nominatim OpenStreetMap
  const url = `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(query)}&limit=1`;
  const res = await fetch(url, { headers: { 'Accept-Language': 'en' } });
  if(!res.ok) throw new Error('Geocoding service error');
  const arr = await res.json();
  if(!arr || arr.length===0) return null;
  const item = arr[0];
  return { name: item.display_name, lat: item.lat, lon: item.lon };
}

async function fetchWeather(lat, lon){
  // Open-Meteo: current weather + daily temps for 5 days
  const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&daily=temperature_2m_max,temperature_2m_min,weathercode&current_weather=true&timezone=auto&forecast_days=7`;
  const res = await fetch(url);
  if(!res.ok) throw new Error('Weather service error');
  return res.json();
}

function render(geo, data){
  results.classList.remove('hidden');
  $('location').textContent = geo.name.split(',').slice(0,3).join(', ');

  if(data.current_weather){
    const t = Math.round(data.current_weather.temperature);
    $('temp').textContent = `${t}°C`;
    $('summary').textContent = weatherCodeToText(data.current_weather.weathercode) + ` • Wind ${Math.round(data.current_weather.windspeed)} km/h`;
    $('meta').textContent = `Latitude: ${Number(geo.lat).toFixed(3)}, Longitude: ${Number(geo.lon).toFixed(3)}`;
  }

  // forecast
  const forecastEl = $('forecast');
  forecastEl.innerHTML = '';
  if(data.daily && data.daily.time){
    const times = data.daily.time;
    const tmax = data.daily.temperature_2m_max || [];
    const tmin = data.daily.temperature_2m_min || [];
    const wcodes = data.daily.weathercode || [];
    // show next 5 days
    for(let i=0;i<Math.min(5,times.length);i++){
      const d = document.createElement('div');
      d.className = 'day';
      const date = new Date(times[i]);
      d.innerHTML = `<div class="date">${date.toLocaleDateString(undefined,{weekday:'short', month:'short', day:'numeric'})}</div>
                     <div class="icon">${weatherEmoji(wcodes[i])}</div>
                     <div class="deg">${Math.round(tmax[i])}° / ${Math.round(tmin[i])}°</div>`;
      forecastEl.appendChild(d);
    }
  }
}

function weatherCodeToText(code){
  // simplified mapping from Open-Meteo weather codes
  const map = {
    0: 'Clear sky', 1: 'Mainly clear', 2: 'Partly cloudy', 3: 'Overcast',
    45: 'Fog', 48: 'Depositing rime fog',
    51: 'Light drizzle', 53: 'Moderate drizzle', 55: 'Dense drizzle',
    61: 'Slight rain', 63: 'Moderate rain', 65: 'Heavy rain',
    80: 'Rain showers', 95: 'Thunderstorm'
  };
  return map[code] || 'Weather';
}

function weatherEmoji(code){
  const m = {
    0:'☀️',1:'🌤️',2:'⛅',3:'☁️',
    45:'🌫️',48:'🌫️',
    51:'🌦️',53:'🌦️',55:'🌧️',
    61:'🌧️',63:'🌧️',65:'⛈️',
    80:'🌦️',95:'⛈️'
  };
  return m[code] || '🌡️';
}

function showError(msg){ errorEl.textContent = msg; errorEl.classList.remove('hidden'); results.classList.add('hidden'); }
function clearError(){ errorEl.textContent=''; errorEl.classList.add('hidden'); }
function showLoading(is){ searchBtn.disabled = is; if(is) searchBtn.textContent='Searching…'; else searchBtn.textContent='Search'; }
