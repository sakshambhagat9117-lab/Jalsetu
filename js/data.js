// Domain Data & Agronomic Recommendation Engine for NinoVanguard

window.NV_REGIONS = {
  nagpur: {
    id: "nagpur",
    name: { en: "Nagpur (Vidarbha)", hi: "नागपुर (विदर्भ)", mr: "नागपूर (विदर्भ)" },
    short: "NAGPUR, MH",
    lat: 21.1458,
    lon: 79.0882,
    terrain: "Deccan Plateau / Vidarbha",
    baseTempOffset: 1.8,
    droughtScore: 78,
    floodScore: 22,
    heatRisk: 86,
    oniSensitivity: 1.25,
    primaryCrops: ["Nagpur Orange", "Cotton", "Soybean", "Wheat"],
  },
  mumbai: {
    id: "mumbai",
    name: { en: "Mumbai (Konkan Coast)", hi: "मुंबई (कोंकण तट)", mr: "मुंबई (कोकण किनारा)" },
    short: "MUMBAI, MH",
    lat: 19.0760,
    lon: 72.8777,
    terrain: "Konkan Coastal Belt",
    baseTempOffset: 0.4,
    droughtScore: 24,
    floodScore: 88,
    heatRisk: 64,
    oniSensitivity: 0.9,
    primaryCrops: ["Paddy", "Mango", "Coconut"],
  },
  amritsar: {
    id: "amritsar",
    name: { en: "Amritsar (Punjab)", hi: "अमृतसर (पंजाब)", mr: "अमृतसर (पंजाब)" },
    short: "AMRITSAR, PB",
    lat: 31.6340,
    lon: 74.8723,
    terrain: "Indus-Sutlej Alluvial Plains",
    baseTempOffset: 1.9,
    droughtScore: 68,
    floodScore: 38,
    heatRisk: 89,
    oniSensitivity: 1.15,
    primaryCrops: ["Wheat", "Basmati Paddy", "Cotton"],
  },
  kerala: {
    id: "kerala",
    name: { en: "Kerala (Kochi)", hi: "केरल (कोच्चि)", mr: "केरळ (कोची)" },
    short: "KERALA, KL",
    lat: 9.9312,
    lon: 76.2673,
    terrain: "Malabar Coast / W. Ghats",
    baseTempOffset: 0.3,
    droughtScore: 20,
    floodScore: 84,
    heatRisk: 42,
    oniSensitivity: 0.85,
    primaryCrops: ["Spices", "Coconut", "Paddy"],
  },
  guwahati: {
    id: "guwahati",
    name: { en: "Assam / NE (Guwahati)", hi: "असम / पूर्वोत्तर (गुवाहाटी)", mr: "आसाम / ईशान्य (गुवाहाटी)" },
    short: "ASSAM (NE)",
    lat: 26.1445,
    lon: 91.7362,
    terrain: "Brahmaputra Floodplain",
    baseTempOffset: 0.2,
    droughtScore: 18,
    floodScore: 92,
    heatRisk: 38,
    oniSensitivity: 0.7,
    primaryCrops: ["Rice", "Tea", "Jute"],
  },
  delhi: {
    id: "delhi",
    name: { en: "New Delhi (NCR)", hi: "नई दिल्ली (एनसीआर)", mr: "नवी दिल्ली (NCR)" },
    short: "DELHI, DL",
    lat: 28.6139,
    lon: 77.2090,
    terrain: "Upper Yamuna Plains",
    baseTempOffset: 2.0,
    droughtScore: 70,
    floodScore: 46,
    heatRisk: 91,
    oniSensitivity: 1.2,
    primaryCrops: ["Wheat", "Mustard", "Vegetables"],
  },
  jaipur: {
    id: "jaipur",
    name: { en: "Jaipur (Rajasthan)", hi: "जयपुर (राजस्थान)", mr: "जयपूर (राजस्थान)" },
    short: "JAIPUR, RJ",
    lat: 26.9124,
    lon: 75.7873,
    terrain: "Thar Arid Plains",
    baseTempOffset: 2.4,
    droughtScore: 91,
    floodScore: 12,
    heatRisk: 94,
    oniSensitivity: 1.35,
    primaryCrops: ["Wheat", "Mustard", "Bajra"],
  },
  ahmedabad: {
    id: "ahmedabad",
    name: { en: "Ahmedabad (Gujarat)", hi: "अहमदाबाद (गुजरात)", mr: "अहमदाबाद (गुजरात)" },
    short: "AHMEDABAD, GJ",
    lat: 23.0225,
    lon: 72.5714,
    terrain: "Sabarmati Basin",
    baseTempOffset: 2.1,
    droughtScore: 79,
    floodScore: 36,
    heatRisk: 90,
    oniSensitivity: 1.25,
    primaryCrops: ["Cotton", "Groundnut", "Cumin"],
  },
  pune: {
    id: "pune",
    name: { en: "Pune (Deccan)", hi: "पुणे (दक्कन)", mr: "पुणे (दख्खन)" },
    short: "PUNE, MH",
    lat: 18.5204,
    lon: 73.8567,
    terrain: "Western Deccan Rainshadow",
    baseTempOffset: 0.6,
    droughtScore: 58,
    floodScore: 34,
    heatRisk: 60,
    oniSensitivity: 1.0,
    primaryCrops: ["Soybean", "Wheat", "Sugarcane"],
  },
  bhopal: {
    id: "bhopal",
    name: { en: "Bhopal (MP)", hi: "भोपाल (म.प्र.)", mr: "भोपाळ (म.प्र.)" },
    short: "BHOPAL, MP",
    lat: 23.2599,
    lon: 77.4126,
    terrain: "Malwa Plateau",
    baseTempOffset: 1.5,
    droughtScore: 68,
    floodScore: 32,
    heatRisk: 81,
    oniSensitivity: 1.15,
    primaryCrops: ["Soybean", "Wheat", "Gram"],
  },
  lucknow: {
    id: "lucknow",
    name: { en: "Lucknow (UP)", hi: "लखनऊ (उ.प्र.)", mr: "लखनऊ (उ.प्र.)" },
    short: "LUCKNOW, UP",
    lat: 26.8467,
    lon: 80.9462,
    terrain: "Central Gangetic Plain",
    baseTempOffset: 1.4,
    droughtScore: 52,
    floodScore: 66,
    heatRisk: 80,
    oniSensitivity: 1.0,
    primaryCrops: ["Wheat", "Sugarcane", "Paddy"],
  },
  patna: {
    id: "patna",
    name: { en: "Patna (Bihar)", hi: "पटना (बिहार)", mr: "पाटणा (बिहार)" },
    short: "PATNA, BR",
    lat: 25.5941,
    lon: 85.1376,
    terrain: "Indo-Gangetic Alluvial",
    baseTempOffset: 1.1,
    droughtScore: 44,
    floodScore: 84,
    heatRisk: 74,
    oniSensitivity: 0.9,
    primaryCrops: ["Wheat", "Paddy", "Maize"],
  },
  kolkata: {
    id: "kolkata",
    name: { en: "Kolkata (WB)", hi: "कोलकाता (प. बंगाल)", mr: "कोलकाता (प. बंगाल)" },
    short: "KOLKATA, WB",
    lat: 22.5726,
    lon: 88.3639,
    terrain: "Bengal Delta",
    baseTempOffset: 0.8,
    droughtScore: 28,
    floodScore: 89,
    heatRisk: 68,
    oniSensitivity: 0.85,
    primaryCrops: ["Paddy", "Jute", "Potato"],
  },
  hyderabad: {
    id: "hyderabad",
    name: { en: "Hyderabad (Telangana)", hi: "हैदराबाद (तेलंगाना)", mr: "हैदराबाद (तेलंगणा)" },
    short: "HYDERABAD, TS",
    lat: 17.3850,
    lon: 78.4867,
    terrain: "Deccan Plateau",
    baseTempOffset: 1.6,
    droughtScore: 72,
    floodScore: 30,
    heatRisk: 82,
    oniSensitivity: 1.15,
    primaryCrops: ["Cotton", "Paddy", "Maize"],
  },
  bengaluru: {
    id: "bengaluru",
    name: { en: "Bengaluru (Karnataka)", hi: "बेंगलुरु (कर्नाटक)", mr: "बेंगळुरू (कर्नाटक)" },
    short: "BENGALURU, KA",
    lat: 12.9716,
    lon: 77.5946,
    terrain: "Mysore Plateau",
    baseTempOffset: 0.2,
    droughtScore: 48,
    floodScore: 40,
    heatRisk: 52,
    oniSensitivity: 0.95,
    primaryCrops: ["Ragi", "Vegetables", "Coffee"],
  },
  chennai: {
    id: "chennai",
    name: { en: "Chennai (Tamil Nadu)", hi: "चेन्नई (तमिलनाडु)", mr: "चेन्नई (तामिळनाडू)" },
    short: "CHENNAI, TN",
    lat: 13.0827,
    lon: 80.2707,
    terrain: "Coromandel Coastal Plain",
    baseTempOffset: 1.3,
    droughtScore: 40,
    floodScore: 76,
    heatRisk: 79,
    oniSensitivity: 1.05,
    primaryCrops: ["Paddy", "Groundnut", "Cotton"],
  },
};

// 5 Dedicated Key Weather API Hubs Requested (Nagpur, Mumbai, Amritsar, Kerala, North East)
window.NV_KEY_HUBS = ["nagpur", "mumbai", "amritsar", "kerala", "guwahati"];

window.NV_CROP_PROFILES = {
  nagpur_orange: {
    baseEtMm: 5.2,
    targetMoistureMin: 42,
    targetMoistureMax: 62,
    stageKc: { germination: 0.65, vegetative: 0.85, flowering: 1.15, fruiting: 1.1, ripening: 0.8 },
    tips: {
      en: "Maintain 45–60% root-zone moisture via micro-drip during Ambia/Mrig Bahar flowering. Apply dry organic mulch to cut El Niño soil evaporation by 22%.",
      hi: "अंबिया/मृग बहार फूल अवस्था में माइक्रो-ड्रिप से जड़ों में 45–60% नमी बनाए रखें। अल नीनो वाष्पीकरण 22% घटाने हेतु जैविक मल्चिंग करें।",
      mr: "आंबिया/मृग बहार फुलोऱ्यात ठिबकद्वारे मुळांशी ४५–६०% ओलावा ठेवा. अल निनो बाष्पीभवन २२% कमी करण्यासाठी सेंद्रिय आच्छादन (मल्चिंग) करा.",
    },
  },
  cotton: {
    baseEtMm: 4.8,
    targetMoistureMin: 35,
    targetMoistureMax: 55,
    stageKc: { germination: 0.5, vegetative: 0.75, flowering: 1.15, fruiting: 1.2, ripening: 0.7 },
    tips: {
      en: "Avoid sudden water stress during boll formation to prevent square/boll drop. Alternate-furrow or drip fertigation protects lint yield in Black Cotton soil.",
      hi: "बॉल बनते समय अचानक नमी की कमी से बचें ताकि फल झड़ना रुके। काली मिट्टी में ड्रिप या एकांतर सिंचाई से कपास उत्पादन सुरक्षित रहता है।",
      mr: "बोंड धरण्याच्या अवस्थेत अचानक पाण्याचा ताण येऊ देऊ नका, अन्यथा पातीगळ होते. काळ्या जमिनीत ठिबकने उत्पादन टिकवून ठेवा.",
    },
  },
  soybean: {
    baseEtMm: 4.3,
    targetMoistureMin: 38,
    targetMoistureMax: 58,
    stageKc: { germination: 0.55, vegetative: 0.8, flowering: 1.1, fruiting: 1.15, ripening: 0.6 },
    tips: {
      en: "Critical irrigation window at pod-filling stage if El Niño dry spell exceeds 10 days. Pause sprinklers if rainfall probability >60% to avoid root rot.",
      hi: "अल नीनो से 10 दिन से अधिक सूखा पड़ने पर फली भरते समय जीवनरक्षक सिंचाई दें। 60% से अधिक वर्षा संभावना पर सिंचाई रोकें।",
      mr: "अल निनोमुळे १० दिवसांपेक्षा जास्त पावसाचा खंड पडल्यास शेंगा भरताना संरक्षित सिंचन द्या. ६०% पेक्षा जास्त पावसाची शक्यता असल्यास पाणी थांबवा.",
    },
  },
  wheat: {
    baseEtMm: 4.0,
    targetMoistureMin: 40,
    targetMoistureMax: 60,
    stageKc: { germination: 0.55, vegetative: 0.85, flowering: 1.15, fruiting: 1.05, ripening: 0.55 },
    tips: {
      en: "Crown Root Initiation (CRI) & milking stages are highly heat-sensitive. Light evening/dawn irrigation reduces terminal heat stress during grain filling.",
      hi: "सीआरआई (CRI) और दूधिया अवस्था ताप संवेदनशील हैं। दाने भरते समय सुबह/शाम हल्की सिंचाई से हीट स्ट्रेस कम होता है।",
      mr: "मुकुटमुळे फुटणे (CRI) व दाणे भरण्याची अवस्था उष्णतेला संवेदनशील आहे. पहाटे किंवा संध्याकाळी हलके पाणी दिल्यास उष्णतेचा ताण कमी होतो.",
    },
  },
  tur_pigeonpea: {
    baseEtMm: 3.4,
    targetMoistureMin: 30,
    targetMoistureMax: 50,
    stageKc: { germination: 0.45, vegetative: 0.7, flowering: 1.0, fruiting: 0.95, ripening: 0.55 },
    tips: {
      en: "Deep-rooted hardy crop; 1–2 protective drip cycles during flowering/pod set boosts yield by 28% in dry El Niño winters.",
      hi: "गहरी जड़ वाली फसल; फूल व फली अवस्था में 1–2 जीवनरक्षक ड्रिप सिंचाई से सूखे में 28% अधिक उपज मिलती है।",
      mr: "खोल मुळांचे पीक; फुलोरा व शेंगा अवस्थेत १–२ वेळा ठिबक सिंचन केल्यास कोरड्या हंगामात २८% उत्पादन वाढते.",
    },
  },
  gram_chana: {
    baseEtMm: 3.1,
    targetMoistureMin: 32,
    targetMoistureMax: 48,
    stageKc: { germination: 0.45, vegetative: 0.7, flowering: 0.95, fruiting: 0.9, ripening: 0.45 },
    tips: {
      en: "Avoid excess watering in Vertisol soil to prevent wilt. Irrigate lightly only at pre-flowering and pod development.",
      hi: "काली मिट्टी में अधिक पानी देने से उकठा रोग हो सकता है। केवल फूल से पहले और फली बनते समय हल्की सिंचाई करें।",
      mr: "काळ्या जमिनीत जास्त पाणी दिल्यास मर रोग होऊ शकतो. फक्त फुलोऱ्यापूर्वी आणि घाटे भरताना हलके पाणी द्या.",
    },
  },
};

window.NV_SOIL_FACTORS = {
  black_cotton: { retention: 1.15, drainage: "Low-Med", intervalDays: 5 },
  clay_loam: { retention: 1.08, drainage: "Medium", intervalDays: 4 },
  loamy: { retention: 1.0, drainage: "Optimal", intervalDays: 3 },
  sandy_loam: { retention: 0.85, drainage: "Fast", intervalDays: 2 },
};

window.computeCropRecommendation = function (crop, weather, ensoOni, lang) {
  const profile = window.NV_CROP_PROFILES[crop.type] || window.NV_CROP_PROFILES.cotton;
  const soil = window.NV_SOIL_FACTORS[crop.soil] || window.NV_SOIL_FACTORS.black_cotton;
  const kc = profile.stageKc[crop.stage] || 0.9;

  // Adjust ET by temperature & El Niño ONI heat factor
  const temp = weather && weather.temp ? weather.temp : 36;
  const tempFactor = Math.max(0.75, 1 + (temp - 30) * 0.032);
  const ensoFactor = 1 + Math.max(0, ensoOni) * 0.08;
  const rainProb = weather && weather.rainProb !== undefined ? weather.rainProb : 15;

  // Daily mm & total Liters for field size (1 acre = 4046.86 m² -> 1 mm = 4046.86 L/acre)
  let mmPerDay = profile.baseEtMm * kc * tempFactor * ensoFactor * (1 / soil.retention);
  if (rainProb >= 60) {
    mmPerDay *= 0.25; // Rain-skip reduction
  }

  const litersPerDay = Math.round(mmPerDay * 4046.86 * (parseFloat(crop.size) || 1));
  const deficit = Math.max(0, profile.targetMoistureMin - crop.moisture);

  let urgency = "optimal";
  if (crop.moisture < profile.targetMoistureMin - 6) urgency = "critical";
  else if (crop.moisture < profile.targetMoistureMin) urgency = "stress";
  else if (crop.moisture > profile.targetMoistureMax + 10) urgency = "excess";

  const timeWindow =
    temp >= 37
      ? lang === "hi"
        ? "05:00 – 07:15 AM (कम वाष्पीकरण)"
        : lang === "mr"
        ? "०५:०० – ०७:१५ AM (कमी बाष्पीभवन)"
        : "05:00 – 07:15 AM (Low Evap)"
      : lang === "hi"
      ? "06:00 – 08:30 AM"
      : lang === "mr"
      ? "०६:०० – ०८:३० AM"
      : "06:00 – 08:30 AM";

  return {
    mmPerDay: mmPerDay.toFixed(1),
    litersPerDay,
    targetMin: profile.targetMoistureMin,
    targetMax: profile.targetMoistureMax,
    deficit,
    urgency,
    timeWindow,
    intervalDays: soil.intervalDays,
    tip: profile.tips[lang] || profile.tips.en,
    rainHold: rainProb >= 60,
  };
};

window.NV_DEFAULT_STATE = {
  lang: "en",
  region: "nagpur",
  ensoScenario: "strong_el_nino", // live | strong_el_nino | mod_el_nino | neutral | la_nina
  mapLayer: "el_nino", // el_nino | heat | drought | flood | moisture
  customLocation: null, // { id: "custom", short, name: {en,hi,mr}, lat, lon, terrain, droughtScore, floodScore, heatRisk }
  weatherApi: {
    provider: "open_meteo", // open_meteo | openweathermap | weatherapi
    apiKey: "",
  },
  thresholds: {
    lowMoisture: 32,
    excessMoisture: 75,
    heatwaveTemp: 38,
  },
  rainSkipEnabled: true,
  crops: [
    {
      id: "crop-1",
      fieldName: "Katol Orchard Block A",
      type: "nagpur_orange",
      size: 4.5,
      soil: "black_cotton",
      stage: "flowering",
      moisture: 36,
      zoneId: "zone-a",
    },
    {
      id: "crop-2",
      fieldName: "Wardha Road Plot 02",
      type: "cotton",
      size: 6.0,
      soil: "black_cotton",
      stage: "fruiting",
      moisture: 29,
      zoneId: "zone-b",
    },
    {
      id: "crop-3",
      fieldName: "Kalmeshwar East",
      type: "soybean",
      size: 5.0,
      soil: "clay_loam",
      stage: "flowering",
      moisture: 48,
      zoneId: "zone-c",
    },
    {
      id: "crop-4",
      fieldName: "Hingna Canal Side",
      type: "wheat",
      size: 3.5,
      soil: "loamy",
      stage: "vegetative",
      moisture: 78,
      zoneId: "zone-d",
    },
  ],
  sensors: [
    {
      id: "NV-SOIL-01",
      name: "Katol Orange Root Probe",
      type: "Soil Moisture & EC",
      field: "Katol Orchard Block A",
      status: "online",
      battery: 88,
      rssi: -64,
      reading: "36% VWC | 1.4 dS/m",
      lastPing: "18s ago",
    },
    {
      id: "NV-SOIL-02",
      name: "Wardha Cotton Deep Probe",
      type: "Soil Moisture (30cm)",
      field: "Wardha Road Plot 02",
      status: "online",
      battery: 74,
      rssi: -71,
      reading: "29% VWC | 33.4°C",
      lastPing: "42s ago",
    },
    {
      id: "NV-AWS-03",
      name: "Nagpur Micro-Weather Node",
      type: "Ambient Temp / RH / UV",
      field: "Central Farm Mast",
      status: "online",
      battery: 95,
      rssi: -52,
      reading: "38.2°C | 28% RH",
      lastPing: "9s ago",
    },
    {
      id: "NV-RAIN-04",
      name: "Kalmeshwar Tipping Rain Gauge",
      type: "Precipitation Sensor",
      field: "Kalmeshwar East",
      status: "offline",
      battery: 12,
      rssi: -99,
      reading: "NO SIGNAL",
      lastPing: "47m ago",
    },
    {
      id: "NV-FLOW-05",
      name: "Main Drip Manifold Meter",
      type: "Ultrasonic Flow Meter",
      field: "Pump House 01",
      status: "online",
      battery: 91,
      rssi: -58,
      reading: "142 L/min | 2.1 bar",
      lastPing: "6s ago",
    },
  ],
  zones: [
    { id: "zone-a", name: "Zone A — Nagpur Orange Drip", active: false, flowLpm: 120, durationMin: 45, moisture: 36 },
    { id: "zone-b", name: "Zone B — Cotton Sub-Drip", active: true, flowLpm: 145, durationMin: 60, moisture: 29 },
    { id: "zone-c", name: "Zone C — Soybean Micro-Sprinkler", active: false, flowLpm: 180, durationMin: 35, moisture: 48 },
    { id: "zone-d", name: "Zone D — Wheat Furrow Valve", active: false, flowLpm: 210, durationMin: 30, moisture: 78 },
  ],
  schedules: [
    { id: "sch-1", zoneId: "zone-a", cropLabel: "Nagpur Orange (Katol)", time: "05:30 AM", duration: 45, days: "Daily", enabled: true },
    { id: "sch-2", zoneId: "zone-b", cropLabel: "Cotton (Wardha Rd)", time: "06:15 AM", duration: 60, days: "Alt Days", enabled: true },
    { id: "sch-3", zoneId: "zone-c", cropLabel: "Soybean (Kalmeshwar)", time: "06:30 PM", duration: 35, days: "Every 3d", enabled: true },
  ],
  waterMonth: {
    budgetKl: 4800,
    usedKl: 3120,
    savedKl: 680,
    evapLossPct: 16.4,
    dripEfficiencyPct: 91,
    dailySeriesKl: [
      98, 104, 110, 118, 112, 92, 86, 102, 122, 134,
      115, 106, 96, 108, 118, 136, 114, 102, 94, 105,
      112, 120, 99, 95, 101, 109, 103, 94, 88, 77
    ],
  },
  dismissedAlerts: [],
};
