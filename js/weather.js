// Live Weather & El Niño Telemetry Service
// Supports Open-Meteo (Keyless Live Default), Optional OpenWeatherMap / WeatherAPI Key,
// Multi-Hub Parallel Batch (Nagpur, Mumbai, Amritsar, Kerala, North East), and Geocoding Search

window.NV_ENSO_PROFILES = {
  strong_el_nino: { oni: 1.8, tempDelta: 2.8, rainFactor: 0.65, monsoonAnomaly: -24, labelKey: "enso.strongElNino", descKey: "enso.descStrong" },
  mod_el_nino: { oni: 1.2, tempDelta: 1.6, rainFactor: 0.8, monsoonAnomaly: -14, labelKey: "enso.modElNino", descKey: "enso.descMod" },
  neutral: { oni: 0.1, tempDelta: 0.0, rainFactor: 1.0, monsoonAnomaly: 0, labelKey: "enso.neutral", descKey: "enso.descNeutral" },
  la_nina: { oni: -1.3, tempDelta: -1.4, rainFactor: 1.35, monsoonAnomaly: +19, labelKey: "enso.laNina", descKey: "enso.descLaNina" },
};

window.resolveActiveLocation = function (regionId, customLocation) {
  if (regionId === "custom" && customLocation) return customLocation;
  return window.NV_REGIONS[regionId] || window.NV_REGIONS.nagpur;
};

// Search specific Indian locations via Open-Meteo Geocoding API
window.searchIndianLocations = async function (query) {
  if (!query || query.trim().length < 2) return [];
  try {
    const url = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(query.trim())}&count=8&language=en&format=json`;
    const res = await fetch(url);
    if (!res.ok) return [];
    const data = await res.json();
    const results = (data.results || []).filter((r) => r.country_code === "IN" || r.country === "India");
    return results.slice(0, 6).map((r) => ({
      name: r.name,
      admin1: r.admin1 || "India",
      lat: r.latitude,
      lon: r.longitude,
    }));
  } catch (e) {
    return [];
  }
};

// Fetch 5 Key Indian Hubs (Nagpur, Mumbai, Amritsar, Kerala, Assam/NE) in parallel
window.fetchKeyHubsLiveWeather = async function (ensoScenario, weatherApi) {
  const hubs = (window.NV_KEY_HUBS || ["nagpur", "mumbai", "amritsar", "kerala", "guwahati"]).map(
    (id) => window.NV_REGIONS[id]
  );
  const enso = window.NV_ENSO_PROFILES[ensoScenario] || window.NV_ENSO_PROFILES.strong_el_nino;
  const lats = hubs.map((h) => h.lat).join(",");
  const lons = hubs.map((h) => h.lon).join(",");

  let batchData = null;
  let isLive = false;

  try {
    // If user configured an OpenWeatherMap key, fetch per-hub live via OWM first
    if (weatherApi && weatherApi.provider === "openweathermap" && weatherApi.apiKey) {
      const owmList = await Promise.all(
        hubs.map(async (h) => {
          const r = await fetch(
            `https://api.openweathermap.org/data/2.5/weather?lat=${h.lat}&lon=${h.lon}&units=metric&appid=${encodeURIComponent(weatherApi.apiKey)}`
          );
          if (!r.ok) throw new Error("OWM error");
          const d = await r.json();
          return {
            id: h.id,
            region: h,
            temp: Math.round(d.main.temp + enso.tempDelta * 0.5),
            humidity: Math.round(d.main.humidity),
            wind: Math.round((d.wind?.speed || 3) * 3.6),
            rainProb: d.clouds?.all ? Math.min(90, Math.round(d.clouds.all * 0.65)) : 15,
            provider: "OpenWeatherMap",
            isLive: true,
          };
        })
      );
      return owmList;
    }

    // Default: Open-Meteo multi-coordinate batch API (keyless live)
    const url =
      `https://api.open-meteo.com/v1/forecast?latitude=${lats}&longitude=${lons}` +
      `&current=temperature_2m,relative_humidity_2m,wind_speed_10m,precipitation` +
      `&daily=precipitation_probability_max&timezone=Asia%2FKolkata&forecast_days=1`;
    const res = await fetch(url);
    if (res.ok) {
      batchData = await res.json();
      isLive = true;
    }
  } catch (e) {
    isLive = false;
  }

  return hubs.map((h, idx) => {
    const item = Array.isArray(batchData) ? batchData[idx] : idx === 0 ? batchData : null;
    if (isLive && item && item.current) {
      return {
        id: h.id,
        region: h,
        temp: Math.round((item.current.temperature_2m || 30) + enso.tempDelta * 0.55),
        humidity: Math.round(item.current.relative_humidity_2m || 50),
        wind: Math.round(item.current.wind_speed_10m || 12),
        rainProb: Math.min(95, Math.round((item.daily?.precipitation_probability_max?.[0] ?? 18) * enso.rainFactor)),
        provider: "Open-Meteo Live",
        isLive: true,
      };
    }
    return {
      id: h.id,
      region: h,
      temp: Math.round(31 + h.baseTempOffset + enso.tempDelta * 0.5),
      humidity: h.floodScore > 75 ? 74 : 42,
      wind: 14,
      rainProb: h.floodScore > 75 ? 65 : 15,
      provider: "Cached",
      isLive: false,
    };
  });
};

window.fetchLiveWeather = async function (regionId, ensoScenario, customLocation, weatherApi) {
  const region = window.resolveActiveLocation(regionId, customLocation);
  const enso = window.NV_ENSO_PROFILES[ensoScenario] || window.NV_ENSO_PROFILES.strong_el_nino;

  const forecastUrl =
    `https://api.open-meteo.com/v1/forecast?latitude=${region.lat}&longitude=${region.lon}` +
    `&current=temperature_2m,relative_humidity_2m,apparent_temperature,precipitation,weather_code,surface_pressure,wind_speed_10m,dew_point_2m` +
    `&hourly=temperature_2m,relative_humidity_2m,precipitation_probability,soil_moisture_0_to_1cm,uv_index` +
    `&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,relative_humidity_2m_mean` +
    `&timezone=Asia%2FKolkata&forecast_days=7`;

  const aqiUrl =
    `https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${region.lat}&longitude=${region.lon}&current=us_aqi`;

  let rawForecast = null;
  let rawAqi = null;
  let owmOverride = null;
  let isLive = false;
  let providerLabel = "Open-Meteo Live";

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5500);
    const reqs = [
      fetch(forecastUrl, { signal: controller.signal }),
      fetch(aqiUrl, { signal: controller.signal }),
    ];
    if (weatherApi && weatherApi.provider === "openweathermap" && weatherApi.apiKey) {
      reqs.push(
        fetch(
          `https://api.openweathermap.org/data/2.5/weather?lat=${region.lat}&lon=${region.lon}&units=metric&appid=${encodeURIComponent(weatherApi.apiKey)}`,
          { signal: controller.signal }
        )
      );
    } else if (weatherApi && weatherApi.provider === "weatherapi" && weatherApi.apiKey) {
      reqs.push(
        fetch(
          `https://api.weatherapi.com/v1/current.json?key=${encodeURIComponent(weatherApi.apiKey)}&q=${region.lat},${region.lon}`,
          { signal: controller.signal }
        )
      );
    }
    const [fRes, aRes, customRes] = await Promise.allSettled(reqs);
    clearTimeout(timer);

    if (fRes.status === "fulfilled" && fRes.value.ok) {
      rawForecast = await fRes.value.json();
      isLive = true;
    }
    if (aRes.status === "fulfilled" && aRes.value.ok) {
      rawAqi = await aRes.value.json();
    }
    if (customRes && customRes.status === "fulfilled" && customRes.value.ok) {
      owmOverride = await customRes.value.json();
      if (owmOverride?.main) providerLabel = "OpenWeatherMap Key";
      else if (owmOverride?.current) providerLabel = "WeatherAPI Key";
      isLive = true;
    }
  } catch (err) {
    isLive = false;
  }

  if (!rawForecast || !rawForecast.current) {
    rawForecast = buildFallbackForecast(region);
  }

  const cur = rawForecast.current;
  const hourly = rawForecast.hourly;
  const daily = rawForecast.daily;

  const nowHourIdx = Math.min(new Date().getHours(), (hourly.time?.length || 24) - 13);

  const baseTemp =
    owmOverride?.main?.temp ??
    owmOverride?.current?.temp_c ??
    cur.temperature_2m ??
    34;
  const baseFeels =
    owmOverride?.main?.feels_like ??
    owmOverride?.current?.feelslike_c ??
    cur.apparent_temperature ??
    baseTemp + 2;
  const baseHum =
    owmOverride?.main?.humidity ??
    owmOverride?.current?.humidity ??
    cur.relative_humidity_2m ??
    40;
  const baseWind =
    owmOverride?.wind?.speed !== undefined
      ? Math.round(owmOverride.wind.speed * 3.6)
      : owmOverride?.current?.wind_kph ?? cur.wind_speed_10m ?? 14;
  const basePress =
    owmOverride?.main?.pressure ??
    owmOverride?.current?.pressure_mb ??
    cur.surface_pressure ??
    1006;

  const temp = Math.round(baseTemp + enso.tempDelta * 0.65);
  const feelsLike = Math.round(baseFeels + enso.tempDelta * 0.75);
  const humidity = Math.max(12, Math.min(98, Math.round(baseHum - enso.tempDelta * 2.5)));
  const dewPoint = Math.round(cur.dew_point_2m !== undefined ? cur.dew_point_2m : temp - (100 - humidity) / 5);
  const wind = Math.round(baseWind);
  const pressure = Math.round(basePress);
  const aqi = rawAqi?.current?.us_aqi ? Math.round(rawAqi.current.us_aqi) : 96;

  const rawSm = hourly?.soil_moisture_0_to_1cm?.[nowHourIdx];
  const baseSoilPct = rawSm !== undefined && rawSm !== null ? Math.round(rawSm * 100 * 1.65) : 38;
  const soilMoisturePct = Math.max(14, Math.min(86, Math.round(baseSoilPct - enso.tempDelta * 2.2)));

  const uv = hourly?.uv_index?.[nowHourIdx] !== undefined ? Math.round(hourly.uv_index[nowHourIdx]) : 7;

  const hourlySlice = [];
  for (let i = 0; i < 12; i++) {
    const idx = nowHourIdx + i;
    const iso = hourly.time?.[idx] || "";
    const hrNum = iso ? new Date(iso).getHours() : (new Date().getHours() + i) % 24;
    const label = i === 0 ? "NOW" : `${hrNum % 12 || 12}${hrNum >= 12 ? "PM" : "AM"}`;
    const hTemp = Math.round((hourly.temperature_2m?.[idx] ?? temp) + enso.tempDelta * 0.5);
    const hRain = Math.min(
      95,
      Math.max(0, Math.round((hourly.precipitation_probability?.[idx] ?? 15) * enso.rainFactor))
    );
    const hHum = Math.max(15, Math.min(98, Math.round(hourly.relative_humidity_2m?.[idx] ?? humidity)));
    hourlySlice.push({ label, temp: hTemp, rainProb: hRain, humidity: hHum });
  }

  const dayNames = ["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"];
  const dailySlice = [];
  for (let d = 0; d < 7; d++) {
    const dateStr = daily.time?.[d];
    const dt = dateStr ? new Date(dateStr) : new Date(Date.now() + d * 86400000);
    const dayLabel = d === 0 ? "TODAY" : dayNames[dt.getDay()];
    const maxT = Math.round((daily.temperature_2m_max?.[d] ?? temp + 3) + enso.tempDelta * 0.6);
    const minT = Math.round((daily.temperature_2m_min?.[d] ?? temp - 9) + enso.tempDelta * 0.4);
    const rainProb = Math.min(
      95,
      Math.max(5, Math.round((daily.precipitation_probability_max?.[d] ?? 20) * enso.rainFactor))
    );
    const humMean = Math.round(daily.relative_humidity_2m_mean?.[d] ?? humidity);
    dailySlice.push({
      day: dayLabel,
      max: maxT,
      min: minT,
      rainProb,
      humidity: humMean,
      code: daily.weather_code?.[d] ?? 0,
    });
  }

  const maxNextRain = Math.max(...hourlySlice.slice(0, 8).map((h) => h.rainProb));

  return {
    isLive,
    providerLabel,
    regionId: region.id,
    temp,
    feelsLike,
    tempMax: dailySlice[0]?.max ?? temp + 4,
    tempMin: dailySlice[0]?.min ?? temp - 8,
    rainProb: hourlySlice[0]?.rainProb ?? 15,
    maxNextRain,
    wind,
    aqi,
    dewPoint,
    humidity,
    pressure,
    uv,
    soilMoisturePct,
    weatherCode: cur.weather_code ?? 0,
    hourly: hourlySlice,
    daily: dailySlice,
    enso,
  };
};

function buildFallbackForecast(region) {
  const baseT = 33 + (region.baseTempOffset || 1);
  const times = [];
  const temps = [];
  const hums = [];
  const rainP = [];
  const sm = [];
  const uvs = [];
  const now = new Date();
  for (let i = 0; i < 48; i++) {
    const dt = new Date(now.getTime() + i * 3600000);
    times.push(dt.toISOString());
    const hr = dt.getHours();
    const diurnal = Math.sin(((hr - 9) / 24) * Math.PI * 2) * 5.5;
    temps.push(Math.round(baseT + diurnal));
    hums.push(Math.max(22, Math.min(85, Math.round(48 - diurnal * 2.5))));
    rainP.push(region.floodScore > 70 ? 64 : hr >= 16 && hr <= 20 ? 35 : 14);
    sm.push(region.droughtScore > 70 ? 0.19 : 0.31);
    uvs.push(hr >= 10 && hr <= 15 ? 8 : 2);
  }
  const dTimes = [];
  const dMax = [];
  const dMin = [];
  const dRain = [];
  const dHum = [];
  for (let d = 0; d < 7; d++) {
    const dt = new Date(now.getTime() + d * 86400000);
    dTimes.push(dt.toISOString().slice(0, 10));
    dMax.push(Math.round(baseT + 4 + (d % 2)));
    dMin.push(Math.round(baseT - 8));
    dRain.push(region.floodScore > 70 ? 72 : d === 2 ? 66 : 18);
    dHum.push(region.floodScore > 70 ? 76 : 42);
  }
  return {
    current: {
      temperature_2m: Math.round(baseT + 2),
      apparent_temperature: Math.round(baseT + 4),
      relative_humidity_2m: region.floodScore > 70 ? 72 : 36,
      wind_speed_10m: 18,
      surface_pressure: 1004,
      dew_point_2m: 19,
      weather_code: region.floodScore > 70 ? 61 : 0,
    },
    hourly: {
      time: times,
      temperature_2m: temps,
      relative_humidity_2m: hums,
      precipitation_probability: rainP,
      soil_moisture_0_to_1cm: sm,
      uv_index: uvs,
    },
    daily: {
      time: dTimes,
      temperature_2m_max: dMax,
      temperature_2m_min: dMin,
      precipitation_probability_max: dRain,
      relative_humidity_2m_mean: dHum,
      weather_code: [0, 1, 61, 2, 0, 1, 0],
    },
  };
}
