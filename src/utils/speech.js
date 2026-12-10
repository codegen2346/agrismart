// AgriSmart Web Speech API Assistant Engine

export const speakText = (text, langCode = 'en') => {
  if (!('speechSynthesis' in window)) {
    console.warn('Speech synthesis not supported in this browser.');
    return false;
  }

  window.speechSynthesis.cancel(); // Stop active speech

  const cleanText = text.replace(/<[^>]*>?/gm, '').trim();
  const utterance = new SpeechSynthesisUtterance(cleanText);

  // Map language codes to BCP 47 voice tags
  const langMap = {
    en: 'en-IN',
    hi: 'hi-IN',
    pa: 'pa-IN',
    te: 'te-IN',
    ta: 'ta-IN',
    mr: 'mr-IN',
    bn: 'bn-IN',
    kn: 'kn-IN',
    gu: 'gu-IN'
  };

  utterance.lang = langMap[langCode] || 'en-IN';
  utterance.rate = 0.92; // Slightly slower for clarity in advisory
  utterance.pitch = 1.0;

  // Select best available voice matching target language
  const voices = window.speechSynthesis.getVoices();
  const matchVoice = voices.find(v => v.lang === utterance.lang || v.lang.startsWith(langCode));
  if (matchVoice) {
    utterance.voice = matchVoice;
  }

  window.speechSynthesis.speak(utterance);
  return utterance;
};

export const stopSpeech = () => {
  if ('speechSynthesis' in window) {
    window.speechSynthesis.cancel();
  }
};

export const isSpeaking = () => {
  return 'speechSynthesis' in window && window.speechSynthesis.speaking;
};

export const startListening = (onResultCallback, onErrorCallback, langCode = 'en') => {
  const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SpeechRecognition) {
    if (onErrorCallback) onErrorCallback('Speech recognition is not supported in this browser.');
    return null;
  }

  const recognition = new SpeechRecognition();
  recognition.continuous = false;
  recognition.interimResults = false;
  
  const langMap = {
    en: 'en-IN',
    hi: 'hi-IN',
    pa: 'pa-IN',
    te: 'te-IN',
    ta: 'ta-IN',
    mr: 'mr-IN',
    bn: 'bn-IN',
    kn: 'kn-IN',
    gu: 'gu-IN'
  };
  recognition.lang = langMap[langCode] || 'en-IN';

  recognition.onresult = (event) => {
    const transcript = event.results[0][0].transcript;
    if (onResultCallback) onResultCallback(transcript);
  };

  recognition.onerror = (event) => {
    if (onErrorCallback) onErrorCallback(event.error);
  };

  recognition.start();
  return recognition;
};
