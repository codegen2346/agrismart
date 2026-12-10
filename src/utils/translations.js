// AgriSmart Multi-Language Localization Engine

export const LANGUAGES = [
  { code: 'en', name: 'English', native: 'English', voiceLang: 'en-IN' },
  { code: 'hi', name: 'Hindi', native: 'हिंदी', voiceLang: 'hi-IN' },
  { code: 'pa', name: 'Punjabi', native: 'ਪੰਜਾਬੀ', voiceLang: 'pa-IN' },
  { code: 'te', name: 'Telugu', native: 'తెలుగు', voiceLang: 'te-IN' },
  { code: 'ta', name: 'Tamil', native: 'தமிழ்', voiceLang: 'ta-IN' },
  { code: 'mr', name: 'Marathi', native: 'मराठी', voiceLang: 'mr-IN' },
  { code: 'bn', name: 'Bengali', native: 'বাংলা', voiceLang: 'bn-IN' },
  { code: 'kn', name: 'Kannada', native: 'ಕನ್ನಡ', voiceLang: 'kn-IN' },
  { code: 'gu', name: 'Gujarati', native: 'ગુજરાતી', voiceLang: 'gu-IN' }
];

export const TRANSLATIONS = {
  en: {
    appName: 'AgriSmart',
    tagline: 'AI-Powered Smart Agriculture & Crop Advisory Platform',
    tabs: {
      cropRec: 'Crop Recommendation',
      disease: 'Disease Scanner AI',
      weather: 'Weather Advisory',
      irrigation: 'Smart Irrigation',
      fertilizer: 'Fertilizer & Pest',
      market: 'Mandi Prices',
      schemes: 'Govt Subsidies',
      iot: 'IoT Telemetry Live'
    },
    farmBar: {
      location: 'Farm Location',
      soilType: 'Soil Type',
      landArea: 'Land Size (Acres)',
      season: 'Current Season',
      autoDetect: 'Detect GPS Location'
    },
    voice: {
      listen: 'Listen to Advice',
      speaking: 'Speaking...',
      stop: 'Stop Audio',
      voiceSearch: 'Voice Search'
    },
    common: {
      calculate: 'Calculate & Recommend',
      acres: 'Acres',
      yield: 'Expected Yield',
      price: 'Market Rate',
      roi: 'Estimated Net Profit',
      organic: 'Organic Remedy',
      chemical: 'Chemical Solution',
      symptoms: 'Symptoms',
      prevention: 'Prevention Strategy',
      apply: 'Apply Now',
      details: 'View Full Details'
    }
  },

  hi: {
    appName: 'एग्रीस्मार्ट',
    tagline: 'एआई-संचालित स्मार्ट कृषि और फसल सलाह मंच',
    tabs: {
      cropRec: 'फसल चयन सुझाव',
      disease: 'बीमारी पहचान एआई',
      weather: 'मौसम सलाह',
      irrigation: 'स्मार्ट सिंचाई',
      fertilizer: 'उर्वरक और कीट नियंत्रण',
      market: 'मंडी भाव',
      schemes: 'सरकारी योजनाएं',
      iot: 'आईओटी लाइव सेंसर'
    },
    farmBar: {
      location: 'खेत का स्थान',
      soilType: 'मिट्टी का प्रकार',
      landArea: 'भूमि का आकार (एकड़)',
      season: 'वर्तमान फसल सीजन',
      autoDetect: 'जीपीएस स्थान पहचानें'
    },
    voice: {
      listen: 'सलाह सुनें',
      speaking: 'बोल रहा है...',
      stop: 'ऑडियो रोकें',
      voiceSearch: 'आवाज से खोजें'
    },
    common: {
      calculate: 'गणना करें और सुझाव पाएं',
      acres: 'एकड़',
      yield: 'अनुमानित उपज',
      price: 'मंडी दर',
      roi: 'अनुमानित शुद्ध लाभ',
      organic: 'जैविक समाधान',
      chemical: 'रासायनिक दवा',
      symptoms: 'लक्षण',
      prevention: 'बचाव के उपाय',
      apply: 'अभी आवेदन करें',
      details: 'विवरण देखें'
    }
  },

  pa: {
    appName: 'ਐਗਰੀਸਮਾਰਟ',
    tagline: 'ਏਆਈ-ਸੰਚਾਲਿਤ ਸਮਾਰਟ ਖੇਤੀਬਾੜੀ ਅਤੇ ਫਸਲ ਸਲਾਹ ਪਲੇਟਫਾਰਮ',
    tabs: {
      cropRec: 'ਫਸਲ ਦੀ ਚੋਣ',
      disease: 'ਬਿਮਾਰੀ ਦੀ ਪਛਾਣ AI',
      weather: 'ਮੌਸਮ ਦੀ ਸਲਾਹ',
      irrigation: 'ਸਮਾਰਟ ਸਿੰਚਾਈ',
      fertilizer: 'ਖਾਦ ਅਤੇ ਕੀੜੇ ਮਾਰੂ',
      market: 'ਮੰਡੀ ਭਾਅ',
      schemes: 'ਸਰਕਾਰੀ ਸਕੀਮਾਂ',
      iot: 'IoT ਲਾਈਵ ਸੈਂਸਰ'
    },
    farmBar: {
      location: 'ਖੇਤ ਦਾ ਸਥਾਨ',
      soilType: 'ਮਿੱਟੀ ਦੀ ਕਿਸਮ',
      landArea: 'ਜ਼ਮੀਨ ਦਾ ਆਕਾਰ (ਏਕੜ)',
      season: 'ਮੌਜੂਦਾ ਸੀਜ਼ਨ',
      autoDetect: 'GPS ਲੋਕੇਸ਼ਨ'
    },
    voice: {
      listen: 'ਸਲਾਹ ਸੁਣੋ',
      speaking: 'ਬੋਲ ਰਿਹਾ ਹੈ...',
      stop: 'ਆਡੀਓ ਰੋਕੋ',
      voiceSearch: 'ਆਵਾਜ਼ ਨਾਲ ਖੋਜੋ'
    },
    common: {
      calculate: 'ਸੁਝਾਅ ਪ੍ਰਾਪਤ ਕਰੋ',
      acres: 'ਏਕੜ',
      yield: 'ਅਨੁਮਾਨਿਤ ਝਾੜ',
      price: 'ਮੰਡੀ ਰੇਟ',
      roi: 'ਅਨੁਮਾਨਿਤ ਮੁਨਾਫਾ',
      organic: 'ਜੈਵਿਕ ਉਪਚਾਰ',
      chemical: 'ਰਸਾਇਣਕ ਦਵਾਈ',
      symptoms: 'ਲੱਛਣ',
      prevention: 'ਬਚਾਅ ਦੇ ਤਰੀਕੇ',
      apply: 'ਅਪਲਾਈ ਕਰੋ',
      details: 'ਵੇਰਵੇ ਵੇਖੋ'
    }
  },

  te: {
    appName: 'అగ్రిస్మార్ట్',
    tagline: 'AI-ఆధారిత స్మార్ట్ వ్యవసాయ మరియు పంట సలహా వేదిక',
    tabs: {
      cropRec: 'సరియైన పంట ఎంపిక',
      disease: 'తెగుళ్ళ గుర్తింపు AI',
      weather: 'వాతావరణ హెచ్చరికలు',
      irrigation: 'స్మార్ట్ నీటిపారుదల',
      fertilizer: 'ఎరువులు & పురుగుమందులు',
      market: 'మార్కెట్ ధరలు',
      schemes: 'ప్రభుత్వ పథకాలు',
      iot: 'IoT ప్రత్యక్ష సెన్సార్లు'
    },
    farmBar: {
      location: 'పొలం ప్రాంతం',
      soilType: 'నేల రకం',
      landArea: 'భూమి విస్తీర్ణం (ఎకరాలు)',
      season: 'ప్రస్తుత కాలం',
      autoDetect: 'GPS ప్రాంతం'
    },
    voice: {
      listen: 'సలహా వినండి',
      speaking: 'మాట్లాడుతోంది...',
      stop: 'ఆడియో ఆపు',
      voiceSearch: 'వాయిస్ సెర్చ్'
    },
    common: {
      calculate: 'సలహాలు పొందండి',
      acres: 'ఎకరాలు',
      yield: 'అంచనా దిగుబడి',
      price: 'మార్కెట్ ధర',
      roi: 'అంచనా నికర లాభం',
      organic: 'సేంద్రీయ నివారణ',
      chemical: 'రసాయన నివారణ',
      symptoms: 'లక్షణాలు',
      prevention: 'నివారణ చర్యలు',
      apply: 'దరఖాస్తు చేయండి',
      details: 'వివరాలు చూడండి'
    }
  },

  ta: {
    appName: 'அக்ரிஸ்மார்ட்',
    tagline: 'AI-இயங்கும் ஸ்மார்ட் விவசாய வழிகாட்டி தளம்',
    tabs: {
      cropRec: 'பயிர் பரிந்துரை',
      disease: 'நோய் கண்டறிதல் AI',
      weather: 'வானிலை ஆலோசனை',
      irrigation: 'ஸ்மார்ட் பாசனம்',
      fertilizer: 'உரம் & பூச்சிக்கட்டுப்பாடு',
      market: 'சந்தை விலைகள்',
      schemes: 'அரசு மானியங்கள்',
      iot: 'IoT நேரலை சென்சார்'
    },
    farmBar: {
      location: 'பண்ணை ადனம்',
      soilType: 'மண் வகை',
      landArea: 'நிலப்பரப்பு (ஏக்கர்)',
      season: 'தற்போதைய பருவம்',
      autoDetect: 'GPS இடம்'
    },
    voice: {
      listen: 'ஆலோசனை கேட்க',
      speaking: 'பேசுகிறது...',
      stop: 'நிறுத்து',
      voiceSearch: 'குரல் தேடல்'
    },
    common: {
      calculate: 'கணக்கிடுக',
      acres: 'ஏக்கர்',
      yield: 'எதிர்பார்க்கப்படும் மகசூல்',
      price: 'சந்தை விலை',
      roi: 'நிகர லாபம்',
      organic: 'இயற்கை தீர்வு',
      chemical: 'இரசாயன தீர்வு',
      symptoms: 'அறிகுறிகள்',
      prevention: 'தடுப்பு முறைகள்',
      apply: 'விண்ணப்பிக்க',
      details: 'விவரங்கள்'
    }
  },

  mr: {
    appName: 'ॲग्रीस्मार्ट',
    tagline: 'एआय-आधारित स्मार्ट शेती आणि पीक सल्लागार प्लॅटफॉर्म',
    tabs: {
      cropRec: 'पीक निवड सल्ला',
      disease: 'रोग निदान AI',
      weather: 'हवामान अंदाज',
      irrigation: 'स्मार्ट सिंचन',
      fertilizer: 'खत आणि कीटक व्यवस्थापन',
      market: 'बाजार भाव',
      schemes: 'शासकीय योजना',
      iot: 'IoT थेट सेन्सर'
    },
    farmBar: {
      location: 'शेताचे ठिकाण',
      soilType: 'मातीचा प्रकार',
      landArea: 'जमीन क्षेत्र (एकरामध्ये)',
      season: 'सध्याचा हंगाम',
      autoDetect: 'GPS लोकेशन'
    },
    voice: {
      listen: 'सल्ला ऐका',
      speaking: 'बोलत आहे...',
      stop: 'ऑडिओ थांबवा',
      voiceSearch: 'आवाजाने शोधा'
    },
    common: {
      calculate: 'सल्ला मिळवा',
      acres: 'एकर',
      yield: 'अपेक्षित उत्पादन',
      price: 'बाजार भाव',
      roi: 'अपेक्षित निव्वळ नफा',
      organic: 'जैविक उपाय',
      chemical: 'रासायनिक उपाय',
      symptoms: 'लक्षणे',
      prevention: 'प्रतिबंधात्मक उपाय',
      apply: 'अर्ज करा',
      details: 'सविस्तर माहिती'
    }
  },

  bn: {
    appName: 'এগ্রিসমার্ট',
    tagline: 'এআই-চালিত স্মার্ট কৃষি ও ফসল পরামর্শ প্ল্যাটফর্ম',
    tabs: {
      cropRec: 'ফসল নির্বাচন পরামর্শ',
      disease: 'রোগ শনাক্তকরণ AI',
      weather: 'আবহাওয়া পরামর্শ',
      irrigation: 'স্মার্ট সেচ',
      fertilizer: 'সার ও কীটনাশক',
      market: 'বাজার দর',
      schemes: 'সরকারি অনুদান',
      iot: 'IoT লাইভ সেন্সর'
    },
    farmBar: {
      location: 'জমির অবস্থান',
      soilType: 'মাটির ধরণ',
      landArea: 'জমির পরিমাণ (একর)',
      season: 'বর্তমান মরসুম',
      autoDetect: 'জিপিএস অবস্থান'
    },
    voice: {
      listen: 'পরামর্শ শুনুন',
      speaking: 'বলছে...',
      stop: 'অডিও থামান',
      voiceSearch: 'ভয়েস সার্চ'
    },
    common: {
      calculate: 'পরামর্শ পান',
      acres: 'একর',
      yield: 'প্রত্যাশিত ফলন',
      price: 'বাজার দর',
      roi: 'আনুমানিক নিট লাভ',
      organic: 'জৈব প্রতিকার',
      chemical: 'রাসায়নিক প্রতিকার',
      symptoms: 'লক্ষণসমূহ',
      prevention: 'প্রতিরোধমূলক ব্যবস্থা',
      apply: 'আবেদন করুন',
      details: 'বিস্তারিত দেখুন'
    }
  },

  kn: {
    appName: 'ಅಗ್ರಿಫಿಟ್',
    tagline: 'AI-ಚಾಲಿತ ಸ್ಮಾರ್ಟ್ ಕೃಷಿ ಮತ್ತು ಬೆಳೆ ಸಲಹಾ ವೇದಿಕೆ',
    tabs: {
      cropRec: 'ಬೆಳೆ ಆಯ್ಕೆ ಸಲಹೆ',
      disease: 'ರೋಗ ಪತ್ತೆ AI',
      weather: 'ಹವಾಮಾನ ಸಲಹೆ',
      irrigation: 'ಸ್ಮಾರ್ಟ್ ನೀರಾವರಿ',
      fertilizer: 'ಗೊಬ್ಬರ & ಕೀಟ ನಿಯಂತ್ರಣ',
      market: 'ಮಾರುಕಟ್ಟೆ ದರ',
      schemes: 'ಸರ್ಕಾರಿ ಯೋಜನೆಗಳು',
      iot: 'IoT ಲೈವ್ ಸಂವೇದಕ'
    },
    farmBar: {
      location: 'ಜಮೀನಿನ ಸ್ಥಳ',
      soilType: 'ಮಣ್ಣಿನ ಪ್ರಕಾರ',
      landArea: 'ಜಮೀನಿನ ವಿಸ್ತೀರ್ಣ (ಎಕರೆ)',
      season: 'ಪ್ರಸ್ತುತ ಋತು',
      autoDetect: 'GPS ಸ್ಥಳ'
    },
    voice: {
      listen: 'ಸಲಹೆ ಕೇಳಿ',
      speaking: 'ಮಾತನಾಡುತ್ತಿದೆ...',
      stop: 'ಆಡಿಯೋ ನಿಲ್ಲಿಸಿ',
      voiceSearch: 'ಧ್ವನಿ ಶೋಧನೆ'
    },
    common: {
      calculate: 'ಸಲಹೆ ಪಡೆಯಿರಿ',
      acres: 'ಎಕರೆ',
      yield: 'ನಿರೀಕ್ಷಿತ ಇಳುವರಿ',
      price: 'ಮಾರುಕಟ್ಟೆ ದರ',
      roi: 'ನಿವ್ವಳ ಲಾಭ',
      organic: 'ಸಾವಯವ ಪರಿಹಾರ',
      chemical: 'ರಾಸಾಯನಿಕ ಪರಿಹಾರ',
      symptoms: 'ಲಕ್ಷಣಗಳು',
      prevention: 'ಮುನ್ನೆಚ್ಚರಿಕೆ ಕ್ರಮಗಳು',
      apply: 'ಈಗಲೇ ಅರ್ಜಿ ಸಲ್ಲಿಸಿ',
      details: 'ವಿವರಗಳನ್ನು ನೋಡಿ'
    }
  },

  gu: {
    appName: 'એગ્રીસ્માર્ટ',
    tagline: 'AI-સંચાલિત સ્માર્ટ કૃષિ અને પાક સલાહકાર મંચ',
    tabs: {
      cropRec: 'પાક પસંદગી સલાહ',
      disease: 'રોગ નિદાન AI',
      weather: 'હવામાન સલાહ',
      irrigation: 'સ્માર્ટ સિંચાઈ',
      fertilizer: 'ખાતર અને જીવાત નિયંત્રણ',
      market: 'બજાર ભાવ',
      schemes: 'સરકારી યોજનાઓ',
      iot: 'IoT લાઈવ સેન્સર'
    },
    farmBar: {
      location: 'ખેતરનું સ્થળ',
      soilType: 'જમીનનો પ્રકાર',
      landArea: 'જમીનનું ક્ષેત્રફળ (એકર)',
      season: 'હાલની ઋતુ',
      autoDetect: 'GPS સ્થાન'
    },
    voice: {
      listen: 'સલાહ સાંભળો',
      speaking: 'બોલી રહ્યું છે...',
      stop: 'ઓડિયો અટકાવો',
      voiceSearch: 'અવાજથી શોધો'
    },
    common: {
      calculate: 'સલાહ મેળવો',
      acres: 'એકર',
      yield: 'અપેક્ષિત ઉત્પાદન',
      price: 'બજાર ભાવ',
      roi: 'અપેક્ષિત ચોખ્ખો નફો',
      organic: 'જૈવિક ઉપાય',
      chemical: 'રાસાયણિક ઉપાય',
      symptoms: 'લક્ષણો',
      prevention: 'અટકાયતી પગલાં',
      apply: 'અરજી કરો',
      details: 'વિગતો જુઓ'
    }
  }
};
