// NinoVanguard Main Application Controller

(function () {
  const STORAGE_KEY = "ninovanguard_state_v1";

  function loadState() {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        return {
          ...structuredClone(window.NV_DEFAULT_STATE),
          ...parsed,
          thresholds: {
            ...window.NV_DEFAULT_STATE.thresholds,
            ...(parsed.thresholds || {}),
          },
        };
      }
    } catch (e) {}
    return structuredClone(window.NV_DEFAULT_STATE);
  }

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(window.NV_STATE));
    } catch (e) {}
  }

  window.NV_STATE = loadState();

  let currentPage = "dashboard";
  let liveWeather = null;
  let keyHubsWeather = [];
  let forceHeatwavePreview = false;
  let advisorHistory = [];
  let leafCropType = "nagpur_orange";
  let leafScanResult = null;
  let leafScanning = false;
  let isListening = false;
  let autoSpeakVoice = false;
  let voiceStatusMsg = "";
  let activeRecognition = null;

  function getSpeechLocale(lang) {
    if (lang === "hi") return "hi-IN";
    if (lang === "mr") return "mr-IN";
    return "en-IN";
  }

  function stopSpeaking() {
    if (window.speechSynthesis) {
      window.speechSynthesis.cancel();
    }
  }

  function speakText(text) {
    if (!window.speechSynthesis || !text) return;
    window.speechSynthesis.cancel();
    const clean = text.replace(/[•|]/g, ", ").replace(/\n+/g, ". ");
    const utter = new SpeechSynthesisUtterance(clean);
    const locale = getSpeechLocale(window.NV_STATE.lang);
    utter.lang = locale;
    utter.rate = 0.98;
    const voices = window.speechSynthesis.getVoices() || [];
    const match = voices.find((v) => v.lang && v.lang.toLowerCase().startsWith(locale.split("-")[0]));
    if (match) utter.voice = match;
    window.speechSynthesis.speak(utter);
  }

  function rgbToHsv(r, g, b) {
    r /= 255; g /= 255; b /= 255;
    const max = Math.max(r, g, b), min = Math.min(r, g, b);
    const d = max - min;
    let h = 0;
    const s = max === 0 ? 0 : d / max;
    const v = max;
    if (d !== 0) {
      if (max === r) h = ((g - b) / d + (g < b ? 6 : 0)) / 6;
      else if (max === g) h = ((b - r) / d + 2) / 6;
      else h = ((r - g) / d + 4) / 6;
    }
    return [h * 360, s * 100, v * 100];
  }

  const LEAF_DISEASE_DB = {
    nagpur_orange: {
      healthy: {
        name: { en: "Healthy Nagpur Orange Foliage", hi: "स्वस्थ नागपुर संतरा पत्तियां", mr: "निरोगी नागपूर संत्रा पाने" },
        advice: {
          en: "Chlorophyll levels are strong. Maintain early-morning drip (05:30 AM) and organic basin mulching during El Niño heat.",
          hi: "क्लोरोफिल स्तर उत्तम है। अल नीनो गर्मी में सुबह 05:30 बजे ड्रिप और थालों में मल्चिंग जारी रखें।",
          mr: "पानांमधील हरितद्रव्य उत्तम आहे. अल निनो उष्णतेत पहाटे ५:३० ला ठिबक व आळ्यात मल्चिंग चालू ठेवा.",
        },
      },
      lesion: {
        name: { en: "Citrus Canker / Alternaria Leaf Spot", hi: "सिट्रस कैंकर / अल्टरनेरिया धब्बा रोग", mr: "सिट्रस कॅंकर / अल्टरनेरिया ठिपके रोग" },
        advice: {
          en: "Detected dark necrotic/corky lesions. Prune infected twigs and spray Copper Oxychloride (0.3%) + Streptocycline (100 ppm). Avoid overhead wetting.",
          hi: "पत्तियों पर गहरे धब्बे मिले हैं। प्रभावित टहनियां काटें और कॉपर ऑक्सीक्लोराइड (0.3%) + स्ट्रेप्टोसाइक्लिन (100 ppm) का छिड़काव करें। ऊपर से पानी न डालें।",
          mr: "पानांवर काळे/तपकिरी डाग दिसत आहेत. रोगट फांद्या कापून कॉपर ऑक्सिक्लोराइड (०.३%) + स्ट्रेप्टोसायक्लिन (१०० ppm) फवारणी करा. पानांवर पाणी पडू देऊ नका.",
        },
      },
      yellow: {
        name: { en: "Citrus Greening / Nitrogen-Zinc Chlorosis", hi: "सिट्रस ग्रीनिंग / जिंक-नाइट्रोजन पीलापन", mr: "सिट्रस ग्रीनिंग / जस्त-नत्र पिवळेपणा" },
        advice: {
          en: "Elevated leaf yellowing detected. Apply foliar Zinc Sulphate (0.5%) + Urea (1%) at dusk, and check root-zone drip moisture for heat stress.",
          hi: "पत्तियों में पीलापन अधिक है। शाम को जिंक सल्फेट (0.5%) + यूरिया (1%) का छिड़काव करें और जड़ों की नमी जांचें।",
          mr: "पानांवर पिवळेपणा जास्त आहे. संध्याकाळी झिंक सल्फेट (०.५%) + युरिया (१%) फवारणी करा आणि मुळांशी ओलावा तपासा.",
        },
      },
      powdery: {
        name: { en: "Powdery Mildew / Mite Stippling", hi: "चूर्णिल फफूंदी / माइट प्रकोप", mr: "भुरी रोग / कोळी प्रादुर्भाव" },
        advice: {
          en: "White powdery patches detected. Spray Wettable Sulphur (0.25%) in cool morning hours; avoid spraying above 35°C.",
          hi: "सफेद चूर्णिल धब्बे दिखे हैं। सुबह ठंडे समय में घुलनशील गंधक (0.25%) का छिड़काव करें; 35°C से अधिक तापमान में छिड़काव न करें।",
          mr: "पांढरे भुरीचे डाग दिसत आहेत. सकाळी थंड वेळी पाण्यात विरघळणारे गंधक (०.२५%) फवारा; ३५°C पेक्षा जास्त तापमानात फवारणी टाळा.",
        },
      },
    },
    cotton: {
      healthy: {
        name: { en: "Healthy Bt Cotton Foliage", hi: "स्वस्थ कपास की पत्तियां", mr: "निरोगी कापूस पाने" },
        advice: {
          en: "Optimal leaf vigor. Keep soil moisture between 35–55% to prevent boll shedding under El Niño warmth.",
          hi: "पत्तियां स्वस्थ हैं। अल नीनो गर्मी में बॉल झड़ने से रोकने हेतु नमी 35–55% बनाए रखें।",
          mr: "पाने निरोगी आहेत. बोंडगळ टाळण्यासाठी जमिनीचा ओलावा ३५–५५% राखा.",
        },
      },
      lesion: {
        name: { en: "Bacterial Blight / Alternaria Spot", hi: "जीवाणु झुलसा / अल्टरनेरिया पत्ती धब्बा", mr: "जिवाणू करपा / अल्टरनेरिया ठिपके" },
        advice: {
          en: "Angular brown/black lesions detected. Apply Copper Oxychloride (2.5 g/L) or Mancozeb (2 g/L) and pause excess irrigation.",
          hi: "कोणीय भूरे-काले धब्बे दिखे हैं। कॉपर ऑक्सीक्लोराइड (2.5 ग्राम/लीटर) या मैंकोज़ेब (2 ग्राम/लीटर) छिड़कें।",
          mr: "कोनीय तपकिरी-काळे डाग आढळले आहेत. कॉपर ऑक्सिक्लोराइड (२.५ ग्रॅम/लिटर) किंवा मॅन्कोझेब (२ ग्रॅम/लिटर) फवारा.",
        },
      },
      yellow: {
        name: { en: "Reddening / Magnesium-Heat Stress", hi: "लाल्या रोग / मैग्नीशियम-ताप तनाव", mr: "लाल्या रोग / मॅग्नेशियम-उष्णता ताण" },
        advice: {
          en: "Chlorosis/reddening trend spotted. Spray Magnesium Sulphate (1%) + 19:19:19 (1%) and run early-morning drip.",
          hi: "पीलापन/लाल्या के लक्षण हैं। मैग्नीशियम सल्फेट (1%) + 19:19:19 (1%) का छिड़काव करें और सुबह ड्रिप चलाएं।",
          mr: "पिवळेपणा/लाल्याची लक्षणे आहेत. मॅग्नेशियम सल्फेट (१%) + १९:१९:१९ (१%) फवारा आणि पहाटे ठिबक चालवा.",
        },
      },
      powdery: {
        name: { en: "Whitefly Sooty / Grey Mildew (Dahiya)", hi: "दहिया रोग (ग्रे मिल्ड्यू) / सफेद मक्खी", mr: "दह्या रोग / पांढरी माशी" },
        advice: {
          en: "Grey-white patches detected. Apply Carbendazim (1 g/L) or Sulphur dust, and monitor yellow sticky traps.",
          hi: "सफेद-धूसर धब्बे दिखे हैं। कार्बेन्डाजिम (1 ग्राम/लीटर) का छिड़काव करें और पीले चिपचिपे ट्रैप लगाएं।",
          mr: "पांढरट-राखाडी डाग दिसत आहेत. कार्बेन्डाझिम (१ ग्रॅम/लिटर) फवारा आणि पिवळे चिकट सापळे लावा.",
        },
      },
    },
    soybean: {
      healthy: {
        name: { en: "Healthy Soybean Canopy", hi: "स्वस्थ सोयाबीन फसल", mr: "निरोगी सोयाबीन पीक" },
        advice: {
          en: "Good green canopy density. Hold irrigation if Open-Meteo rain probability exceeds 60%.",
          hi: "पत्ती स्वास्थ्य उत्तम है। यदि वर्षा की संभावना 60% से अधिक हो तो सिंचाई रोकें।",
          mr: "पानांचा हिरवेपणा उत्तम आहे. पावसाची शक्यता ६०% पेक्षा जास्त असल्यास सिंचन थांबवा.",
        },
      },
      lesion: {
        name: { en: "Soybean Rust / Frog-Eye Leaf Spot", hi: "सोयाबीन रतुआ / फ्रॉग-आई धब्बा रोग", mr: "सोयाबीन तांबेरा / ठिपके रोग" },
        advice: {
          en: "Rusty-brown pustules detected. Spray Hexaconazole (1 ml/L) or Azoxystrobin + Tebuconazole at early pod stage.",
          hi: "भूरे रतुआ धब्बे मिले हैं। फली की प्रारंभिक अवस्था में हेक्साकोनाजोल (1 मिली/लीटर) का छिड़काव करें।",
          mr: "तांबेरा सदृश तपकिरी डाग आढळले आहेत. शेंगा भरताना हेक्साकोनाझोल (१ मिली/लिटर) फवारणी करा.",
        },
      },
      yellow: {
        name: { en: "Yellow Mosaic Virus / Iron Chlorosis", hi: "पीला मोजेक वायरस / आयरन कमी", mr: "पिवळा मोझॅक विषाणू / लोह कमतरता" },
        advice: {
          en: "Yellow mottling detected. Rogue severely affected plants and control whitefly vector with Thiamethoxam (0.25 g/L).",
          hi: "पीले चितकबरे धब्बे दिखे हैं। सफेद मक्खी नियंत्रण हेतु थायमेथोक्साम (0.25 ग्राम/लीटर) छिड़कें।",
          mr: "पिवळे ठिपके दिसत आहेत. पांढरी माशी नियंत्रणासाठी थायामेथोक्झाम (०.२५ ग्रॅम/लिटर) फवारा.",
        },
      },
      powdery: {
        name: { en: "Soybean Powdery Mildew", hi: "सोयाबीन चूर्णिल फफूंदी", mr: "सोयाबीन भुरी रोग" },
        advice: {
          en: "Powdery white coating detected. Apply Wettable Sulphur (2.5 g/L) during cool evening hours.",
          hi: "सफेद पाउडर जैसा आवरण दिखा है। शाम को घुलनशील गंधक (2.5 ग्राम/लीटर) का छिड़काव करें।",
          mr: "पानांवर पांढरी बुरशी दिसत आहे. संध्याकाळी पाण्यात विरघळणारे गंधक (२.५ ग्रॅम/लिटर) फवारा.",
        },
      },
    },
    wheat: {
      healthy: {
        name: { en: "Healthy Wheat Flag Leaf", hi: "स्वस्थ गेहूं की पत्तियां", mr: "निरोगी गहू पाने" },
        advice: {
          en: "Foliage is healthy. Ensure light irrigation at milking stage if daytime temp exceeds 35°C.",
          hi: "पत्तियां स्वस्थ हैं। तापमान 35°C से ऊपर जाने पर दूधिया अवस्था में हल्की सिंचाई दें।",
          mr: "पाने निरोगी आहेत. तापमान ३५°C वर गेल्यास दाणे भरताना हलके पाणी द्या.",
        },
      },
      lesion: {
        name: { en: "Wheat Brown / Leaf Rust & Blight", hi: "गेहूं का भूरा रतुआ / झुलसा", mr: "गव्हावरील तपकिरी तांबेरा / करपा" },
        advice: {
          en: "Rust/blight lesions detected. Spray Propiconazole 25 EC (1 ml/L) immediately to protect grain weight.",
          hi: "रतुआ धब्बे दिखे हैं। दाने का वजन बचाने हेतु तुरंत प्रोपिकोनाजोल 25 EC (1 मिली/लीटर) छिड़कें।",
          mr: "तांबेरा डाग दिसत आहेत. दाण्यांचे वजन टिकवण्यासाठी त्वरित प्रोपिकोनाझोल २५ EC (१ मिली/लिटर) फवारा.",
        },
      },
      yellow: {
        name: { en: "Yellow Rust / Terminal Heat Chlorosis", hi: "पीला रतुआ / ताप जनित पीलापन", mr: "पिवळा तांबेरा / उष्णतेचा पिवळेपणा" },
        advice: {
          en: "Yellow streaks/chlorosis found. Apply light dawn irrigation to cool canopy and check for stripe rust pustules.",
          hi: "पीली धारियां/पीलापन मिला है। फसल को ठंडा रखने हेतु भोर में हल्की सिंचाई करें।",
          mr: "पिवळे पट्टे दिसत आहेत. पीक थंड ठेवण्यासाठी पहाटे हलके सिंचन करा.",
        },
      },
      powdery: {
        name: { en: "Wheat Powdery Mildew", hi: "गेहूं चूर्णिल आसिता", mr: "गव्हावरील भुरी रोग" },
        advice: {
          en: "White fungal patches detected. Apply Sulphur 80 WP (2 g/L) and avoid excess nitrogen top-dressing.",
          hi: "सफेद फफूंदी दिखी है। सल्फर 80 WP (2 ग्राम/लीटर) छिड़कें और अतिरिक्त यूरिया न दें।",
          mr: "पांढरी बुरशी दिसत आहे. सल्फर ८० WP (२ ग्रॅम/लिटर) फवारा आणि अतिरिक्त युरिया टाळा.",
        },
      },
    },
  };

  function analyzeLeafFile(file, cropKey) {
    if (!file || !file.type.startsWith("image/")) return;
    leafScanning = true;
    renderCurrentPage();

    const reader = new FileReader();
    reader.onload = (ev) => {
      const dataUrl = ev.target.result;
      const img = new Image();
      img.onload = () => {
        const size = 120;
        const canvas = document.createElement("canvas");
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext("2d");
        ctx.drawImage(img, 0, 0, size, size);
        const { data } = ctx.getImageData(0, 0, size, size);

        let greenPx = 0;
        let yellowPx = 0;
        let lesionPx = 0;
        let powderyPx = 0;
        let leafPx = 0;

        for (let i = 0; i < data.length; i += 4) {
          const r = data[i], g = data[i + 1], b = data[i + 2], a = data[i + 3];
          if (a < 100) continue;
          const [h, s, v] = rgbToHsv(r, g, b);
          // Skip pure black/dark shadow or bright studio white background
          if (v < 12) continue;
          if (s < 12 && v > 88) continue;

          leafPx++;
          if (s < 22 && v >= 68 && v <= 90) {
            powderyPx++;
          } else if (h >= 70 && h <= 165 && s >= 18) {
            greenPx++;
          } else if (h >= 38 && h < 70 && s >= 24) {
            yellowPx++;
          } else if ((h < 38 || h > 330) && v < 65 && s >= 20) {
            lesionPx++;
          } else if (g >= r && g >= b) {
            greenPx++;
          } else {
            lesionPx++;
          }
        }

        const total = Math.max(1, leafPx);
        const healthyPct = Math.round((greenPx / total) * 100);
        const yellowPct = Math.round((yellowPx / total) * 100);
        const lesionPct = Math.round((lesionPx / total) * 100);
        const powderyPct = Math.round((powderyPx / total) * 100);

        let category = "healthy";
        let severity = "healthy";
        let confidence = 89;

        if (lesionPct >= 14) {
          category = "lesion";
          severity = lesionPct >= 28 ? "critical" : "moderate";
          confidence = Math.min(96, 76 + Math.round(lesionPct * 0.6));
        } else if (yellowPct >= 18) {
          category = "yellow";
          severity = yellowPct >= 34 ? "critical" : "moderate";
          confidence = Math.min(94, 74 + Math.round(yellowPct * 0.55));
        } else if (powderyPct >= 18) {
          category = "powdery";
          severity = "moderate";
          confidence = Math.min(92, 72 + Math.round(powderyPct * 0.5));
        } else {
          confidence = Math.min(96, 78 + Math.round(healthyPct * 0.18));
        }

        const db = LEAF_DISEASE_DB[cropKey] || LEAF_DISEASE_DB.nagpur_orange;
        const entry = db[category] || db.healthy;

        leafScanResult = {
          imageUrl: dataUrl,
          fileName: file.name,
          cropKey,
          category,
          severity,
          confidence,
          healthyPct,
          yellowPct,
          lesionPct,
          entry,
        };
        leafScanning = false;
        renderCurrentPage();
      };
      img.src = dataUrl;
    };
    reader.readAsDataURL(file);
  }

  function toggleVoiceRecognition() {
    const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRec) {
      voiceStatusMsg = t("advisor.voiceUnsupported");
      renderCurrentPage();
      return;
    }
    if (isListening && activeRecognition) {
      activeRecognition.stop();
      isListening = false;
      renderCurrentPage();
      return;
    }

    stopSpeaking();
    const rec = new SpeechRec();
    rec.lang = getSpeechLocale(window.NV_STATE.lang);
    rec.interimResults = false;
    rec.maxAlternatives = 1;
    activeRecognition = rec;
    isListening = true;
    voiceStatusMsg = "";
    renderCurrentPage();

    rec.onresult = (event) => {
      const transcript = event.results?.[0]?.[0]?.transcript?.trim();
      isListening = false;
      if (transcript) {
        const reply = generateAdvisorReply(transcript);
        advisorHistory.push({ role: "user", text: transcript });
        advisorHistory.push({ role: "ai", text: reply });
        renderCurrentPage();
        const box = document.getElementById("advisor-messages");
        if (box) box.scrollTop = box.scrollHeight;
        if (autoSpeakVoice) speakText(reply);
      } else {
        renderCurrentPage();
      }
    };
    rec.onerror = () => {
      isListening = false;
      renderCurrentPage();
    };
    rec.onend = () => {
      isListening = false;
      renderCurrentPage();
    };
    rec.start();
  }

  function getActiveRegionObj() {
    const st = window.NV_STATE;
    return window.resolveActiveLocation(st.region, st.customLocation);
  }

  async function selectCustomLocation(name, admin1, lat, lon) {
    const shortName = `${name.toUpperCase().slice(0, 12)}${admin1 ? `, ${admin1.slice(0, 2).toUpperCase()}` : ""}`;
    // Estimate hazard baseline from latitude/longitude
    const dThar = Math.hypot(lon - 72.5, lat - 26.8);
    const dNE = Math.hypot(lon - 92.5, lat - 26.3);
    const heatRisk = Math.round(Math.max(35, Math.min(95, 78 - dNE * 2.5 + Math.exp(-(dThar * dThar) / 30) * 18)));
    const droughtScore = Math.round(Math.max(18, Math.min(92, 62 - dNE * 3 + Math.exp(-(dThar * dThar) / 30) * 28)));
    const floodScore = Math.round(Math.max(14, Math.min(92, 34 + Math.exp(-(dNE * dNE) / 28) * 55)));

    window.NV_STATE.region = "custom";
    window.NV_STATE.customLocation = {
      id: "custom",
      short: shortName,
      name: { en: `${name} (${admin1 || "India"})`, hi: `${name} (${admin1 || "भारत"})`, mr: `${name} (${admin1 || "भारत"})` },
      lat,
      lon,
      terrain: `${lat.toFixed(2)}°N, ${lon.toFixed(2)}°E • Custom Pin`,
      baseTempOffset: 1.0,
      droughtScore,
      floodScore,
      heatRisk,
    };
    saveState();
    await refreshWeather();
  }

  // Build dynamic alerts from live crops, sensors, weather, and schedules
  function computeAlerts() {
    const st = window.NV_STATE;
    const alerts = [];

    // 1. Low Soil Moisture
    st.crops.forEach((crop) => {
      if (crop.moisture <= st.thresholds.lowMoisture) {
        const cName = t(`cropNames.${crop.type}`);
        alerts.push({
          id: `low-${crop.id}`,
          type: "low_moisture",
          severity: "critical",
          title: t("alerts.low_moisture"),
          detail: `${cName} (${crop.fieldName}) — ${crop.moisture}% (< ${st.thresholds.lowMoisture}%)`,
          actionPage: "crops",
        });
      }
      // 2. Excess Watering
      if (crop.moisture >= st.thresholds.excessMoisture) {
        const cName = t(`cropNames.${crop.type}`);
        alerts.push({
          id: `excess-${crop.id}`,
          type: "excess_watering",
          severity: "warning",
          title: t("alerts.excess_watering"),
          detail: `${cName} (${crop.fieldName}) — ${crop.moisture}% (> ${st.thresholds.excessMoisture}%)`,
          actionPage: "irrigation",
        });
      }
    });

    // 3. Expected Rainfall
    if (liveWeather && liveWeather.maxNextRain >= 55) {
      alerts.push({
        id: "rain-expected",
        type: "expected_rainfall",
        severity: "info",
        title: t("alerts.expected_rainfall"),
        detail: `${liveWeather.maxNextRain}% prob in next 8h — Rain-Skip ${st.rainSkipEnabled ? "ARMED" : "OFF"}`,
        actionPage: "irrigation",
      });
    }

    // 4. Sensor Offline
    st.sensors
      .filter((s) => s.status === "offline")
      .forEach((s) => {
        alerts.push({
          id: `sensor-${s.id}`,
          type: "sensor_offline",
          severity: "critical",
          title: t("alerts.sensor_offline"),
          detail: `${s.id} (${s.name}) — ${s.lastPing}`,
          actionPage: "sensors",
        });
      });

    // 5. Upcoming Irrigation Schedule
    const nextSch = st.schedules.find((sch) => sch.enabled);
    if (nextSch) {
      alerts.push({
        id: `sch-${nextSch.id}`,
        type: "upcoming_irrigation",
        severity: "schedule",
        title: t("alerts.upcoming_irrigation"),
        detail: `${nextSch.cropLabel} • ${nextSch.time} (${nextSch.duration}m)`,
        actionPage: "irrigation",
      });
    }

    return alerts.filter((a) => !st.dismissedAlerts.includes(a.id));
  }

  function updateGlobalChrome() {
    const st = window.NV_STATE;
    const reg = getActiveRegionObj();
    const enso = window.NV_ENSO_PROFILES[st.ensoScenario] || window.NV_ENSO_PROFILES.strong_el_nino;

    // Static i18n nodes
    document.querySelectorAll("[data-i18n]").forEach((el) => {
      const key = el.getAttribute("data-i18n");
      el.textContent = t(key);
    });

    // Language active buttons
    document.querySelectorAll(".lang-btn").forEach((btn) => {
      btn.classList.toggle("active", btn.getAttribute("data-lang") === st.lang);
    });

    // Region header
    const hName = document.getElementById("header-region-name");
    const hCoords = document.getElementById("header-coords");
    const hSel = document.getElementById("header-region-select");
    if (hName) hName.textContent = reg.short;
    if (hCoords) hCoords.textContent = `${reg.lat.toFixed(2)}°N ${reg.lon.toFixed(2)}°E`;
    if (hSel) {
      let customOpt = hSel.querySelector('option[value="custom"]');
      if (st.region === "custom" && st.customLocation) {
        if (!customOpt) {
          customOpt = document.createElement("option");
          customOpt.value = "custom";
          hSel.prepend(customOpt);
        }
        customOpt.textContent = `★ ${st.customLocation.short}`;
      } else if (customOpt) {
        customOpt.remove();
      }
      hSel.value = st.region;
    }

    // Live API indicator
    const dot = document.getElementById("api-live-dot");
    if (dot) {
      dot.className = liveWeather?.isLive
        ? "w-2 h-2 rounded-full bg-cropgreen animate-pulse"
        : "w-2 h-2 rounded-full bg-amber-400";
    }

    // Sidebar ENSO card
    const oniBadge = document.getElementById("sidebar-oni-badge");
    const ensoPhase = document.getElementById("sidebar-enso-phase");
    const ensoDesc = document.getElementById("sidebar-enso-desc");
    const ensoBar = document.getElementById("sidebar-enso-bar");
    if (oniBadge) oniBadge.textContent = `ONI ${enso.oni >= 0 ? "+" : ""}${enso.oni.toFixed(1)}°C`;
    if (ensoPhase) ensoPhase.textContent = t(enso.labelKey);
    if (ensoDesc) ensoDesc.textContent = t(enso.descKey);
    if (ensoBar) {
      const pct = Math.min(100, Math.max(20, Math.round(((enso.oni + 2) / 4) * 100)));
      ensoBar.style.width = `${pct}%`;
    }

    // Heatwave ambient mode
    const isHeatwave =
      forceHeatwavePreview ||
      (liveWeather && liveWeather.temp >= st.thresholds.heatwaveTemp) ||
      (reg.heatRisk >= 85 && st.ensoScenario === "strong_el_nino");
    document.body.classList.toggle("heatwave-active", !!isHeatwave);

    // Alerts count & drawer
    const alerts = computeAlerts();
    const countEl = document.getElementById("header-alert-count");
    if (countEl) countEl.textContent = String(alerts.length);
    renderAlertsDrawer(alerts);

    // Sync nav active state
    document.querySelectorAll("[data-nav]").forEach((btn) => {
      btn.classList.toggle("active", btn.getAttribute("data-nav") === currentPage);
    });
  }

  function renderAlertsDrawer(alerts) {
    const list = document.getElementById("alerts-drawer-list");
    if (!list) return;
    if (!alerts.length) {
      list.innerHTML = `<div class="p-6 rounded-2xl border border-white/10 bg-surface text-center text-xs text-zinc-400">${t("alerts.none")}</div>`;
      return;
    }
    const badgeStyles = {
      critical: "border-signal/50 bg-signal/15 text-red-300",
      warning: "border-amber-500/40 bg-amber-500/10 text-amber-300",
      info: "border-hydro/40 bg-hydro/10 text-sky-300",
      schedule: "border-emerald-500/40 bg-emerald-500/10 text-emerald-300",
    };
    list.innerHTML = alerts
      .map(
        (a) => `
      <div class="rounded-2xl border p-3.5 ${badgeStyles[a.severity] || badgeStyles.info}">
        <div class="flex items-start justify-between gap-2">
          <div>
            <div class="font-mono text-[11px] uppercase tracking-wider font-semibold">${a.title}</div>
            <div class="text-xs text-zinc-200 mt-1">${a.detail}</div>
          </div>
          <button data-dismiss-alert="${a.id}" class="text-[10px] font-mono px-2 py-0.5 rounded-full border border-white/20 hover:bg-white/10">${t("alerts.acknowledge")}</button>
        </div>
        <button data-goto-page="${a.actionPage}" class="mt-2.5 text-[11px] font-mono underline underline-offset-4 opacity-85 hover:opacity-100">→ ${t(`nav.${a.actionPage}`)}</button>
      </div>`
      )
      .join("");
  }

  // Dot-matrix SVG Weather Icon (Nothing OS style)
  function dotMatrixWeatherSvg(weatherCode, isHeatwave) {
    if (weatherCode >= 51) {
      // Dot matrix rain cloud
      return `
      <svg viewBox="0 0 120 120" class="w-24 h-24 sm:w-28 sm:h-28 mx-auto">
        <g fill="#E4E4E7">
          <circle cx="42" cy="46" r="5"/><circle cx="54" cy="40" r="5"/><circle cx="66" cy="40" r="5"/><circle cx="78" cy="46" r="5"/>
          <circle cx="34" cy="58" r="5"/><circle cx="46" cy="58" r="5"/><circle cx="58" cy="58" r="5"/><circle cx="70" cy="58" r="5"/><circle cx="82" cy="58" r="5"/>
        </g>
        <g fill="#38BDF8">
          <circle cx="42" cy="76" r="3.5" class="animate-bounce"/><circle cx="58" cy="84" r="3.5" class="animate-bounce" style="animation-delay:.15s"/>
          <circle cx="74" cy="76" r="3.5" class="animate-bounce" style="animation-delay:.3s"/>
        </g>
      </svg>`;
    }
    const coreColor = isHeatwave ? "#FF3B30" : "#F4F4F5";
    const haloColor = isHeatwave ? "#F59E0B" : "#71717A";
    // Dot matrix sun matching Screenshot 1 & 2
    let coreDots = "";
    const coords = [
      [48, 42], [60, 42], [72, 42],
      [42, 52], [54, 52], [66, 52], [78, 52],
      [42, 64], [54, 64], [66, 64], [78, 64],
      [48, 74], [60, 74], [72, 74],
    ];
    coords.forEach(([cx, cy]) => {
      coreDots += `<circle cx="${cx}" cy="${cy}" r="4.3" fill="${coreColor}" />`;
    });
    let haloDots = "";
    for (let i = 0; i < 12; i++) {
      const ang = (i / 12) * Math.PI * 2;
      const hx = 60 + Math.cos(ang) * 38;
      const hy = 58 + Math.sin(ang) * 38;
      haloDots += `<circle cx="${hx.toFixed(1)}" cy="${hy.toFixed(1)}" r="3.3" fill="${haloColor}" opacity="0.85"/>`;
    }
    return `
      <svg viewBox="0 0 120 120" class="w-24 h-24 sm:w-28 sm:h-28 mx-auto">
        <g class="dot-sun-halo">${haloDots}</g>
        <g class="dot-sun-core">${coreDots}</g>
      </svg>`;
  }

  // Smooth SVG Hourly Curve (aligned to 12-column grid centers)
  function buildHourlyCurveSvg(hourly) {
    const w = 600;
    const h = 95;
    const temps = hourly.map((x) => x.temp);
    const minT = Math.min(...temps) - 2;
    const maxT = Math.max(...temps) + 2;
    const span = Math.max(1, maxT - minT);

    const pts = hourly.map((pt, i) => {
      const x = ((i + 0.5) / hourly.length) * w;
      const y = h - 18 - ((pt.temp - minT) / span) * (h - 36);
      return [x, y];
    });

    let pathD = `M ${pts[0][0]} ${pts[0][1]}`;
    for (let i = 1; i < pts.length; i++) {
      const prev = pts[i - 1];
      const cur = pts[i];
      const mx = (prev[0] + cur[0]) / 2;
      pathD += ` C ${mx} ${prev[1]}, ${mx} ${cur[1]}, ${cur[0]} ${cur[1]}`;
    }

    const areaD = `${pathD} L ${pts[pts.length - 1][0]} ${h} L ${pts[0][0]} ${h} Z`;

    return `
      <svg viewBox="0 0 ${w} ${h}" preserveAspectRatio="none" class="w-full h-24 overflow-visible">
        <defs>
          <linearGradient id="tempAreaGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#8B5CF6" stop-opacity="0.38" />
            <stop offset="100%" stop-color="#06B6D4" stop-opacity="0.0" />
          </linearGradient>
          <linearGradient id="tempStrokeGrad" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stop-color="#8B5CF6" />
            <stop offset="50%" stop-color="#06B6D4" />
            <stop offset="100%" stop-color="#FF4D2E" />
          </linearGradient>
        </defs>
        <path d="${areaD}" fill="url(#tempAreaGrad)" />
        <path d="${pathD}" fill="none" stroke="url(#tempStrokeGrad)" stroke-width="2.5" />
        ${pts
          .map(
            ([x, y], idx) =>
              `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${idx === 0 ? 4.5 : 2.8}" fill="${
                idx === 0 ? "#FF4D2E" : "#06B6D4"
              }" />`
          )
          .join("")}
      </svg>`;
  }

  // ==================== PAGE RENDERERS ====================

  function renderDashboard() {
    const st = window.NV_STATE;
    const reg = getActiveRegionObj();
    const w = liveWeather;
    const enso = w.enso;
    const alerts = computeAlerts();

    const avgMoisture = Math.round(
      st.crops.reduce((acc, c) => acc + c.moisture, 0) / Math.max(1, st.crops.length)
    );
    const soilGaugePct = Math.round((avgMoisture + w.soilMoisturePct) / 2);

    const isHeatwave = forceHeatwavePreview || w.temp >= st.thresholds.heatwaveTemp;
    const isDrought = reg.droughtScore >= 70 && enso.oni >= 1.0;
    const isFlood = reg.floodScore >= 75 || w.maxNextRain >= 75;

    // Crop health score (0-100)
    const stressedCount = st.crops.filter((c) => {
      const rec = window.computeCropRecommendation(c, w, enso.oni, st.lang);
      return rec.urgency === "critical" || rec.urgency === "stress";
    }).length;
    const healthScore = Math.max(42, 96 - stressedCount * 14 - (isHeatwave ? 10 : 0));
    const healthLabel =
      healthScore >= 80 ? t("common.optimal") : healthScore >= 60 ? t("common.stress") : t("common.critical");

    const waterPct = Math.min(100, Math.round((st.waterMonth.usedKl / st.waterMonth.budgetKl) * 100));

    const hazardBannerText = isHeatwave
      ? `${t("dash.heatwaveAlert")} • ${w.temp}°C (${reg.short})`
      : isFlood
      ? `${t("dash.floodAlert")} • ${w.maxNextRain}% RAIN`
      : isDrought
      ? `${t("dash.droughtAlert")} • ${t(enso.labelKey)}`
      : `${t("dash.normalOps")} • ${reg.short}`;

    const ringCirc = 2 * Math.PI * 36;
    const soilDashOffset = ringCirc - (soilGaugePct / 100) * ringCirc;

    return `
      <div class="space-y-4 sm:space-y-5">
        <!-- Top Alert Ticker (Nothing OS style) -->
        <div class="nv-animate-card rounded-full border ${
          isHeatwave || isDrought ? "border-signal/45 bg-signal/12" : "border-white/15 bg-surface"
        } px-4 py-2 flex flex-wrap items-center justify-between gap-2">
          <div class="flex items-center gap-2.5 min-w-0">
            <span class="w-2 h-2 rounded-full ${isHeatwave ? "bg-signal animate-ping" : "bg-amber-400"} shrink-0"></span>
            <span class="font-mono text-[11px] sm:text-xs tracking-wide text-zinc-100 truncate">${hazardBannerText}</span>
          </div>
          <div class="flex items-center gap-2">
            <button id="toggle-heatwave-preview" class="font-mono text-[10px] px-2.5 py-0.5 rounded-full border ${
              forceHeatwavePreview ? "border-signal bg-signal text-white" : "border-white/20 text-zinc-300 hover:border-white/40"
            } transition">
              ${forceHeatwavePreview ? t("dash.heatwaveFxOn") : t("dash.heatwaveFx")}
            </button>
            <span class="font-mono text-[10px] px-2.5 py-0.5 rounded-full bg-violetpulse/20 border border-violetpulse/40 text-violet-200">
              ${w.isLive ? `${w.providerLabel || t("header.live")}` : t("header.fallback")}
            </span>
          </div>
        </div>

        <!-- 5 Key Weather Hubs Live Strip: Nagpur, Mumbai, Amritsar, Kerala, Assam (NE) -->
        <section class="nv-animate-card nv-card p-3.5 sm:p-4">
          <div class="flex items-center justify-between mb-2.5">
            <span class="font-mono text-[10px] tracking-widest text-cyan-400 uppercase font-semibold">${t("dash.hubStripTitle")}</span>
            <span class="font-mono text-[10px] text-zinc-400">${w.providerLabel || "Open-Meteo Live"}</span>
          </div>
          <div class="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5">
            ${keyHubsWeather
              .map((hub) => {
                const isSel = st.region === hub.id;
                return `
                <button data-select-hub="${hub.id}" class="text-left rounded-2xl border p-3 transition-all ${
                  isSel
                    ? "border-violetpulse bg-gradient-to-br from-violetpulse/25 to-cyan-500/10 shadow-lg shadow-violetpulse/20"
                    : "border-white/10 bg-surface2/70 hover:border-cyan-400/50"
                }">
                  <div class="flex items-center justify-between gap-1">
                    <span class="font-mono text-[10px] font-bold text-white truncate">${hub.region.short}</span>
                    <span class="w-1.5 h-1.5 rounded-full ${hub.isLive ? "bg-cropgreen" : "bg-amber-400"}"></span>
                  </div>
                  <div class="flex items-baseline justify-between mt-1.5">
                    <span class="font-display font-extrabold text-2xl text-white">${hub.temp}°C</span>
                    <span class="font-mono text-[10px] text-cyan-300">💧${hub.rainProb}%</span>
                  </div>
                  <div class="font-mono text-[10px] text-zinc-400 mt-1">RH ${hub.humidity}% • ${hub.wind} km/h</div>
                </button>`;
              })
              .join("")}
          </div>
        </section>

        <!-- Row 1: Studio Weather Hero + 3D India Cities Map -->
        <div class="grid grid-cols-1 xl:grid-cols-12 gap-4 sm:gap-5">
          <!-- Weather Hero Card (5 cols) -->
          <section class="nv-animate-card nv-card dot-grid-bg xl:col-span-5 p-5 sm:p-6 relative overflow-hidden flex flex-col justify-between">
            ${
              isHeatwave
                ? `<div class="pointer-events-none absolute -top-10 -right-10 w-52 h-52 flex items-center justify-center opacity-60">
                    <div class="heat-wave-ring w-28 h-28"></div>
                    <div class="heat-wave-ring delay-1 w-28 h-28"></div>
                    <div class="heat-wave-ring delay-2 w-28 h-28"></div>
                  </div>`
                : ""
            }
            <div class="flex items-start justify-between gap-4 relative z-10">
              <div>
                <div class="font-mono text-[11px] tracking-widest text-zinc-400 uppercase">${reg.name[st.lang] || reg.name.en}</div>
                <div class="font-dot text-6xl sm:text-7xl text-white leading-none mt-2">${w.temp}°</div>
                <div class="font-mono text-xs text-zinc-400 mt-2 tracking-wider">${t("dash.feelsLike")} ${w.feelsLike}°C</div>
              </div>
              <div class="shrink-0">
                ${dotMatrixWeatherSvg(w.weatherCode, isHeatwave)}
              </div>
            </div>

            <!-- 8 Circular Stat Dials (Nothing OS Weather Redesign) -->
            <div class="grid grid-cols-4 gap-2.5 sm:gap-3 mt-5 relative z-10">
              <div class="nv-dial nv-dial-light p-2">
                <span class="font-mono text-[11px] font-bold">↑ ${w.tempMax}°</span>
                <span class="w-8 border-t border-dashed border-zinc-400 my-1"></span>
                <span class="font-mono text-[11px] font-bold">↓ ${w.tempMin}°</span>
              </div>
              <div class="nv-dial p-2">
                <span class="font-mono text-[9px] text-zinc-400">${t("dash.rain")}</span>
                <span class="font-dot text-xl text-white">${w.rainProb}</span>
                <span class="font-mono text-[9px] text-zinc-500">%</span>
              </div>
              <div class="nv-dial p-2">
                <span class="font-mono text-[9px] text-zinc-400">${t("dash.wind")}</span>
                <span class="font-dot text-xl text-white">${w.wind}</span>
                <span class="font-mono text-[9px] text-zinc-500">KM/H</span>
              </div>
              <div class="nv-dial nv-dial-red p-2">
                <span class="font-mono text-[9px] text-red-100">${t("dash.aqi")}</span>
                <span class="font-dot text-xl text-white">${w.aqi}</span>
                <span class="font-mono text-[9px] text-red-100">${w.aqi > 100 ? "POOR" : "MOD"}</span>
              </div>

              <div class="nv-dial p-2">
                <span class="font-mono text-[9px] text-zinc-400">${t("dash.dew")}</span>
                <span class="font-dot text-xl text-white">${w.dewPoint}</span>
                <span class="font-mono text-[9px] text-zinc-500">°C</span>
              </div>
              <div class="nv-dial p-2">
                <span class="font-mono text-[9px] text-zinc-400">${t("dash.humid")}</span>
                <span class="font-dot text-xl text-white">${w.humidity}</span>
                <span class="font-mono text-[9px] text-zinc-500">%</span>
              </div>
              <div class="nv-dial p-2">
                <span class="font-mono text-[9px] text-zinc-400">${t("dash.pressure")}</span>
                <span class="font-dot text-lg text-white">${w.pressure}</span>
                <span class="font-mono text-[9px] text-zinc-500">HPA</span>
              </div>
              <div class="nv-dial p-2">
                <span class="font-mono text-[9px] text-zinc-400">${t("dash.uv")}</span>
                <span class="font-dot text-xl text-white">${w.uv}</span>
                <span class="font-mono text-[9px] text-zinc-500">${w.uv >= 8 ? "HIGH" : "NORM"}</span>
              </div>
            </div>

            <!-- Soil Moisture % + Crop Health Indicator Strip -->
            <div class="grid grid-cols-2 gap-3 mt-5 pt-4 border-t border-white/10 relative z-10">
              <div class="rounded-2xl bg-surface2/80 border border-white/10 p-3 flex items-center gap-3">
                <svg class="w-16 h-16 shrink-0" viewBox="0 0 88 88">
                  <circle cx="44" cy="44" r="36" fill="none" stroke="rgba(255,255,255,0.1)" stroke-width="6" />
                  <circle cx="44" cy="44" r="36" fill="none" stroke="${
                    soilGaugePct < st.thresholds.lowMoisture ? "#D71921" : "#38BDF8"
                  }" stroke-width="6" stroke-linecap="round"
                    stroke-dasharray="${ringCirc.toFixed(1)}" stroke-dashoffset="${soilDashOffset.toFixed(1)}" class="progress-ring-circle" />
                  <text x="44" y="48" text-anchor="middle" fill="#FFFFFF" font-family="DotGothic16, monospace" font-size="16">${soilGaugePct}%</text>
                </svg>
                <div class="min-w-0">
                  <div class="font-mono text-[10px] text-zinc-400 uppercase">${t("dash.soilMoisture")}</div>
                  <div class="text-xs font-medium text-white mt-0.5">${soilGaugePct < 34 ? t("dash.dryRootZone") : t("dash.balancedZone")}</div>
                </div>
              </div>

              <div class="rounded-2xl bg-surface2/80 border border-white/10 p-3 flex flex-col justify-between">
                <div class="font-mono text-[10px] text-zinc-400 uppercase">${t("dash.cropHealth")}</div>
                <div class="flex items-baseline justify-between mt-1">
                  <span class="font-dot text-2xl ${healthScore >= 80 ? "text-cropgreen" : healthScore >= 60 ? "text-amber-400" : "text-signal"}">${healthScore}%</span>
                  <span class="font-mono text-[10px] px-2 py-0.5 rounded-full border border-white/15 text-zinc-200">${healthLabel}</span>
                </div>
                <div class="h-1.5 rounded-full bg-white/10 mt-2 overflow-hidden">
                  <div class="nv-inview-bar h-full rounded-full ${healthScore >= 80 ? "bg-cropgreen" : healthScore >= 60 ? "bg-amber-400" : "bg-signal"}" data-width="${healthScore}%" style="width:${healthScore}%"></div>
                </div>
              </div>
            </div>
          </section>

          <!-- Interactive 3D India Cities & Multi-Hazard Map (7 cols) -->
          <section class="nv-animate-card nv-card xl:col-span-7 p-4 sm:p-5 flex flex-col">
            <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-3">
              <div>
                <h2 class="font-display font-bold text-base sm:text-lg text-white tracking-tight">${t("dash.mapTitle")}</h2>
                <p class="font-mono text-[11px] text-zinc-400">${t("dash.mapSub")}</p>
              </div>
              <!-- Layer Pills -->
              <div class="flex flex-wrap gap-1.5">
                ${[
                  ["el_nino", t("dash.layerElNino")],
                  ["heat", t("dash.layerHeat")],
                  ["drought", t("dash.layerDrought")],
                  ["flood", t("dash.layerFlood")],
                  ["moisture", t("dash.layerMoisture")],
                ]
                  .map(
                    ([id, lbl]) => `
                    <button data-map-layer="${id}" class="px-2.5 py-1 rounded-full text-[11px] font-mono border transition ${
                      st.mapLayer === id
                        ? "bg-gradient-to-r from-violetpulse to-cyan-500 text-white border-transparent font-semibold shadow-md shadow-violetpulse/30"
                        : "bg-surface text-zinc-300 border-white/15 hover:border-violetpulse/50"
                    }">${lbl}</button>`
                  )
                  .join("")}
              </div>
            </div>

            <!-- Specific Location Search Bar inside Map Card (Desktop & Mobile) -->
            <div class="relative mb-3">
              <div class="flex items-center gap-2">
                <div class="flex-1 flex items-center rounded-2xl bg-surface2 border border-white/15 px-3 py-2 focus-within:border-cyan-400 transition">
                  <svg class="w-4 h-4 text-cyan-400 mr-2 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/></svg>
                  <input id="map-location-search" type="text" placeholder="${t("dash.pickLocationPlaceholder")}" class="w-full bg-transparent text-xs text-white placeholder-zinc-400 focus:outline-none" autocomplete="off" />
                </div>
                <button id="map-gps-btn" class="px-3.5 py-2 rounded-2xl bg-violetpulse/20 border border-violetpulse/45 text-violet-200 font-mono text-xs hover:bg-violetpulse hover:text-white transition shrink-0">
                  ⌖ ${t("dash.useGps")}
                </button>
              </div>
              <div id="map-search-results" class="hidden absolute left-0 right-0 mt-1.5 rounded-2xl border border-violetpulse/40 bg-carbon shadow-2xl overflow-hidden z-30"></div>
            </div>

            <!-- 3D Map Viewport -->
            <div id="india-map-canvas-wrap">
              <div id="india-map-mount" class="w-full h-full"></div>

              <!-- Map Camera Controls -->
              <div class="absolute top-3 right-3 flex flex-col gap-1.5 z-10">
                <button id="map-zoom-in" class="w-8 h-8 rounded-xl bg-black/75 border border-white/20 text-white font-mono text-sm hover:bg-white hover:text-black transition">+</button>
                <button id="map-zoom-out" class="w-8 h-8 rounded-xl bg-black/75 border border-white/20 text-white font-mono text-sm hover:bg-white hover:text-black transition">−</button>
                <button id="map-reset" class="w-8 h-8 rounded-xl bg-black/75 border border-white/20 text-white font-mono text-[10px] hover:bg-white hover:text-black transition">3D</button>
              </div>

              <!-- Selected Region Telemetry HUD (bottom-left) -->
              <div class="absolute bottom-3 left-3 max-w-[235px] rounded-2xl bg-black/80 backdrop-blur-md border border-white/15 p-3 z-10">
                <div class="flex items-center justify-between gap-2">
                  <span class="font-dot text-sm text-white">${reg.short}</span>
                  <span class="font-mono text-[10px] px-1.5 py-0.5 rounded bg-signal/25 text-red-300">ONI ${enso.oni >= 0 ? "+" : ""}${enso.oni}°C</span>
                </div>
                <div class="text-[11px] text-zinc-400 mt-0.5">${reg.terrain}</div>
                <div class="grid grid-cols-3 gap-1.5 mt-2 text-center font-mono text-[10px]">
                  <div class="rounded-lg bg-white/5 p-1">
                    <div class="text-zinc-400">${t("dash.hudHeat")}</div>
                    <div class="text-red-400 font-semibold">${reg.heatRisk}%</div>
                  </div>
                  <div class="rounded-lg bg-white/5 p-1">
                    <div class="text-zinc-400">${t("dash.hudDrought")}</div>
                    <div class="text-amber-400 font-semibold">${reg.droughtScore}%</div>
                  </div>
                  <div class="rounded-lg bg-white/5 p-1">
                    <div class="text-zinc-400">${t("dash.hudFlood")}</div>
                    <div class="text-sky-400 font-semibold">${reg.floodScore}%</div>
                  </div>
                </div>
              </div>

              <!-- Multi-Hazard Risk Legend (bottom-right, inspired by Screenshot 3) -->
              <div class="hidden sm:block absolute bottom-3 right-3 rounded-2xl bg-black/80 backdrop-blur-md border border-white/15 px-3 py-2 z-10">
                <div class="font-mono text-[9px] text-zinc-400 uppercase mb-1">MULTI-HAZARD RISK</div>
                <div class="flex items-center gap-1">
                  <span class="w-4 h-2 rounded-sm bg-emerald-500"></span>
                  <span class="w-4 h-2 rounded-sm bg-amber-400"></span>
                  <span class="w-4 h-2 rounded-sm bg-orange-500"></span>
                  <span class="w-4 h-2 rounded-sm bg-signal"></span>
                  <span class="w-4 h-2 rounded-sm bg-purple-600"></span>
                </div>
                <div class="flex justify-between font-mono text-[8px] text-zinc-400 mt-1">
                  <span>LOW</span><span>HIGH / FLOOD</span>
                </div>
              </div>
            </div>

            <!-- Major Indian Cities Quick Chips -->
            <div class="mt-3 flex items-center gap-1.5 overflow-x-auto pb-1">
              ${Object.values(window.NV_REGIONS)
                .map(
                  (c) => `
                <button data-select-hub="${c.id}" class="px-2.5 py-1 rounded-full font-mono text-[10px] whitespace-nowrap border transition ${
                    st.region === c.id
                      ? "bg-white text-black border-white font-bold"
                      : "bg-surface2 text-zinc-300 border-white/10 hover:border-cyan-400/60"
                  }">${c.short.split(",")[0]}</button>`
                )
                .join("")}
            </div>
          </section>
        </div>

        <!-- Row 2: El Niño Telemetry + Alerts Strip (All 5 Alert Types) -->
        <div class="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-5">
          <!-- El Niño Impact Card -->
          <section class="nv-animate-card nv-card lg:col-span-5 p-5">
            <div class="flex items-center justify-between mb-3">
              <h3 class="font-dot text-base text-white">${t("enso.trackerTitle")}</h3>
              <span class="font-mono text-[10px] px-2.5 py-0.5 rounded-full border border-signal/40 bg-signal/15 text-red-300">${t(enso.labelKey)}</span>
            </div>
            <p class="text-xs text-zinc-400 leading-relaxed">${t(enso.descKey)}</p>

            <div class="grid grid-cols-2 sm:grid-cols-4 gap-2.5 mt-4 font-mono">
              <div class="rounded-2xl bg-surface2 border border-white/10 p-3">
                <div class="text-[9px] text-zinc-400">${t("enso.oniIndex")}</div>
                <div class="font-dot text-xl text-white mt-1">${enso.oni >= 0 ? "+" : ""}${enso.oni}°C</div>
              </div>
              <div class="rounded-2xl bg-surface2 border border-white/10 p-3">
                <div class="text-[9px] text-zinc-400">${t("enso.rainAnomaly")}</div>
                <div class="font-dot text-xl ${enso.monsoonAnomaly < 0 ? "text-amber-400" : "text-sky-400"} mt-1">${enso.monsoonAnomaly > 0 ? "+" : ""}${enso.monsoonAnomaly}%</div>
              </div>
              <div class="rounded-2xl bg-surface2 border border-white/10 p-3">
                <div class="text-[9px] text-zinc-400">${t("enso.droughtRisk")}</div>
                <div class="font-dot text-xl text-amber-400 mt-1">${reg.droughtScore}%</div>
              </div>
              <div class="rounded-2xl bg-surface2 border border-white/10 p-3">
                <div class="text-[9px] text-zinc-400">${t("enso.floodRisk")}</div>
                <div class="font-dot text-xl text-sky-400 mt-1">${reg.floodScore}%</div>
              </div>
            </div>
          </section>

          <!-- 5-Category Alerts & Upcoming Schedule Strip -->
          <section class="nv-animate-card nv-card lg:col-span-7 p-5">
            <div class="flex items-center justify-between mb-3">
              <h3 class="font-dot text-base text-white">${t("dash.alertsStripTitle")}</h3>
              <button data-nav-jump="irrigation" class="font-mono text-[11px] text-zinc-300 hover:text-white underline underline-offset-4">${t("dash.manageAll")}</button>
            </div>
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              ${
                alerts.length
                  ? alerts
                      .slice(0, 4)
                      .map((a) => {
                        const color =
                          a.severity === "critical"
                            ? "border-signal/40 bg-signal/10 text-red-300"
                            : a.severity === "warning"
                            ? "border-amber-500/35 bg-amber-500/10 text-amber-300"
                            : a.severity === "info"
                            ? "border-hydro/35 bg-hydro/10 text-sky-300"
                            : "border-emerald-500/35 bg-emerald-500/10 text-emerald-300";
                        return `
                        <button data-nav-jump="${a.actionPage}" class="text-left rounded-2xl border p-3 transition hover:brightness-110 ${color}">
                          <div class="font-mono text-[10px] uppercase tracking-wider font-semibold">${a.title}</div>
                          <div class="text-xs text-zinc-200 mt-1 truncate">${a.detail}</div>
                        </button>`;
                      })
                      .join("")
                  : `<div class="col-span-2 text-xs text-zinc-400 p-4 rounded-2xl bg-surface2">${t("alerts.none")}</div>`
              }
            </div>

            <!-- Major Indian Cities Quick Chips -->
            <div class="mt-3 flex items-center gap-1.5 overflow-x-auto pb-1">
              ${Object.values(window.NV_REGIONS)
                .map(
                  (c) => `
                <button data-select-hub="${c.id}" class="px-2.5 py-1 rounded-full font-mono text-[10px] whitespace-nowrap border transition ${
                    st.region === c.id
                      ? "bg-white text-black border-white font-bold"
                      : "bg-surface2 text-zinc-300 border-white/10 hover:border-cyan-400/60"
                  }">${c.short.split(",")[0]}</button>`
                )
                .join("")}
            </div>
          </section>
        </div>

        <!-- Row 3: 12-Hour Forecast (Rain + Temp + Humidity Curve) & 7-Day Outlook -->
        <div class="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-5">
          <!-- Hourly Curve Card -->
          <section class="nv-animate-card nv-card lg:col-span-7 p-5">
            <div class="flex items-center justify-between mb-3">
              <h3 class="font-dot text-base text-white">${t("dash.hourlyTitle")}</h3>
              <span class="font-mono text-[10px] text-zinc-400">TEMP °C • RAIN % • RH %</span>
            </div>
            <div class="overflow-x-auto pb-1">
              <div class="min-w-[540px]">
                <div class="grid grid-cols-12 gap-1 text-center mb-1">
                  ${w.hourly
                    .map(
                      (h) => `
                    <div class="flex flex-col items-center">
                      <span class="font-mono text-xs font-semibold text-white">${h.temp}°</span>
                      <span class="font-mono text-[9px] text-sky-400 mt-0.5">${h.rainProb}%</span>
                      <span class="font-mono text-[9px] text-zinc-500">${h.humidity}%</span>
                    </div>`
                    )
                    .join("")}
                </div>
                ${buildHourlyCurveSvg(w.hourly)}
                <div class="grid grid-cols-12 gap-1 text-center mt-1">
                  ${w.hourly
                    .map((h) => `<span class="font-mono text-[10px] text-zinc-400">${h.label}</span>`)
                    .join("")}
                </div>
              </div>
            </div>
          </section>

          <!-- 7-Day Outlook + Current Month Water Snapshot -->
          <section class="nv-animate-card nv-card lg:col-span-5 p-5 flex flex-col justify-between gap-4">
            <div>
              <h3 class="font-dot text-base text-white mb-2.5">${t("dash.dailyTitle")}</h3>
              <div class="space-y-1.5">
                ${w.daily
                  .slice(0, 7)
                  .map(
                    (d) => `
                  <div class="flex items-center justify-between text-xs font-mono py-1 border-b border-white/5 last:border-0">
                    <span class="w-12 text-zinc-300">${d.day}</span>
                    <span class="text-sky-400 w-12">💧 ${d.rainProb}%</span>
                    <span class="text-zinc-400 w-12">RH ${d.humidity}%</span>
                    <div class="flex items-center gap-2">
                      <span class="text-zinc-400">${d.min}°</span>
                      <div class="w-14 h-1.5 rounded-full bg-white/10 overflow-hidden">
                        <div class="h-full bg-gradient-to-r from-sky-400 to-signal rounded-full" style="width:${Math.min(100, Math.max(30, (d.max - 15) * 3))}%"></div>
                      </div>
                      <span class="text-white font-semibold">${d.max}°</span>
                    </div>
                  </div>`
                  )
                  .join("")}
              </div>
            </div>

            <!-- Current Month Water Consumption Mini Widget -->
            <div class="rounded-2xl bg-surface2 border border-white/10 p-3.5">
              <div class="flex items-center justify-between">
                <span class="font-mono text-[10px] text-zinc-400 uppercase">${t("dash.waterMonthTitle")}</span>
                <button data-nav-jump="water" class="font-mono text-[10px] text-sky-400 hover:underline">${t("nav.water")} →</button>
              </div>
              <div class="flex items-baseline justify-between mt-1.5">
                <div class="font-dot text-2xl text-white">${st.waterMonth.usedKl} <span class="text-xs font-mono text-zinc-400">/ ${st.waterMonth.budgetKl} kL</span></div>
                <span class="font-mono text-xs text-cropgreen">-${st.waterMonth.savedKl} kL ${t("dash.waterSaved")}</span>
              </div>
              <div class="h-2 rounded-full bg-white/10 mt-2 overflow-hidden">
                <div class="nv-inview-bar h-full rounded-full bg-hydro" data-width="${waterPct}%" style="width:${waterPct}%"></div>
              </div>
            </div>
          </section>
        </div>
      </div>
    `;
  }

  function renderCropsPage() {
    const st = window.NV_STATE;
    const w = liveWeather;
    const enso = w.enso;

    return `
      <div class="space-y-5">
        <div class="nv-animate-card flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h1 class="font-dot text-2xl text-white">${t("crops.title")}</h1>
            <p class="text-xs sm:text-sm text-zinc-400 mt-1">${t("crops.subtitle")}</p>
          </div>
          <button id="open-add-crop-btn" class="px-5 py-2.5 rounded-full bg-white text-black font-mono text-xs font-semibold hover:bg-zinc-200 transition shrink-0">
            ${t("crops.addCropBtn")}
          </button>
        </div>

        <div class="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-5">
          ${st.crops
            .map((crop) => {
              const rec = window.computeCropRecommendation(crop, w, enso.oni, st.lang);
              const badgeColor =
                rec.urgency === "critical"
                  ? "bg-signal/20 text-red-300 border-signal/50"
                  : rec.urgency === "stress"
                  ? "bg-amber-500/20 text-amber-300 border-amber-500/40"
                  : rec.urgency === "excess"
                  ? "bg-sky-500/20 text-sky-300 border-sky-500/40"
                  : "bg-emerald-500/20 text-emerald-300 border-emerald-500/40";
              return `
              <article class="nv-animate-card nv-card p-5 flex flex-col justify-between">
                <div>
                  <div class="flex items-start justify-between gap-3">
                    <div>
                      <div class="font-mono text-[10px] uppercase tracking-widest text-zinc-400">${crop.fieldName}</div>
                      <h2 class="font-dot text-xl text-white mt-0.5">${t(`cropNames.${crop.type}`)}</h2>
                    </div>
                    <span class="font-mono text-[10px] px-2.5 py-1 rounded-full border ${badgeColor} uppercase">${rec.urgency}</span>
                  </div>

                  <!-- Field Specs -->
                  <div class="grid grid-cols-3 gap-2 mt-4 font-mono text-xs">
                    <div class="rounded-xl bg-surface2 border border-white/10 p-2.5">
                      <div class="text-[9px] text-zinc-400 uppercase">${t("crops.fieldSize")}</div>
                      <div class="text-white font-semibold mt-0.5">${crop.size} ${t("common.acres")}</div>
                    </div>
                    <div class="rounded-xl bg-surface2 border border-white/10 p-2.5">
                      <div class="text-[9px] text-zinc-400 uppercase">${t("crops.soilType")}</div>
                      <div class="text-white font-semibold mt-0.5 leading-tight">${t(`soilNames.${crop.soil}`)}</div>
                    </div>
                    <div class="rounded-xl bg-surface2 border border-white/10 p-2.5">
                      <div class="text-[9px] text-zinc-400 uppercase">${t("crops.growthStage")}</div>
                      <div class="text-white font-semibold mt-0.5 leading-tight">${t(`stageNames.${crop.stage}`)}</div>
                    </div>
                  </div>

                  <!-- Soil Moisture Bar -->
                  <div class="mt-4">
                    <div class="flex justify-between font-mono text-[11px] mb-1">
                      <span class="text-zinc-400">${t("crops.currentMoisture")}</span>
                      <span class="text-white">${crop.moisture}% <span class="text-zinc-500">(Target ${rec.targetMin}–${rec.targetMax}%)</span></span>
                    </div>
                    <div class="h-2 rounded-full bg-white/10 overflow-hidden">
                      <div class="h-full rounded-full ${
                        crop.moisture < rec.targetMin ? "bg-signal" : crop.moisture > rec.targetMax + 8 ? "bg-hydro" : "bg-cropgreen"
                      }" style="width:${Math.min(100, crop.moisture)}%"></div>
                    </div>
                  </div>

                  <!-- Customized Irrigation Recommendation -->
                  <div class="mt-4 rounded-2xl border border-white/10 bg-black/50 p-3.5 space-y-2">
                    <div class="font-mono text-[10px] tracking-wider text-zinc-400 uppercase">${t("crops.recommendedPlan")}</div>
                    <div class="grid grid-cols-2 gap-2 font-mono text-xs">
                      <div>
                        <span class="text-zinc-500 block text-[10px]">${t("crops.dailyWater")}</span>
                        <span class="text-sky-300 font-semibold">${rec.litersPerDay.toLocaleString()} L (${rec.mmPerDay} mm)</span>
                      </div>
                      <div>
                        <span class="text-zinc-500 block text-[10px]">${t("crops.scheduleWindow")}</span>
                        <span class="text-white">${rec.timeWindow}</span>
                      </div>
                    </div>
                    <p class="text-xs text-zinc-300 leading-relaxed pt-1 border-t border-white/10">
                      <span class="font-mono text-[10px] text-cropgreen uppercase mr-1">[${t("crops.productivityTip")}]</span>
                      ${rec.tip}
                    </p>
                  </div>
                </div>

                <!-- Actions -->
                <div class="flex items-center justify-between gap-2 mt-4 pt-3 border-t border-white/10">
                  <div class="flex items-center gap-2">
                    <button data-edit-crop="${crop.id}" class="px-3 py-1.5 rounded-full border border-white/15 font-mono text-[11px] text-zinc-300 hover:bg-white/10">${t("crops.edit")}</button>
                    <button data-delete-crop="${crop.id}" class="px-3 py-1.5 rounded-full border border-signal/30 font-mono text-[11px] text-red-400 hover:bg-signal/15">${t("crops.delete")}</button>
                  </div>
                  <button data-trigger-drip="${crop.id}" class="px-3.5 py-1.5 rounded-full bg-signal text-white font-mono text-[11px] hover:bg-red-700 transition">${t("crops.irrigateNow")}</button>
                </div>
              </article>`;
            })
            .join("")}
        </div>
      </div>
    `;
  }

  function generateAdvisorReply(query) {
    const st = window.NV_STATE;
    const reg = getActiveRegionObj();
    const w = liveWeather;
    const q = query.toLowerCase();

    const orange = st.crops.find((c) => c.type === "nagpur_orange");
    const cotton = st.crops.find((c) => c.type === "cotton");
    const soy = st.crops.find((c) => c.type === "soybean");
    const wheat = st.crops.find((c) => c.type === "wheat");

    if (q.includes("orange") || q.includes("संत्रा") || q.includes("संतरे") || q.includes("santra")) {
      const m = orange ? orange.moisture : 36;
      const rec = orange ? window.computeCropRecommendation(orange, w, w.enso.oni, st.lang) : null;
      if (st.lang === "hi") {
        return `नागपुर संतरा सलाह (${reg.short}, तापमान ${w.temp}°C, ONI +${w.enso.oni}°C):\n• वर्तमान नमी: ${m}% (लक्ष्य 42–62%)।\n• अनुशंसित ड्रिप: ${rec ? rec.litersPerDay.toLocaleString() : "45,000"} लीटर/दिन, समय ${rec ? rec.timeWindow : "05:00–07:15 AM"}।\n• उत्पादकता उपाय: अल नीनो लू में फूल झड़ने से बचाने हेतु पेड़ के थालों में सूखी पत्तियों की मल्चिंग करें और दोपहर की सिंचाई टालें।`;
      }
      if (st.lang === "mr") {
        return `नागपूर संत्रा सल्ला (${reg.short}, तापमान ${w.temp}°C, ONI +${w.enso.oni}°C):\n• सध्याचा ओलावा: ${m}% (लक्ष्य ४२–६२%).\n• शिफारस केलेले ठिबक: ${rec ? rec.litersPerDay.toLocaleString() : "45,000"} लिटर/दिवस, वेळ ${rec ? rec.timeWindow : "०५:००–०७:१५ AM"}.\n• उत्पादन संरक्षण: अल निनो उष्णतेत फळगळ रोखण्यासाठी आळ्यात सेंद्रिय मल्चिंग करा आणि दुपारी पाणी देणे टाळा.`;
      }
      return `Nagpur Orange Advisory (${reg.short}, ${w.temp}°C, ONI ${w.enso.oni >= 0 ? "+" : ""}${w.enso.oni}°C):\n• Current Soil Moisture: ${m}% (Target: 42–62%).\n• Drip Prescription: ${rec ? rec.litersPerDay.toLocaleString() : "48,200"} L/day between ${rec ? rec.timeWindow : "05:00–07:15 AM"}.\n• Productivity Shield: Apply 8–10 cm organic mulch around basin rings to curb El Niño root-zone heat spike and prevent Ambia flower/fruit drop.`;
    }

    if (q.includes("cotton") || q.includes("कपास") || q.includes("कापूस")) {
      const m = cotton ? cotton.moisture : 29;
      if (st.lang === "hi") {
        return `कपास (Bt Cotton) सलाह:\n• प्लॉट नमी ${m}% है जो बॉल अवस्था के लिए कम है।\n• काली मिट्टी में दरारें पड़ने से पहले वैकल्पिक कुंड (alternate furrow) या सब-ड्रिप द्वारा 50–60 मिनट सिंचाई करें।`;
      }
      if (st.lang === "mr") {
        return `कापूस (Bt Cotton) सल्ला:\n• सध्याचा ओलावा ${m}% आहे जो बोंड भरण्यासाठी कमी आहे.\n• काळ्या जमिनीत भेगा पडण्यापूर्वी ठिबकद्वारे पहाटे सिंचन द्या जेणेकरून पातीगळ थांबेल.`;
      }
      return `Cotton Heat-Stress Plan:\n• Current Moisture: ${m}% (Below 35% boll-fill safety floor).\n• Action: Run Zone B sub-surface drip for 60 min at 06:00 AM. Maintain potassium foliar spray (13:00:45) if daytime temp stays above ${st.thresholds.heatwaveTemp}°C to stop square shedding.`;
    }

    if (q.includes("soy") || q.includes("सोयाबीन") || q.includes("rain") || q.includes("बारिश") || q.includes("पाऊस")) {
      const m = soy ? soy.moisture : 48;
      return `Soybean & Rainfall Check (${w.maxNextRain}% rain chance in next 8h):\n• Field Moisture: ${m}%.\n• ${
        w.maxNextRain >= 55
          ? "HOLD IRRIGATION — Rain-Skip is advised because expected rainfall will replenish top 15cm root zone and avoid Vertisol waterlogging."
          : "Proceed with light 30-min evening sprinkler cycle if pod-filling moisture drops below 38%."
      }`;
    }

    // General El Niño & Wheat / Multi-crop summary
    return `NinoVanguard Live Synthesis (${reg.short} | ${w.temp}°C | Soil Avg ${w.soilMoisturePct}% | ONI ${w.enso.oni >= 0 ? "+" : ""}${w.enso.oni}°C):\n• Active Crops Monitored: ${st.crops.map((c) => t(`cropNames.${c.type}`)).join(", ")}.\n• Priority Action: ${
      w.temp >= st.thresholds.heatwaveTemp
        ? "Heatwave threshold active — shift all drip schedules before 07:15 AM to save ~22% evaporation loss."
        : "Climate conditions moderate — follow stage-specific Kc drip targets on the Farm & Crop Management tab."
    }\n• Rain Outlook (7d peak): ${Math.max(...w.daily.map((d) => d.rainProb))}% probability.`;
  }

  function renderAdvisorPage() {
    const st = window.NV_STATE;
    if (!advisorHistory.length) {
      advisorHistory.push({
        role: "ai",
        text: generateAdvisorReply("overview"),
      });
    }

    const scan = leafScanResult;
    const sevBadge =
      scan && scan.severity === "critical"
        ? "bg-signal/20 text-red-300 border-signal/50"
        : scan && scan.severity === "moderate"
        ? "bg-amber-500/20 text-amber-300 border-amber-500/45"
        : "bg-emerald-500/20 text-emerald-300 border-emerald-500/45";

    return `
      <div class="space-y-5">
        <div class="nv-animate-card flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h1 class="font-display font-extrabold text-2xl text-white">${t("advisor.title")}</h1>
            <p class="text-xs sm:text-sm text-zinc-400 mt-1">${t("advisor.subtitle")}</p>
          </div>
          <!-- Voice Auto-Speak Control -->
          <div class="flex items-center gap-2.5 rounded-2xl border border-violetpulse/30 bg-surface px-3.5 py-2 shrink-0">
            <span class="font-mono text-[11px] text-cyan-300">${t("advisor.voiceAutoSpeak")}</span>
            <button id="toggle-auto-speak" class="nv-switch ${autoSpeakVoice ? "on-green" : ""}" aria-label="Toggle Auto Speak"></button>
          </div>
        </div>

        <div class="grid grid-cols-1 xl:grid-cols-12 gap-5">
          <!-- Left: Leaf Photo Disease Detector (5 cols) -->
          <section class="nv-animate-card nv-card xl:col-span-5 p-5 flex flex-col justify-between space-y-4">
            <div>
              <div class="flex items-center justify-between gap-2">
                <h2 class="font-display font-bold text-base text-white">${t("advisor.leafTitle")}</h2>
                <span class="font-mono text-[10px] px-2 py-0.5 rounded-full bg-violetpulse/20 border border-violetpulse/40 text-violet-200">VISION AI</span>
              </div>
              <p class="text-xs text-zinc-400 mt-1">${t("advisor.leafSub")}</p>

              <!-- Crop Selector for Leaf Scan -->
              <div class="mt-3.5">
                <label for="leaf-crop-select" class="block font-mono text-[10px] uppercase tracking-wider text-zinc-400 mb-1.5">${t("advisor.leafSelectCrop")}</label>
                <select id="leaf-crop-select" class="w-full rounded-xl bg-surface2 border border-white/15 px-3 py-2 text-xs text-white focus:outline-none focus:border-violetpulse">
                  ${["nagpur_orange", "cotton", "soybean", "wheat"]
                    .map((c) => `<option value="${c}" ${leafCropType === c ? "selected" : ""}>${t(`cropNames.${c}`)}</option>`)
                    .join("")}
                </select>
              </div>

              <!-- Upload / Camera Dropzone -->
              <label id="leaf-dropzone" for="leaf-file-input" class="mt-3.5 block rounded-2xl border border-dashed border-violetpulse/45 bg-surface2/55 hover:bg-surface2 hover:border-cyan-400 transition p-4 text-center cursor-pointer">
                <input id="leaf-file-input" type="file" accept="image/*" capture="environment" class="hidden" />
                <div class="w-10 h-10 mx-auto rounded-2xl bg-gradient-to-br from-violetpulse/30 to-cyan-500/20 border border-white/15 flex items-center justify-center text-cyan-300 mb-2">
                  <svg class="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9"><path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/><circle cx="12" cy="13" r="4"/></svg>
                </div>
                <div class="font-mono text-xs font-semibold text-white">${t("advisor.leafUploadBtn")}</div>
                <div class="text-[11px] text-zinc-400 mt-1">${t("advisor.leafDropHint")}</div>
              </label>

              ${
                leafScanning
                  ? `<div class="mt-4 p-4 rounded-2xl bg-surface2 border border-cyan-400/30 text-center font-mono text-xs text-cyan-300 animate-pulse">${t("advisor.leafAnalyzing")}</div>`
                  : ""
              }

              ${
                scan && !leafScanning
                  ? `
                <div class="mt-4 rounded-2xl border border-white/12 bg-black/40 p-3.5 space-y-3">
                  <div class="flex items-start gap-3">
                    <img src="${scan.imageUrl}" alt="Uploaded leaf preview" class="w-20 h-20 rounded-xl object-cover border border-white/15 shrink-0" />
                    <div class="min-w-0 flex-1">
                      <div class="flex items-center justify-between gap-2">
                        <span class="font-mono text-[10px] px-2 py-0.5 rounded-full border ${sevBadge} uppercase">${scan.severity}</span>
                        <span class="font-mono text-[10px] text-cyan-300">${t("advisor.leafConfidence")}: ${scan.confidence}%</span>
                      </div>
                      <h3 class="font-display font-bold text-sm text-white mt-1.5 leading-snug">${scan.entry.name[st.lang] || scan.entry.name.en}</h3>
                    </div>
                  </div>

                  <!-- Pixel Telemetry Bars -->
                  <div class="space-y-1.5 font-mono text-[10px]">
                    <div>
                      <div class="flex justify-between text-zinc-400 mb-0.5"><span>${t("advisor.leafHealthy")}</span><span class="text-cropgreen">${scan.healthyPct}%</span></div>
                      <div class="h-1.5 rounded-full bg-white/10 overflow-hidden"><div class="h-full bg-cropgreen rounded-full" style="width:${scan.healthyPct}%"></div></div>
                    </div>
                    <div>
                      <div class="flex justify-between text-zinc-400 mb-0.5"><span>${t("advisor.leafYellow")}</span><span class="text-amber-400">${scan.yellowPct}%</span></div>
                      <div class="h-1.5 rounded-full bg-white/10 overflow-hidden"><div class="h-full bg-amber-400 rounded-full" style="width:${scan.yellowPct}%"></div></div>
                    </div>
                    <div>
                      <div class="flex justify-between text-zinc-400 mb-0.5"><span>${t("advisor.leafLesion")}</span><span class="text-signal">${scan.lesionPct}%</span></div>
                      <div class="h-1.5 rounded-full bg-white/10 overflow-hidden"><div class="h-full bg-signal rounded-full" style="width:${scan.lesionPct}%"></div></div>
                    </div>
                  </div>

                  <p class="text-xs text-zinc-200 leading-relaxed pt-2 border-t border-white/10">${scan.entry.advice[st.lang] || scan.entry.advice.en}</p>

                  <div class="flex items-center gap-2 pt-1">
                    <button id="speak-leaf-btn" type="button" class="px-3 py-1.5 rounded-full border border-cyan-400/40 bg-cyan-500/10 text-cyan-300 font-mono text-[10px] hover:bg-cyan-500/20 transition">
                      🔊 ${t("advisor.voiceSpeakBtn")}
                    </button>
                    <button id="send-leaf-chat-btn" type="button" class="px-3 py-1.5 rounded-full bg-gradient-to-r from-violetpulse to-cyan-500 text-white font-mono text-[10px] font-semibold hover:brightness-110 transition">
                      ${t("advisor.leafSendToChat")} →
                    </button>
                  </div>
                </div>`
                  : ""
              }
            </div>
          </section>

          <!-- Right: Chat & Voice Assistant Terminal (7 cols) -->
          <section class="nv-animate-card nv-card xl:col-span-7 p-4 sm:p-5 flex flex-col space-y-3">
            <!-- Quick Prompts -->
            <div class="flex flex-wrap gap-2">
              ${[t("advisor.quick1"), t("advisor.quick2"), t("advisor.quick3"), t("advisor.quick4")]
                .map(
                  (q) =>
                    `<button data-quick-prompt="${q.replace(/"/g, "&quot;")}" class="px-3 py-1.5 rounded-2xl border border-white/15 bg-surface2 text-xs text-zinc-200 hover:border-violetpulse hover:bg-violetpulse/15 transition text-left">${q}</button>`
                )
                .join("")}
            </div>

            ${
              voiceStatusMsg
                ? `<div class="rounded-xl border border-amber-400/40 bg-amber-500/10 px-3 py-2 text-xs text-amber-200 font-mono">${voiceStatusMsg}</div>`
                : ""
            }

            <!-- Chat Messages -->
            <div id="advisor-messages" class="flex-1 min-h-[340px] max-h-[440px] overflow-y-auto space-y-3 pr-1">
              ${advisorHistory
                .map(
                  (msg, idx) => `
                <div class="flex ${msg.role === "user" ? "justify-end" : "justify-start"}">
                  <div class="max-w-[90%] sm:max-w-[82%] rounded-2xl px-4 py-3 text-xs sm:text-sm whitespace-pre-line leading-relaxed ${
                    msg.role === "user"
                      ? "bg-gradient-to-r from-violetpulse to-indigo-600 text-white font-medium"
                      : "bg-surface2 border border-white/10 text-zinc-100"
                  }">${
                    msg.role === "ai"
                      ? `<div class="flex items-center justify-between gap-3 mb-1.5">
                          <span class="font-mono text-[10px] text-cyan-400 font-semibold tracking-wider">NINOVANGUARD AI // AGRONOMY ENGINE</span>
                          <button type="button" data-speak-msg="${idx}" class="font-mono text-[10px] px-2 py-0.5 rounded-full border border-white/15 text-zinc-300 hover:text-white hover:border-cyan-400 transition">🔊 ${t("advisor.voiceSpeakBtn")}</button>
                        </div>`
                      : ""
                  }${msg.text.trim()}</div>
                </div>`
                )
                .join("")}
            </div>

            <!-- Input + Voice Mic Button -->
            <form id="advisor-form" class="pt-3 border-t border-white/10 flex flex-wrap sm:flex-nowrap items-center gap-2">
              <button id="voice-mic-btn" type="button" class="px-3.5 py-2.5 rounded-full border font-mono text-xs flex items-center gap-1.5 transition shrink-0 ${
                isListening
                  ? "bg-signal border-red-400 text-white animate-pulse"
                  : "bg-surface2 border-violetpulse/45 text-violet-200 hover:bg-violetpulse/25"
              }">
                <svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z"/><path d="M19 10v2a7 7 0 0 1-14 0v-2"/><line x1="12" y1="19" x2="12" y2="23"/><line x1="8" y1="23" x2="16" y2="23"/></svg>
                <span>${isListening ? t("advisor.voiceListening") : t("advisor.voiceStart")}</span>
              </button>
              <input id="advisor-input" type="text" required placeholder="${t("advisor.placeholder")}" class="flex-1 min-w-[160px] rounded-full bg-surface2 border border-white/15 px-4 py-2.5 text-xs sm:text-sm text-white focus:outline-none focus:border-cyan-400" />
              <button type="submit" class="px-5 py-2.5 rounded-full bg-gradient-to-r from-violetpulse to-cyan-500 text-white font-mono text-xs font-semibold hover:brightness-110 transition shrink-0">${t("advisor.send")}</button>
            </form>
          </section>
        </div>
      </div>
    `;
  }

  function renderSensorsPage() {
    const st = window.NV_STATE;
    const onlineCount = st.sensors.filter((s) => s.status === "online").length;

    return `
      <div class="space-y-5">
        <div class="nv-animate-card flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h1 class="font-dot text-2xl text-white">${t("sensors.title")}</h1>
            <p class="text-xs sm:text-sm text-zinc-400 mt-1">${t("sensors.subtitle")}</p>
          </div>
          <div class="font-mono text-xs px-3.5 py-1.5 rounded-full border border-white/15 bg-surface">
            NODES ACTIVE: <span class="text-cropgreen font-semibold">${onlineCount}</span> / ${st.sensors.length}
          </div>
        </div>

        <div class="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          ${st.sensors
            .map((s) => {
              const isOn = s.status === "online";
              return `
              <div class="nv-animate-card nv-card p-5 flex flex-col justify-between">
                <div>
                  <div class="flex items-center justify-between">
                    <span class="font-mono text-[11px] text-zinc-400">${s.id}</span>
                    <span class="font-mono text-[10px] px-2.5 py-0.5 rounded-full border ${
                      isOn
                        ? "border-emerald-500/40 bg-emerald-500/15 text-emerald-300"
                        : "border-signal/50 bg-signal/20 text-red-300 animate-pulse"
                    }">${isOn ? t("sensors.online") : t("sensors.offline")}</span>
                  </div>
                  <h3 class="font-dot text-lg text-white mt-2">${s.name}</h3>
                  <div class="text-xs text-zinc-400">${s.type} • ${s.field}</div>

                  <div class="mt-4 rounded-2xl bg-surface2 border border-white/10 p-3 font-mono">
                    <div class="text-[10px] text-zinc-500 uppercase">TELEMETRY</div>
                    <div class="text-sm font-semibold ${isOn ? "text-white" : "text-red-400"} mt-0.5">${
                isOn ? s.reading : "LINK LOST // ALERT SENT"
              }</div>
                  </div>

                  <div class="grid grid-cols-3 gap-2 mt-3 font-mono text-[11px]">
                    <div class="rounded-xl bg-black/40 p-2">
                      <span class="text-zinc-500 block text-[9px]">${t("sensors.battery")}</span>
                      <span class="${s.battery < 25 ? "text-red-400" : "text-zinc-200"}">${s.battery}%</span>
                    </div>
                    <div class="rounded-xl bg-black/40 p-2">
                      <span class="text-zinc-500 block text-[9px]">${t("sensors.signal")}</span>
                      <span class="text-zinc-200">${isOn ? `${s.rssi} dBm` : "—"}</span>
                    </div>
                    <div class="rounded-xl bg-black/40 p-2">
                      <span class="text-zinc-500 block text-[9px]">${t("sensors.lastPing")}</span>
                      <span class="text-zinc-200">${s.lastPing}</span>
                    </div>
                  </div>
                </div>

                <button data-toggle-sensor="${s.id}" class="mt-4 w-full py-2 rounded-full border border-white/15 font-mono text-xs text-zinc-200 hover:bg-white/10 transition">
                  ${isOn ? t("sensors.toggleOffline") : t("sensors.toggleOnline")}
                </button>
              </div>`;
            })
            .join("")}
        </div>
      </div>
    `;
  }

  function renderWaterPage() {
    const st = window.NV_STATE;
    const wm = st.waterMonth;
    const maxVal = Math.max(...wm.dailySeriesKl, 140);

    const rawShares = st.crops.map((c) => {
      const rec = window.computeCropRecommendation(c, liveWeather, liveWeather.enso.oni, st.lang);
      return { name: t(`cropNames.${c.type}`), field: c.fieldName, weight: rec.litersPerDay, size: c.size };
    });
    const totalWeight = Math.max(1, rawShares.reduce((a, b) => a + b.weight, 0));
    const cropShares = rawShares.map((cs) => ({
      ...cs,
      monthKl: Math.round((cs.weight / totalWeight) * wm.usedKl),
    }));
    const maxCropKl = Math.max(...cropShares.map((c) => c.monthKl), 1);

    return `
      <div class="space-y-5">
        <div class="nv-animate-card">
          <h1 class="font-dot text-2xl text-white">${t("water.title")}</h1>
          <p class="text-xs sm:text-sm text-zinc-400 mt-1">${t("water.subtitle")}</p>
        </div>

        <!-- KPI Row -->
        <div class="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
          <div class="nv-animate-card nv-card p-4">
            <div class="font-mono text-[10px] text-zinc-400 uppercase">${t("dash.waterUsed")}</div>
            <div class="font-dot text-3xl text-white mt-1">${wm.usedKl} <span class="text-xs font-mono text-zinc-400">kL</span></div>
          </div>
          <div class="nv-animate-card nv-card p-4">
            <div class="font-mono text-[10px] text-zinc-400 uppercase">${t("dash.waterBudget")}</div>
            <div class="font-dot text-3xl text-sky-400 mt-1">${wm.budgetKl} <span class="text-xs font-mono text-zinc-400">kL</span></div>
          </div>
          <div class="nv-animate-card nv-card p-4">
            <div class="font-mono text-[10px] text-zinc-400 uppercase">${t("water.efficiency")}</div>
            <div class="font-dot text-3xl text-cropgreen mt-1">${wm.dripEfficiencyPct}%</div>
          </div>
          <div class="nv-animate-card nv-card p-4">
            <div class="font-mono text-[10px] text-zinc-400 uppercase">${t("water.evapLoss")}</div>
            <div class="font-dot text-3xl text-amber-400 mt-1">${wm.evapLossPct}%</div>
          </div>
        </div>

        <div class="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-5">
          <!-- 30-Day Bar Chart -->
          <section class="nv-animate-card nv-card lg:col-span-7 p-5">
            <h3 class="font-dot text-base text-white mb-4">${t("water.monthlyTrend")}</h3>
            <div class="h-52 flex items-end gap-1 sm:gap-1.5 pt-4 border-b border-white/10">
              ${wm.dailySeriesKl
                .map((v, i) => {
                  const pct = Math.max(8, Math.round((v / maxVal) * 100));
                  return `
                  <div class="flex-1 h-full flex flex-col justify-end items-center gap-1 group">
                    <span class="font-mono text-[8px] text-zinc-300 opacity-0 group-hover:opacity-100 transition">${v}</span>
                    <div class="w-full rounded-t-sm ${
                      v >= 120 ? "bg-signal" : "bg-hydro/85"
                    } transition-all hover:brightness-125" style="height:${pct}%"></div>
                    <span class="font-mono text-[8px] text-zinc-500">${i + 1}</span>
                  </div>`;
                })
                .join("")}
            </div>
          </section>

          <!-- Crop-wise Footprint -->
          <section class="nv-animate-card nv-card lg:col-span-5 p-5">
            <h3 class="font-dot text-base text-white mb-4">${t("water.byCrop")}</h3>
            <div class="space-y-3.5">
              ${cropShares
                .map((cs) => {
                  const wPct = Math.round((cs.monthKl / maxCropKl) * 100);
                  return `
                  <div>
                    <div class="flex justify-between text-xs mb-1">
                      <span class="text-white font-medium">${cs.name} <span class="text-zinc-500 font-mono text-[10px]">(${cs.size} ac)</span></span>
                      <span class="font-mono text-sky-300">${cs.monthKl} kL/mo</span>
                    </div>
                    <div class="h-2 rounded-full bg-white/10 overflow-hidden">
                      <div class="nv-inview-bar h-full rounded-full bg-gradient-to-r from-sky-400 to-emerald-400" data-width="${wPct}%" style="width:${wPct}%"></div>
                    </div>
                  </div>`;
                })
                .join("")}
            </div>

            <!-- Major Indian Cities Quick Chips -->
            <div class="mt-3 flex items-center gap-1.5 overflow-x-auto pb-1">
              ${Object.values(window.NV_REGIONS)
                .map(
                  (c) => `
                <button data-select-hub="${c.id}" class="px-2.5 py-1 rounded-full font-mono text-[10px] whitespace-nowrap border transition ${
                    st.region === c.id
                      ? "bg-white text-black border-white font-bold"
                      : "bg-surface2 text-zinc-300 border-white/10 hover:border-cyan-400/60"
                  }">${c.short.split(",")[0]}</button>`
                )
                .join("")}
            </div>
          </section>
        </div>
      </div>
    `;
  }

  function renderIrrigationPage() {
    const st = window.NV_STATE;
    return `
      <div class="space-y-5">
        <div class="nv-animate-card flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h1 class="font-dot text-2xl text-white">${t("irrigation.title")}</h1>
            <p class="text-xs sm:text-sm text-zinc-400 mt-1">${t("irrigation.subtitle")}</p>
          </div>

          <!-- Auto Rain-Skip Switch -->
          <div class="rounded-2xl border border-white/15 bg-surface px-4 py-2.5 flex items-center gap-3">
            <div>
              <div class="font-mono text-[11px] text-white">${t("irrigation.rainSkipLabel")}</div>
              <div class="text-[10px] text-zinc-400">${t("irrigation.rainSkipDesc")}</div>
            </div>
            <button id="toggle-rain-skip" class="nv-switch ${st.rainSkipEnabled ? "on-green" : ""} shrink-0" aria-label="Toggle Rain Skip"></button>
          </div>
        </div>

        <!-- Zone Valves -->
        <div>
          <h2 class="font-mono text-xs tracking-widest text-zinc-400 uppercase mb-3">${t("irrigation.activeValves")}</h2>
          <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
            ${st.zones
              .map(
                (z) => `
              <div class="nv-animate-card nv-card p-5">
                <div class="flex items-center justify-between gap-3">
                  <div>
                    <div class="font-dot text-lg text-white">${z.name}</div>
                    <div class="font-mono text-xs text-zinc-400 mt-0.5">${t("irrigation.flowRate")}: ${z.active ? z.flowLpm : 0} L/min • Soil: ${z.moisture}%</div>
                  </div>
                  <button data-toggle-zone="${z.id}" class="nv-switch ${z.active ? "on" : ""}" aria-label="Toggle ${z.name}"></button>
                </div>
                <div class="mt-4 flex items-center justify-between text-xs font-mono">
                  <span class="px-2.5 py-0.5 rounded-full ${
                    z.active ? "bg-signal/20 text-red-300 border border-signal/40" : "bg-white/5 text-zinc-400 border border-white/10"
                  }">${z.active ? t("irrigation.zoneOn") : t("irrigation.zoneOff")}</span>
                  <span class="text-zinc-300">${t("irrigation.duration")}: <strong class="text-white">${z.durationMin}m</strong></span>
                </div>
                <input data-zone-duration="${z.id}" type="range" min="10" max="120" step="5" value="${z.durationMin}" class="w-full mt-3 accent-signal" />
              </div>`
              )
              .join("")}
          </div>
        </div>

        <!-- Upcoming Irrigation Schedule -->
        <section class="nv-animate-card nv-card p-5">
          <div class="flex items-center justify-between mb-3">
            <h2 class="font-dot text-lg text-white">${t("irrigation.scheduleTitle")}</h2>
            <button id="add-schedule-btn" class="px-3.5 py-1.5 rounded-full border border-white/20 font-mono text-xs text-white hover:bg-white/10">${t("irrigation.addSchedule")}</button>
          </div>
          <div class="space-y-2.5">
            ${st.schedules
              .map(
                (sch) => `
              <div class="rounded-2xl bg-surface2 border border-white/10 px-4 py-3 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div class="text-sm font-medium text-white">${sch.cropLabel}</div>
                  <div class="font-mono text-xs text-zinc-400">${sch.time} • ${sch.duration} min • ${sch.days}</div>
                </div>
                <button data-toggle-schedule="${sch.id}" class="nv-switch ${sch.enabled ? "on-green" : ""}" aria-label="Toggle schedule"></button>
              </div>`
              )
              .join("")}
          </div>
        </section>
      </div>
    `;
  }

  function renderSettingsPage() {
    const st = window.NV_STATE;
    return `
      <div class="space-y-5 max-w-3xl">
        <div class="nv-animate-card">
          <h1 class="font-dot text-2xl text-white">${t("settings.title")}</h1>
          <p class="text-xs sm:text-sm text-zinc-400 mt-1">${t("settings.subtitle")}</p>
        </div>

        <div class="nv-animate-card nv-card p-5 space-y-5">
          <!-- Language -->
          <div>
            <label class="block font-mono text-xs uppercase text-zinc-400 mb-2">${t("settings.language")}</label>
            <div class="grid grid-cols-3 gap-2.5">
              ${[
                ["en", "English"],
                ["hi", "हिन्दी (Hindi)"],
                ["mr", "मराठी (Marathi)"],
              ]
                .map(
                  ([code, label]) => `
                <button data-set-lang="${code}" class="py-2.5 px-3 rounded-xl border font-sans text-xs sm:text-sm transition ${
                    st.lang === code ? "bg-white text-black border-white font-semibold" : "bg-surface2 text-zinc-300 border-white/15"
                  }">${label}</button>`
                )
                .join("")}
            </div>
          </div>

          <!-- El Niño Scenario -->
          <div>
            <label class="block font-mono text-xs uppercase text-zinc-400 mb-2">${t("settings.ensoSim")}</label>
            <select id="setting-enso" class="w-full rounded-xl bg-surface2 border border-white/15 px-3.5 py-2.5 text-sm text-white">
              <option value="strong_el_nino" ${st.ensoScenario === "strong_el_nino" ? "selected" : ""}>Strong El Niño (ONI +1.8°C)</option>
              <option value="mod_el_nino" ${st.ensoScenario === "mod_el_nino" ? "selected" : ""}>Moderate El Niño (ONI +1.2°C)</option>
              <option value="neutral" ${st.ensoScenario === "neutral" ? "selected" : ""}>ENSO Neutral (ONI +0.1°C)</option>
              <option value="la_nina" ${st.ensoScenario === "la_nina" ? "selected" : ""}>La Niña Active (ONI -1.3°C)</option>
            </select>
          </div>

          <!-- Thresholds -->
          <div class="pt-3 border-t border-white/10">
            <h3 class="font-mono text-xs uppercase text-zinc-400 mb-3">${t("settings.thresholds")}</h3>
            <div class="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label class="block text-xs text-zinc-300 mb-1">${t("settings.lowMoistThresh")}</label>
                <input id="thresh-low" type="number" min="10" max="55" value="${st.thresholds.lowMoisture}" class="w-full rounded-xl bg-surface2 border border-white/15 px-3 py-2 font-mono text-sm text-white" />
              </div>
              <div>
                <label class="block text-xs text-zinc-300 mb-1">${t("settings.excessThresh")}</label>
                <input id="thresh-excess" type="number" min="60" max="95" value="${st.thresholds.excessMoisture}" class="w-full rounded-xl bg-surface2 border border-white/15 px-3 py-2 font-mono text-sm text-white" />
              </div>
              <div>
                <label class="block text-xs text-zinc-300 mb-1">${t("settings.heatThresh")}</label>
                <input id="thresh-heat" type="number" min="32" max="48" value="${st.thresholds.heatwaveTemp}" class="w-full rounded-xl bg-surface2 border border-white/15 px-3 py-2 font-mono text-sm text-white" />
              </div>
            </div>
          </div>

          <!-- Weather API Provider & Key Configuration -->
          <div class="pt-3 border-t border-white/10 space-y-3">
            <div>
              <h3 class="font-mono text-xs uppercase text-cyan-400">${t("settings.weatherApiTitle")}</h3>
              <p class="text-[11px] text-zinc-400 mt-1">${t("settings.weatherApiKeyNote")}</p>
            </div>
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label class="block text-xs text-zinc-300 mb-1">${t("settings.weatherApiProvider")}</label>
                <select id="setting-weather-provider" class="w-full rounded-xl bg-surface2 border border-white/15 px-3 py-2 text-sm text-white">
                  <option value="open_meteo" ${(st.weatherApi?.provider || "open_meteo") === "open_meteo" ? "selected" : ""}>Open-Meteo (Keyless Live)</option>
                  <option value="openweathermap" ${st.weatherApi?.provider === "openweathermap" ? "selected" : ""}>OpenWeatherMap (API Key)</option>
                  <option value="weatherapi" ${st.weatherApi?.provider === "weatherapi" ? "selected" : ""}>WeatherAPI.com (API Key)</option>
                </select>
              </div>
              <div>
                <label class="block text-xs text-zinc-300 mb-1">${t("settings.weatherApiKeyLabel")}</label>
                <input id="setting-weather-apikey" type="password" value="${st.weatherApi?.apiKey || ""}" placeholder="Optional API key..." class="w-full rounded-xl bg-surface2 border border-white/15 px-3 py-2 font-mono text-sm text-white" />
              </div>
            </div>
          </div>

          <div class="pt-3 border-t border-white/10 flex justify-end">
            <button id="reset-demo-btn" class="px-4 py-2 rounded-full border border-signal/50 text-red-400 font-mono text-xs hover:bg-signal/15 transition">
              ${t("settings.resetDemo")}
            </button>
          </div>
        </div>
      </div>
    `;
  }

  // ==================== PAGE LIFECYCLE & EVENTS ====================

  function renderCurrentPage() {
    const main = document.getElementById("app-main");
    if (!main || !liveWeather) return;

    if (currentPage !== "dashboard") {
      window.NV_MAP3D.destroy();
    }

    let html = "";
    if (currentPage === "dashboard") html = renderDashboard();
    else if (currentPage === "crops") html = renderCropsPage();
    else if (currentPage === "advisor") html = renderAdvisorPage();
    else if (currentPage === "sensors") html = renderSensorsPage();
    else if (currentPage === "water") html = renderWaterPage();
    else if (currentPage === "irrigation") html = renderIrrigationPage();
    else if (currentPage === "settings") html = renderSettingsPage();

    main.innerHTML = html;
    updateGlobalChrome();
    bindPageEvents();

    if (currentPage === "dashboard") {
      const mountEl = document.getElementById("india-map-mount");
      window.NV_MAP3D.mount(mountEl, {
        layer: window.NV_STATE.mapLayer,
        region: window.NV_STATE.region,
        customLocation: window.NV_STATE.customLocation,
        ensoOni: liveWeather.enso.oni,
        onSelectRegion: (regId) => changeRegion(regId),
        onPickCustomCoords: (lat, lon) => selectCustomLocation("Map Pin", "India", lat, lon),
      });
    }

    if (window.NV_MOTION) {
      window.NV_MOTION.animatePageEnter(main);
    }
  }

  function bindPageEvents() {
    // Jump buttons
    document.querySelectorAll("[data-nav-jump]").forEach((el) => {
      el.addEventListener("click", () => navigateTo(el.getAttribute("data-nav-jump")));
    });

    // 5-Hub & Major City quick buttons
    document.querySelectorAll("[data-select-hub]").forEach((btn) => {
      btn.addEventListener("click", () => changeRegion(btn.getAttribute("data-select-hub")));
    });

    // Map Specific Location Search + GPS
    bindLocationSearch("map-location-search", "map-search-results");
    const mapGps = document.getElementById("map-gps-btn");
    if (mapGps) mapGps.addEventListener("click", triggerGpsLocation);

    // Dashboard controls
    document.querySelectorAll("[data-map-layer]").forEach((btn) => {
      btn.addEventListener("click", () => {
        window.NV_STATE.mapLayer = btn.getAttribute("data-map-layer");
        saveState();
        window.NV_MAP3D.setState({ layer: window.NV_STATE.mapLayer });
        renderCurrentPage();
      });
    });

    const zoomIn = document.getElementById("map-zoom-in");
    const zoomOut = document.getElementById("map-zoom-out");
    const resetBtn = document.getElementById("map-reset");
    if (zoomIn) zoomIn.addEventListener("click", () => window.NV_MAP3D.zoomBy(0.15));
    if (zoomOut) zoomOut.addEventListener("click", () => window.NV_MAP3D.zoomBy(-0.15));
    if (resetBtn) resetBtn.addEventListener("click", () => window.NV_MAP3D.resetCamera());

    const hwBtn = document.getElementById("toggle-heatwave-preview");
    if (hwBtn) {
      hwBtn.addEventListener("click", () => {
        forceHeatwavePreview = !forceHeatwavePreview;
        renderCurrentPage();
      });
    }

    // Crops page events
    const addCropBtn = document.getElementById("open-add-crop-btn");
    if (addCropBtn) addCropBtn.addEventListener("click", () => openCropModal(null));

    document.querySelectorAll("[data-edit-crop]").forEach((btn) => {
      btn.addEventListener("click", () => openCropModal(btn.getAttribute("data-edit-crop")));
    });
    document.querySelectorAll("[data-delete-crop]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const id = btn.getAttribute("data-delete-crop");
        window.NV_STATE.crops = window.NV_STATE.crops.filter((c) => c.id !== id);
        saveState();
        renderCurrentPage();
      });
    });
    document.querySelectorAll("[data-trigger-drip]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const cid = btn.getAttribute("data-trigger-drip");
        const crop = window.NV_STATE.crops.find((c) => c.id === cid);
        if (crop) {
          crop.moisture = Math.min(82, crop.moisture + 8);
          const z = window.NV_STATE.zones.find((zn) => zn.id === crop.zoneId) || window.NV_STATE.zones[0];
          if (z) z.active = true;
          saveState();
          renderCurrentPage();
        }
      });
    });

    // AI Advisor events
    document.querySelectorAll("[data-quick-prompt]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const q = btn.getAttribute("data-quick-prompt");
        const reply = generateAdvisorReply(q);
        advisorHistory.push({ role: "user", text: q });
        advisorHistory.push({ role: "ai", text: reply });
        renderCurrentPage();
        const box = document.getElementById("advisor-messages");
        if (box) box.scrollTop = box.scrollHeight;
        if (autoSpeakVoice) speakText(reply);
      });
    });
    const advForm = document.getElementById("advisor-form");
    if (advForm) {
      advForm.addEventListener("submit", (e) => {
        e.preventDefault();
        const inp = document.getElementById("advisor-input");
        const q = inp.value.trim();
        if (!q) return;
        const reply = generateAdvisorReply(q);
        advisorHistory.push({ role: "user", text: q });
        advisorHistory.push({ role: "ai", text: reply });
        renderCurrentPage();
        const box = document.getElementById("advisor-messages");
        if (box) box.scrollTop = box.scrollHeight;
        if (autoSpeakVoice) speakText(reply);
      });
    }

    // Voice Assistant events
    const autoSpeakBtn = document.getElementById("toggle-auto-speak");
    if (autoSpeakBtn) {
      autoSpeakBtn.addEventListener("click", () => {
        autoSpeakVoice = !autoSpeakVoice;
        if (!autoSpeakVoice) stopSpeaking();
        renderCurrentPage();
      });
    }
    const voiceMicBtn = document.getElementById("voice-mic-btn");
    if (voiceMicBtn) {
      voiceMicBtn.addEventListener("click", toggleVoiceRecognition);
    }
    document.querySelectorAll("[data-speak-msg]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const idx = parseInt(btn.getAttribute("data-speak-msg"), 10);
        const msg = advisorHistory[idx];
        if (msg) speakText(msg.text);
      });
    });

    // Leaf Disease Scanner events
    const leafCropSel = document.getElementById("leaf-crop-select");
    if (leafCropSel) {
      leafCropSel.addEventListener("change", () => {
        leafCropType = leafCropSel.value;
      });
    }
    const leafFileInp = document.getElementById("leaf-file-input");
    if (leafFileInp) {
      leafFileInp.addEventListener("change", (e) => {
        const file = e.target.files?.[0];
        if (file) analyzeLeafFile(file, leafCropType);
      });
    }
    const leafDrop = document.getElementById("leaf-dropzone");
    if (leafDrop) {
      leafDrop.addEventListener("dragover", (e) => {
        e.preventDefault();
        leafDrop.classList.add("border-cyan-400");
      });
      leafDrop.addEventListener("dragleave", () => {
        leafDrop.classList.remove("border-cyan-400");
      });
      leafDrop.addEventListener("drop", (e) => {
        e.preventDefault();
        leafDrop.classList.remove("border-cyan-400");
        const file = e.dataTransfer?.files?.[0];
        if (file) analyzeLeafFile(file, leafCropType);
      });
    }
    const speakLeafBtn = document.getElementById("speak-leaf-btn");
    if (speakLeafBtn && leafScanResult) {
      speakLeafBtn.addEventListener("click", () => {
        const l = window.NV_STATE.lang;
        const txt = `${leafScanResult.entry.name[l] || leafScanResult.entry.name.en}. ${leafScanResult.entry.advice[l] || leafScanResult.entry.advice.en}`;
        speakText(txt);
      });
    }
    const sendLeafChatBtn = document.getElementById("send-leaf-chat-btn");
    if (sendLeafChatBtn && leafScanResult) {
      sendLeafChatBtn.addEventListener("click", () => {
        const l = window.NV_STATE.lang;
        const dName = leafScanResult.entry.name[l] || leafScanResult.entry.name.en;
        const dAdv = leafScanResult.entry.advice[l] || leafScanResult.entry.advice.en;
        const cropLabel = t(`cropNames.${leafScanResult.cropKey}`);
        const userQ = `${cropLabel} Leaf Scan: ${dName} (${leafScanResult.confidence}%)`;
        const aiReply = `${dName} — ${t("advisor.leafConfidence")}: ${leafScanResult.confidence}%\n• ${t("advisor.leafHealthy")}: ${leafScanResult.healthyPct}% | ${t("advisor.leafYellow")}: ${leafScanResult.yellowPct}% | ${t("advisor.leafLesion")}: ${leafScanResult.lesionPct}%\n• ${dAdv}`;
        advisorHistory.push({ role: "user", text: userQ });
        advisorHistory.push({ role: "ai", text: aiReply });
        renderCurrentPage();
        const box = document.getElementById("advisor-messages");
        if (box) box.scrollTop = box.scrollHeight;
        if (autoSpeakVoice) speakText(aiReply);
      });
    }

    // Sensors page events
    document.querySelectorAll("[data-toggle-sensor]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const sid = btn.getAttribute("data-toggle-sensor");
        const s = window.NV_STATE.sensors.find((x) => x.id === sid);
        if (s) {
          s.status = s.status === "online" ? "offline" : "online";
          s.lastPing = s.status === "online" ? "Just now" : "Offline";
          saveState();
          renderCurrentPage();
        }
      });
    });

    // Irrigation page events
    const rainSkip = document.getElementById("toggle-rain-skip");
    if (rainSkip) {
      rainSkip.addEventListener("click", () => {
        window.NV_STATE.rainSkipEnabled = !window.NV_STATE.rainSkipEnabled;
        saveState();
        renderCurrentPage();
      });
    }
    document.querySelectorAll("[data-toggle-zone]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const zid = btn.getAttribute("data-toggle-zone");
        const z = window.NV_STATE.zones.find((x) => x.id === zid);
        if (z) {
          z.active = !z.active;
          saveState();
          renderCurrentPage();
        }
      });
    });
    document.querySelectorAll("[data-zone-duration]").forEach((rng) => {
      rng.addEventListener("change", () => {
        const zid = rng.getAttribute("data-zone-duration");
        const z = window.NV_STATE.zones.find((x) => x.id === zid);
        if (z) {
          z.durationMin = parseInt(rng.value, 10);
          saveState();
          renderCurrentPage();
        }
      });
    });
    document.querySelectorAll("[data-toggle-schedule]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const id = btn.getAttribute("data-toggle-schedule");
        const sch = window.NV_STATE.schedules.find((x) => x.id === id);
        if (sch) {
          sch.enabled = !sch.enabled;
          saveState();
          renderCurrentPage();
        }
      });
    });
    const addSchBtn = document.getElementById("add-schedule-btn");
    if (addSchBtn) {
      addSchBtn.addEventListener("click", () => {
        const firstCrop = window.NV_STATE.crops[0];
        window.NV_STATE.schedules.push({
          id: `sch-${Date.now()}`,
          zoneId: "zone-a",
          cropLabel: firstCrop ? `${t(`cropNames.${firstCrop.type}`)} (${firstCrop.fieldName})` : "Nagpur Orange Drip",
          time: "05:45 AM",
          duration: 40,
          days: "Daily",
          enabled: true,
        });
        saveState();
        renderCurrentPage();
      });
    }

    // Settings page events
    document.querySelectorAll("[data-set-lang]").forEach((btn) => {
      btn.addEventListener("click", () => setLanguage(btn.getAttribute("data-set-lang")));
    });
    const ensoSel = document.getElementById("setting-enso");
    if (ensoSel) {
      ensoSel.addEventListener("change", async () => {
        window.NV_STATE.ensoScenario = ensoSel.value;
        saveState();
        await refreshWeather();
      });
    }
    const tLow = document.getElementById("thresh-low");
    const tExc = document.getElementById("thresh-excess");
    const tHeat = document.getElementById("thresh-heat");
    [tLow, tExc, tHeat].forEach((inp) => {
      if (!inp) return;
      inp.addEventListener("change", () => {
        window.NV_STATE.thresholds.lowMoisture = parseInt(tLow.value, 10) || 32;
        window.NV_STATE.thresholds.excessMoisture = parseInt(tExc.value, 10) || 75;
        window.NV_STATE.thresholds.heatwaveTemp = parseInt(tHeat.value, 10) || 38;
        saveState();
        updateGlobalChrome();
      });
    });
    const resetDemo = document.getElementById("reset-demo-btn");
    if (resetDemo) {
      resetDemo.addEventListener("click", async () => {
        window.NV_STATE = structuredClone(window.NV_DEFAULT_STATE);
        saveState();
        await refreshWeather();
      });
    }
    const wProv = document.getElementById("setting-weather-provider");
    const wKey = document.getElementById("setting-weather-apikey");
    if (wProv) {
      wProv.addEventListener("change", async () => {
        window.NV_STATE.weatherApi = { ...(window.NV_STATE.weatherApi || {}), provider: wProv.value };
        saveState();
        await refreshWeather();
      });
    }
    if (wKey) {
      wKey.addEventListener("change", async () => {
        window.NV_STATE.weatherApi = { ...(window.NV_STATE.weatherApi || {}), apiKey: wKey.value.trim() };
        saveState();
        await refreshWeather();
      });
    }
  }

  function bindLocationSearch(inputId, resultsId) {
    const inp = document.getElementById(inputId);
    const box = document.getElementById(resultsId);
    if (!inp || !box) return;
    let debounceTimer = null;
    inp.addEventListener("input", () => {
      clearTimeout(debounceTimer);
      const q = inp.value.trim();
      if (q.length < 2) {
        box.classList.add("hidden");
        box.innerHTML = "";
        return;
      }
      debounceTimer = setTimeout(async () => {
        const items = await window.searchIndianLocations(q);
        if (!items.length) {
          box.innerHTML = `<div class="px-3.5 py-2.5 text-xs text-zinc-400">No Indian location found for "${q}"</div>`;
        } else {
          box.innerHTML = items
            .map(
              (item, i) => `
            <button type="button" data-pick-loc="${i}" class="w-full text-left px-3.5 py-2 text-xs hover:bg-violetpulse/20 border-b border-white/5 last:border-0 flex items-center justify-between">
              <span class="text-white font-medium">${item.name}, <span class="text-zinc-400">${item.admin1}</span></span>
              <span class="font-mono text-[10px] text-cyan-400">${item.lat.toFixed(2)}°N ${item.lon.toFixed(2)}°E</span>
            </button>`
            )
            .join("");
          box.querySelectorAll("[data-pick-loc]").forEach((btn) => {
            btn.addEventListener("click", async () => {
              const chosen = items[parseInt(btn.getAttribute("data-pick-loc"), 10)];
              box.classList.add("hidden");
              inp.value = `${chosen.name}, ${chosen.admin1}`;
              await selectCustomLocation(chosen.name, chosen.admin1, chosen.lat, chosen.lon);
            });
          });
        }
        box.classList.remove("hidden");
      }, 280);
    });
  }

  function triggerGpsLocation() {
    if (!navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        await selectCustomLocation("My GPS", "India", pos.coords.latitude, pos.coords.longitude);
      },
      () => {
        // Silently ignore if denied
      },
      { timeout: 6000 }
    );
  }

  // Modal & Drawer helpers
  function openCropModal(editId) {
    const modal = document.getElementById("crop-modal");
    const title = document.getElementById("crop-modal-title");
    const idInp = document.getElementById("crop-edit-id");
    const nameInp = document.getElementById("crop-field-name");
    const typeInp = document.getElementById("crop-type");
    const sizeInp = document.getElementById("crop-size");
    const soilInp = document.getElementById("crop-soil");
    const stageInp = document.getElementById("crop-stage");
    const moistInp = document.getElementById("crop-moisture");
    const moistVal = document.getElementById("crop-moisture-val");

    if (editId) {
      const c = window.NV_STATE.crops.find((x) => x.id === editId);
      if (!c) return;
      title.textContent = t("crops.editModalTitle");
      idInp.value = c.id;
      nameInp.value = c.fieldName;
      typeInp.value = c.type;
      sizeInp.value = c.size;
      soilInp.value = c.soil;
      stageInp.value = c.stage;
      moistInp.value = c.moisture;
      moistVal.textContent = `${c.moisture}%`;
    } else {
      title.textContent = t("crops.addModalTitle");
      idInp.value = "";
      nameInp.value = "";
      typeInp.value = "nagpur_orange";
      sizeInp.value = "3.5";
      soilInp.value = "black_cotton";
      stageInp.value = "flowering";
      moistInp.value = 38;
      moistVal.textContent = "38%";
    }
    modal.classList.remove("hidden");
    modal.classList.add("flex");
  }

  function closeCropModal() {
    const modal = document.getElementById("crop-modal");
    modal.classList.add("hidden");
    modal.classList.remove("flex");
  }

  function navigateTo(page) {
    currentPage = page;
    closeMobileDrawer();
    renderCurrentPage();
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function setLanguage(lang) {
    window.NV_STATE.lang = lang;
    saveState();
    advisorHistory = []; // Refresh AI language greeting
    renderCurrentPage();
  }

  async function changeRegion(regionId) {
    if (regionId === "custom" && !window.NV_STATE.customLocation) return;
    window.NV_STATE.region = regionId;
    saveState();
    await refreshWeather();
  }

  async function refreshWeather() {
    const st = window.NV_STATE;
    const [activeRes, hubsRes] = await Promise.all([
      window.fetchLiveWeather(st.region, st.ensoScenario, st.customLocation, st.weatherApi),
      window.fetchKeyHubsLiveWeather(st.ensoScenario, st.weatherApi),
    ]);
    liveWeather = activeRes;
    keyHubsWeather = hubsRes;
    renderCurrentPage();
  }

  function openMobileDrawer() {
    const d = document.getElementById("mobile-drawer");
    if (d) d.classList.remove("hidden");
  }
  function closeMobileDrawer() {
    const d = document.getElementById("mobile-drawer");
    if (d) d.classList.add("hidden");
  }

  function initStaticListeners() {
    // Clone sidebar nav into mobile drawer so all 7 pages are 1-tap away on mobile
    const desktopNav = document.querySelector("#desktop-sidebar nav");
    const mobileNav = document.getElementById("mobile-drawer-nav");
    if (desktopNav && mobileNav) {
      mobileNav.innerHTML = desktopNav.innerHTML;
    }

    document.querySelectorAll("[data-nav]").forEach((btn) => {
      btn.addEventListener("click", () => navigateTo(btn.getAttribute("data-nav")));
    });

    document.querySelectorAll("[data-lang]").forEach((btn) => {
      btn.addEventListener("click", () => setLanguage(btn.getAttribute("data-lang")));
    });

    const regSel = document.getElementById("header-region-select");
    if (regSel) {
      regSel.addEventListener("change", () => changeRegion(regSel.value));
    }
    bindLocationSearch("header-location-search", "header-search-results");
    const hdrGps = document.getElementById("header-gps-btn");
    if (hdrGps) hdrGps.addEventListener("click", triggerGpsLocation);

    // Mobile drawer
    const mMenu = document.getElementById("mobile-menu-btn");
    const mMore = document.getElementById("mobile-dock-more");
    const mClose = document.getElementById("mobile-drawer-close");
    const mBack = document.getElementById("mobile-drawer-backdrop");
    if (mMenu) mMenu.addEventListener("click", openMobileDrawer);
    if (mMore) mMore.addEventListener("click", openMobileDrawer);
    if (mClose) mClose.addEventListener("click", closeMobileDrawer);
    if (mBack) mBack.addEventListener("click", closeMobileDrawer);

    // Alerts drawer
    const aBtn = document.getElementById("header-alerts-btn");
    const aDrawer = document.getElementById("alerts-drawer");
    const aClose = document.getElementById("alerts-drawer-close");
    const aBack = document.getElementById("alerts-drawer-backdrop");
    if (aBtn) {
      aBtn.addEventListener("click", () => {
        aDrawer.classList.remove("hidden");
        aDrawer.classList.add("flex");
      });
    }
    [aClose, aBack].forEach((el) => {
      if (el) {
        el.addEventListener("click", () => {
          aDrawer.classList.add("hidden");
          aDrawer.classList.remove("flex");
        });
      }
    });
    if (aDrawer) {
      aDrawer.addEventListener("click", (e) => {
        const dismissId = e.target.getAttribute("data-dismiss-alert");
        if (dismissId) {
          window.NV_STATE.dismissedAlerts.push(dismissId);
          saveState();
          updateGlobalChrome();
          renderCurrentPage();
        }
        const gotoPage = e.target.getAttribute("data-goto-page");
        if (gotoPage) {
          aDrawer.classList.add("hidden");
          aDrawer.classList.remove("flex");
          navigateTo(gotoPage);
        }
      });
    }

    // Crop modal
    const cClose = document.getElementById("crop-modal-close");
    const cCancel = document.getElementById("crop-modal-cancel");
    const cBack = document.getElementById("crop-modal-backdrop");
    [cClose, cCancel, cBack].forEach((el) => {
      if (el) el.addEventListener("click", closeCropModal);
    });
    const moistSlider = document.getElementById("crop-moisture");
    const moistVal = document.getElementById("crop-moisture-val");
    if (moistSlider && moistVal) {
      moistSlider.addEventListener("input", () => {
        moistVal.textContent = `${moistSlider.value}%`;
      });
    }
    const cropForm = document.getElementById("crop-form");
    if (cropForm) {
      cropForm.addEventListener("submit", (e) => {
        e.preventDefault();
        const editId = document.getElementById("crop-edit-id").value;
        const payload = {
          id: editId || `crop-${Date.now()}`,
          fieldName: document.getElementById("crop-field-name").value.trim() || "Nagpur Plot",
          type: document.getElementById("crop-type").value,
          size: parseFloat(document.getElementById("crop-size").value) || 2.0,
          soil: document.getElementById("crop-soil").value,
          stage: document.getElementById("crop-stage").value,
          moisture: parseInt(document.getElementById("crop-moisture").value, 10) || 40,
          zoneId: "zone-a",
        };
        if (editId) {
          const idx = window.NV_STATE.crops.findIndex((c) => c.id === editId);
          if (idx !== -1) window.NV_STATE.crops[idx] = payload;
        } else {
          window.NV_STATE.crops.unshift(payload);
        }
        saveState();
        closeCropModal();
        renderCurrentPage();
      });
    }
  }

  // Bootstrap
  window.addEventListener("DOMContentLoaded", async () => {
    initStaticListeners();
    await refreshWeather();
  });
})();
