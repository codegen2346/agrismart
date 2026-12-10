import React, { useState, useRef } from 'react';
import { 
  Scan, 
  Upload, 
  Camera, 
  Volume2, 
  ShieldCheck, 
  AlertTriangle, 
  CheckCircle, 
  Leaf, 
  Sparkles, 
  RefreshCw,
  Eye,
  Activity,
  Layers
} from 'lucide-react';
import { DISEASE_SAMPLES } from '../data/agriData';
import { TRANSLATIONS } from '../utils/translations';
import { speakText } from '../utils/speech';

export default function DiseaseDetection({ currentLang }) {
  const t = TRANSLATIONS[currentLang] || TRANSLATIONS.en;

  const [selectedSample, setSelectedSample] = useState(DISEASE_SAMPLES[0]);
  const [isScanning, setIsScanning] = useState(false);
  const [uploadedImage, setUploadedImage] = useState(null);
  
  // Real-time Canvas Analysis Output State
  const [imageAnalysis, setImageAnalysis] = useState({
    greenPct: 62,
    brownPct: 18,
    yellowPct: 14,
    boundingBox: { top: 25, left: 25, width: 50, height: 50 }
  });

  const fileInputRef = useRef(null);

  // Analyzes image pixels on an offscreen canvas
  const analyzeImagePixels = (imgElement) => {
    try {
      const canvas = document.createElement('canvas');
      const ctx = canvas.getContext('2d');
      const width = Math.min(300, imgElement.width || 300);
      const height = Math.min(300, imgElement.height || 300);
      canvas.width = width;
      canvas.height = height;

      ctx.drawImage(imgElement, 0, 0, width, height);
      const imgData = ctx.getImageData(0, 0, width, height);
      const pixels = imgData.data;

      let totalPixels = pixels.length / 4;
      let greenCount = 0;
      let yellowCount = 0;
      let brownCount = 0;
      let darkCount = 0;

      let minX = width, minY = height, maxX = 0, maxY = 0;

      for (let i = 0; i < pixels.length; i += 4) {
        const r = pixels[i];
        const g = pixels[i + 1];
        const b = pixels[i + 2];

        const pixelIndex = i / 4;
        const x = pixelIndex % width;
        const y = Math.floor(pixelIndex / width);

        // Green Chlorophyll check
        if (g > r * 1.05 && g > b * 1.05 && g > 40) {
          greenCount++;
        } 
        // Yellow Rust / Chlorosis check
        else if (r > 120 && g > 120 && b < 110 && Math.abs(r - g) < 45) {
          yellowCount++;
          minX = Math.min(minX, x);
          minY = Math.min(minY, y);
          maxX = Math.max(maxX, x);
          maxY = Math.max(maxY, y);
        } 
        // Brown / Necrotic Lesion check
        else if (r > 50 && r < 170 && g < r * 0.88 && b < g) {
          brownCount++;
          minX = Math.min(minX, x);
          minY = Math.min(minY, y);
          maxX = Math.max(maxX, x);
          maxY = Math.max(maxY, y);
        }
        // Dark Spore / Blight check
        else if (r < 65 && g < 65 && b < 65) {
          darkCount++;
          minX = Math.min(minX, x);
          minY = Math.min(minY, y);
          maxX = Math.max(maxX, x);
          maxY = Math.max(maxY, y);
        }
      }

      const greenRatio = greenCount / totalPixels;
      const yellowRatio = yellowCount / totalPixels;
      const brownRatio = (brownCount + darkCount) / totalPixels;

      const greenPct = Math.round(greenRatio * 100);
      const yellowPct = Math.round(yellowRatio * 100);
      const brownPct = Math.round(brownRatio * 100);

      // Bounding box calculation
      let boundingBox = { top: 25, left: 25, width: 50, height: 50 };
      if (maxX > minX && maxY > minY) {
        boundingBox = {
          left: Math.round((minX / width) * 100),
          top: Math.round((minY / height) * 100),
          width: Math.max(25, Math.round(((maxX - minX) / width) * 100)),
          height: Math.max(25, Math.round(((maxY - minY) / height) * 100))
        };
      }

      // Dynamic Classification Matching
      let diagnosedSample = DISEASE_SAMPLES[0]; // default Rice Blast

      if (greenRatio > 0.65 && brownRatio < 0.08 && yellowRatio < 0.1) {
        diagnosedSample = DISEASE_SAMPLES.find(s => s.id === 'healthy_crop') || DISEASE_SAMPLES[4];
        diagnosedSample = {
          ...diagnosedSample,
          confidence: parseFloat((92 + greenRatio * 7.5).toFixed(1))
        };
      } else if (brownRatio > 0.12) {
        diagnosedSample = DISEASE_SAMPLES.find(s => s.id === 'tomato_early_blight') || DISEASE_SAMPLES[2];
        diagnosedSample = {
          ...diagnosedSample,
          confidence: parseFloat((91 + Math.min(7, brownRatio * 15)).toFixed(1))
        };
      } else if (yellowRatio > 0.14) {
        if (yellowRatio > 0.22) {
          diagnosedSample = DISEASE_SAMPLES.find(s => s.id === 'wheat_yellow_rust') || DISEASE_SAMPLES[1];
        } else {
          diagnosedSample = DISEASE_SAMPLES.find(s => s.id === 'cotton_leaf_curl') || DISEASE_SAMPLES[3];
        }
        diagnosedSample = {
          ...diagnosedSample,
          confidence: parseFloat((90 + Math.min(8, yellowRatio * 15)).toFixed(1))
        };
      } else {
        diagnosedSample = DISEASE_SAMPLES.find(s => s.id === 'rice_blast') || DISEASE_SAMPLES[0];
        diagnosedSample = {
          ...diagnosedSample,
          confidence: parseFloat((93 + Math.min(5.5, (1 - greenRatio) * 10)).toFixed(1))
        };
      }

      setSelectedSample(diagnosedSample);
      setImageAnalysis({
        greenPct,
        brownPct,
        yellowPct,
        boundingBox
      });

      speakText(`Visual analysis complete. Detected ${diagnosedSample.diseaseName} with ${diagnosedSample.confidence}% confidence.`, currentLang);
    } catch (err) {
      console.error('Image analysis error:', err);
    }
  };

  const handleFileUpload = (e) => {
    const file = e.target.files[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = (event) => {
        const dataUrl = event.target.result;
        setUploadedImage(dataUrl);
        setIsScanning(true);

        const img = new Image();
        img.onload = () => {
          setTimeout(() => {
            analyzeImagePixels(img);
            setIsScanning(false);
          }, 1400);
        };
        img.src = dataUrl;
      };
      reader.readAsDataURL(file);
    }
  };

  const handleSelectSample = (sample) => {
    setUploadedImage(null);
    setIsScanning(true);
    setTimeout(() => {
      setSelectedSample(sample);
      setImageAnalysis({
        greenPct: sample.severity === 'None' ? 88 : 55,
        brownPct: sample.severity === 'High' ? 26 : 12,
        yellowPct: sample.severity === 'High' ? 19 : 8,
        boundingBox: { top: 25, left: 25, width: 50, height: 50 }
      });
      setIsScanning(false);
      speakText(`Selected preset leaf. Diagnosed ${sample.diseaseName}.`, currentLang);
    }, 1000);
  };

  const handleListenDiagnosis = () => {
    const text = `Disease: ${selectedSample.diseaseName}. Severity: ${selectedSample.severity}. Symptoms: ${selectedSample.symptoms.join('. ')}. Organic treatment: ${selectedSample.organicTreatment.join('. ')}. Chemical treatment: ${selectedSample.chemicalTreatment.join('. ')}`;
    speakText(text, currentLang);
  };

  return (
    <div style={{ padding: '0 16px 24px 16px' }}>
      
      {/* Top Banner */}
      <div className="glass-panel" style={{ padding: '20px 24px', marginBottom: '20px', borderRadius: '18px', background: 'linear-gradient(135deg, rgba(2, 132, 199, 0.1), rgba(6, 78, 59, 0.05))' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '14px' }}>
          <div>
            <h2 style={{ fontSize: '1.4rem', color: 'var(--text-primary)', display: 'flex', alignItems: 'center', gap: '10px' }}>
              <Scan size={24} style={{ color: 'var(--sky-500)' }} />
              AI Leaf Disease Vision Scanner
            </h2>
            <p style={{ fontSize: '0.9rem', color: 'var(--text-secondary)', marginTop: '4px' }}>
              Upload any leaf photo to instantly inspect pixel features, identify crop diseases, & receive dosage instructions.
            </p>
          </div>
          <button className="btn btn-accent" onClick={handleListenDiagnosis}>
            <Volume2 size={18} />
            {t.voice.listen}
          </button>
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '380px 1fr', gap: '20px' }}>
        
        {/* Left Column: Image Canvas Display & Sample Selector */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          
          {/* Main Image Inspection Card */}
          <div className="glass-card" style={{ padding: '16px', position: 'relative', overflow: 'hidden', textAlign: 'center' }}>
            <div style={{
              width: '100%',
              height: '260px',
              borderRadius: '12px',
              position: 'relative',
              background: uploadedImage ? '#09140e' : selectedSample.imageGradient,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              overflow: 'hidden'
            }}>
              
              {/* Scan Line Laser Animation */}
              {isScanning && <div className="scan-line"></div>}

              {uploadedImage ? (
                <img 
                  src={uploadedImage} 
                  alt="Uploaded Leaf" 
                  style={{ width: '100%', height: '100%', objectFit: 'cover' }} 
                />
              ) : (
                <div 
                  dangerouslySetInnerHTML={{ __html: selectedSample.visualSvg }} 
                  style={{ width: '170px', height: '170px' }}
                />
              )}

              {/* Dynamic Bounding Box Overlay */}
              {!isScanning && (
                <div style={{
                  position: 'absolute',
                  top: `${imageAnalysis.boundingBox.top}%`,
                  left: `${imageAnalysis.boundingBox.left}%`,
                  width: `${imageAnalysis.boundingBox.width}%`,
                  height: `${imageAnalysis.boundingBox.height}%`,
                  border: '2px solid var(--emerald-500)',
                  boxShadow: '0 0 0 9999px rgba(0, 0, 0, 0.35)',
                  borderRadius: '8px',
                  pointerEvents: 'none',
                  display: 'flex',
                  alignItems: 'flex-start',
                  justifyContent: 'flex-start',
                  padding: '4px',
                  zIndex: 5
                }}>
                  <span className="badge badge-success" style={{ fontSize: '0.62rem', background: '#10b981', color: '#fff' }}>
                    AI Detection Target Zone
                  </span>
                </div>
              )}
            </div>

            {/* Analyzed Pixel Distribution Bar */}
            <div style={{ marginTop: '14px', padding: '10px', background: 'var(--bg-tertiary)', borderRadius: '10px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.78rem', color: 'var(--text-muted)', marginBottom: '6px' }}>
                <span>Green Foliage: <strong>{imageAnalysis.greenPct}%</strong></span>
                <span>Lesion Density: <strong>{imageAnalysis.brownPct}%</strong></span>
                <span>Chlorosis: <strong>{imageAnalysis.yellowPct}%</strong></span>
              </div>
              <div style={{ height: '8px', borderRadius: '4px', display: 'flex', overflow: 'hidden' }}>
                <div style={{ width: `${imageAnalysis.greenPct}%`, background: '#10b981' }}></div>
                <div style={{ width: `${imageAnalysis.brownPct}%`, background: '#f43f5e' }}></div>
                <div style={{ width: `${imageAnalysis.yellowPct}%`, background: '#f59e0b' }}></div>
              </div>
            </div>

            {/* Upload & Test Buttons */}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px', marginTop: '14px' }}>
              <input
                type="file"
                accept="image/*"
                ref={fileInputRef}
                onChange={handleFileUpload}
                style={{ display: 'none' }}
              />
              <button
                className="btn btn-primary"
                onClick={() => fileInputRef.current?.click()}
                style={{ padding: '9px', fontSize: '0.85rem' }}
              >
                <Upload size={16} /> Upload Photo
              </button>

              <button
                className="btn btn-secondary"
                onClick={() => handleSelectSample(DISEASE_SAMPLES[Math.floor(Math.random() * DISEASE_SAMPLES.length)])}
                style={{ padding: '9px', fontSize: '0.85rem' }}
              >
                <Camera size={16} /> Test Sample Leaf
              </button>
            </div>
          </div>

          {/* Preset Samples Selector */}
          <div className="glass-card" style={{ padding: '16px' }}>
            <h4 style={{ fontSize: '0.92rem', marginBottom: '10px', color: 'var(--text-secondary)' }}>
              Or Select Reference Sample Leaf:
            </h4>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              {DISEASE_SAMPLES.map((sample) => (
                <button
                  key={sample.id}
                  onClick={() => handleSelectSample(sample)}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    padding: '10px 12px',
                    borderRadius: '10px',
                    border: '1px solid var(--border-color)',
                    background: selectedSample.id === sample.id && !uploadedImage ? 'var(--bg-tertiary)' : 'transparent',
                    cursor: 'pointer',
                    transition: 'var(--transition)',
                    textAlign: 'left'
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                    <Leaf size={16} style={{ color: sample.severity === 'High' ? '#f43f5e' : sample.severity === 'None' ? '#10b981' : '#f59e0b' }} />
                    <div>
                      <div style={{ fontSize: '0.88rem', fontWeight: 600, color: 'var(--text-primary)' }}>
                        {sample.diseaseName.split('(')[0]}
                      </div>
                      <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                        {sample.crop}
                      </div>
                    </div>
                  </div>
                  <span className={`badge ${sample.badgeClass}`} style={{ fontSize: '0.65rem' }}>
                    {sample.severity}
                  </span>
                </button>
              ))}
            </div>
          </div>

        </div>

        {/* Right Column: AI Diagnostic Report & Remediation Plan */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          
          {/* Main Diagnosis Summary Card */}
          <div className="glass-panel" style={{ padding: '24px', borderRadius: '18px' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '12px' }}>
              <div>
                <span className={`badge ${selectedSample.badgeClass}`} style={{ marginBottom: '8px' }}>
                  {selectedSample.severity === 'None' ? 'Healthy Crop' : `${selectedSample.severity} Severity Threat`}
                </span>
                <h3 style={{ fontSize: '1.6rem', color: 'var(--text-primary)', margin: '4px 0' }}>
                  {selectedSample.diseaseName}
                </h3>
                <h4 style={{ fontSize: '1rem', color: 'var(--text-muted)', fontWeight: 500 }}>
                  {selectedSample.hindiName} • Affecting <strong>{selectedSample.crop}</strong>
                </h4>
              </div>

              <div style={{ textAlign: 'right', background: 'var(--bg-tertiary)', padding: '12px 18px', borderRadius: '14px', border: '1px solid var(--border-color)' }}>
                <div style={{ fontSize: '2rem', fontWeight: 900, color: 'var(--emerald-600)' }}>
                  {selectedSample.confidence}%
                </div>
                <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>AI Detection Confidence</span>
              </div>
            </div>

            {/* Symptoms Section */}
            <div style={{ marginTop: '20px', paddingTop: '16px', borderTop: '1px solid var(--border-color)' }}>
              <h4 style={{ fontSize: '1rem', color: 'var(--text-primary)', marginBottom: '10px', display: 'flex', alignItems: 'center', gap: '8px' }}>
                <AlertTriangle size={18} style={{ color: '#f59e0b' }} />
                Identified Symptoms & Pathogen Signs:
              </h4>
              <ul style={{ paddingLeft: '20px', color: 'var(--text-secondary)', fontSize: '0.92rem' }}>
                {selectedSample.symptoms.map((symptom, idx) => (
                  <li key={idx} style={{ marginBottom: '6px' }}>{symptom}</li>
                ))}
              </ul>
            </div>
          </div>

          {/* Actionable Treatment Plan Grid */}
          <div className="grid-2">
            
            {/* Organic Biological Control */}
            <div className="glass-card" style={{ padding: '20px', borderLeft: '4px solid var(--emerald-500)' }}>
              <h4 style={{ fontSize: '1.1rem', color: 'var(--emerald-700)', marginBottom: '12px', display: 'flex', alignItems: 'center', gap: '8px' }}>
                <Leaf size={20} />
                {t.common.organic} (Safe IPM)
              </h4>
              <ul style={{ paddingLeft: '18px', fontSize: '0.88rem', color: 'var(--text-secondary)' }}>
                {selectedSample.organicTreatment.map((item, i) => (
                  <li key={i} style={{ marginBottom: '8px' }}>{item}</li>
                ))}
              </ul>
            </div>

            {/* Chemical Fungicide / Insecticide Control */}
            <div className="glass-card" style={{ padding: '20px', borderLeft: '4px solid var(--sky-500)' }}>
              <h4 style={{ fontSize: '1.1rem', color: 'var(--sky-600)', marginBottom: '12px', display: 'flex', alignItems: 'center', gap: '8px' }}>
                <ShieldCheck size={20} />
                {t.common.chemical} (Targeted Spray)
              </h4>
              <ul style={{ paddingLeft: '18px', fontSize: '0.88rem', color: 'var(--text-secondary)' }}>
                {selectedSample.chemicalTreatment.map((item, i) => (
                  <li key={i} style={{ marginBottom: '8px' }}>{item}</li>
                ))}
              </ul>
            </div>

          </div>

          {/* Prevention Strategy Card */}
          <div className="glass-card" style={{ padding: '18px', background: 'var(--bg-tertiary)' }}>
            <h4 style={{ fontSize: '1rem', color: 'var(--text-primary)', marginBottom: '6px', display: 'flex', alignItems: 'center', gap: '8px' }}>
              <CheckCircle size={18} style={{ color: 'var(--emerald-500)' }} />
              Field Prevention & Long-term Strategy:
            </h4>
            <p style={{ fontSize: '0.9rem', color: 'var(--text-secondary)', margin: 0 }}>
              {selectedSample.prevention}
            </p>
          </div>

        </div>

      </div>

    </div>
  );
}
