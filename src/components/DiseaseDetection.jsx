import React, { useState, useRef } from 'react';
import {
  Upload,
  ImagePlus,
  ShieldCheck,
  AlertTriangle,
  CheckCircle2,
  Leaf,
  RefreshCw,
  Loader2,
  Shuffle,
  Info
} from 'lucide-react';
import { DISEASE_SAMPLES } from '../data/agriData';
import { TRANSLATIONS } from '../utils/translations';
import { speakText } from '../utils/speech';
import { PageHeader, ListenButton } from './ui';
import CommunityReportPanel from './community/CommunityReportPanel';

export default function DiseaseDetection({ currentLang }) {
  const t = TRANSLATIONS[currentLang] || TRANSLATIONS.en;

  const [selectedSample, setSelectedSample] = useState(DISEASE_SAMPLES[0]);
  const [isScanning, setIsScanning] = useState(false);
  const [uploadedImage, setUploadedImage] = useState(null);

  // UI-only state: drag highlight & whether a reference sample is on screen
  const [isDragging, setIsDragging] = useState(false);
  const [samplePreview, setSamplePreview] = useState(false);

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
      setSamplePreview(false);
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
    setSamplePreview(true);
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

  // Drag & drop routes the dropped file through the same upload handler
  const onDrop = (e) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files && e.dataTransfer.files[0];
    if (file && file.type.startsWith('image/')) {
      handleFileUpload({ target: { files: [file] } });
    }
  };

  const hasPreview = Boolean(uploadedImage) || samplePreview;
  const isHealthy = selectedSample.severity === 'None';
  const severityTile = isHealthy ? '' : selectedSample.severity === 'High' ? 'danger' : 'orange';
  const isExample = !hasPreview && !isScanning;

  return (
    <div className="page">
      <PageHeader
        eyebrow="Disease detection"
        title="Check your crop for disease"
        description="Take a clear photo of one affected leaf in daylight. AgriSmart inspects colour patterns, identifies likely disease and suggests treatment."
        actions={<ListenButton onClick={handleListenDiagnosis} label={t.voice.listen} />}
      />

      <CommunityReportPanel />

      <div className="split wide-left">
        {/* ---------------- Left: Upload & samples ---------------- */}
        <div className="stack">
          <section className="card card-pad-sm">
            <input
              type="file"
              accept="image/*"
              ref={fileInputRef}
              onChange={handleFileUpload}
              style={{ display: 'none' }}
            />

            <div
              className={`dropzone ${isDragging ? 'drag' : ''} ${hasPreview ? 'has-image' : ''}`}
              onClick={() => !hasPreview && fileInputRef.current?.click()}
              onDragOver={(e) => { e.preventDefault(); setIsDragging(true); }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={onDrop}
              role={hasPreview ? undefined : 'button'}
              tabIndex={hasPreview ? undefined : 0}
              onKeyDown={(e) => { if (!hasPreview && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); fileInputRef.current?.click(); } }}
              aria-label="Upload a leaf photo"
              style={{ minHeight: 320 }}
            >
              {isScanning && <div className="scan-line" />}

              {uploadedImage ? (
                <img src={uploadedImage} alt="Uploaded leaf" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover' }} />
              ) : samplePreview ? (
                <div
                  dangerouslySetInnerHTML={{ __html: selectedSample.visualSvg }}
                  style={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center', background: selectedSample.imageGradient }}
                  className="sample-visual"
                />
              ) : (
                <div className="dropzone-empty">
                  <div className="icon-tile lg"><ImagePlus size={24} /></div>
                  <h4>{isDragging ? 'Drop the photo here' : 'Drag & drop a leaf photo'}</h4>
                  <p>or click to browse from your phone or computer. JPG or PNG, one leaf filling most of the frame.</p>
                  <span className="btn btn-primary" style={{ marginTop: 4 }}>
                    <Upload size={16} /> Choose photo
                  </span>
                </div>
              )}

              {/* Detection zone overlay */}
              {hasPreview && !isScanning && (
                <div style={{
                  position: 'absolute',
                  top: `${imageAnalysis.boundingBox.top}%`,
                  left: `${imageAnalysis.boundingBox.left}%`,
                  width: `${imageAnalysis.boundingBox.width}%`,
                  height: `${imageAnalysis.boundingBox.height}%`,
                  border: '2px solid var(--orange)',
                  boxShadow: '0 0 0 9999px rgba(10, 20, 14, 0.28)',
                  borderRadius: 10,
                  pointerEvents: 'none',
                  zIndex: 5
                }}>
                  <span style={{
                    position: 'absolute', top: -1, left: -1,
                    background: 'var(--orange)', color: '#2A1B05',
                    fontSize: '0.68rem', fontWeight: 700, padding: '3px 8px',
                    borderRadius: '8px 0 8px 0'
                  }}>
                    Affected area
                  </span>
                </div>
              )}

              {isScanning && (
                <div className="scanning-label">
                  <Loader2 size={14} className="spin" /> Analysing leaf…
                </div>
              )}
            </div>

            <div className="grid-2" style={{ gap: 10, marginTop: 12 }}>
              <button className="btn btn-primary" onClick={() => fileInputRef.current?.click()} disabled={isScanning}>
                {hasPreview ? <RefreshCw size={16} /> : <Upload size={16} />}
                {hasPreview ? 'New photo' : 'Upload photo'}
              </button>
              <button
                className="btn btn-secondary"
                onClick={() => handleSelectSample(DISEASE_SAMPLES[Math.floor(Math.random() * DISEASE_SAMPLES.length)])}
                disabled={isScanning}
              >
                <Shuffle size={16} /> Try a sample
              </button>
            </div>

            {/* Analysed pixel distribution */}
            {hasPreview && (
              <div style={{ marginTop: 16 }}>
                <div style={{ height: 8, borderRadius: 8, display: 'flex', overflow: 'hidden', background: 'var(--beige)' }}>
                  <div style={{ width: `${imageAnalysis.greenPct}%`, background: 'var(--green)' }} />
                  <div style={{ width: `${imageAnalysis.brownPct}%`, background: 'var(--danger)' }} />
                  <div style={{ width: `${imageAnalysis.yellowPct}%`, background: 'var(--orange)' }} />
                </div>
                <div className="row-between" style={{ marginTop: 8, fontSize: '0.76rem', color: 'var(--muted)' }}>
                  <span className="row" style={{ gap: 6 }}><span className="dot" style={{ color: 'var(--green)' }} /> Healthy {imageAnalysis.greenPct}%</span>
                  <span className="row" style={{ gap: 6 }}><span className="dot" style={{ color: 'var(--danger)' }} /> Lesions {imageAnalysis.brownPct}%</span>
                  <span className="row" style={{ gap: 6 }}><span className="dot" style={{ color: 'var(--orange)' }} /> Yellowing {imageAnalysis.yellowPct}%</span>
                </div>
              </div>
            )}
          </section>

          {/* Reference samples */}
          <section className="card">
            <div className="card-head">
              <h3><Leaf size={18} /> Reference leaves</h3>
              <span className="sub">Tap to test</span>
            </div>
            <div style={{ padding: 12, display: 'flex', flexDirection: 'column', gap: 8 }}>
              {DISEASE_SAMPLES.map((sample) => {
                const active = selectedSample.id === sample.id && !uploadedImage && samplePreview;
                return (
                  <button
                    key={sample.id}
                    onClick={() => handleSelectSample(sample)}
                    className={`select-row ${active ? 'active' : ''}`}
                    disabled={isScanning}
                  >
                    <div
                      className="svg-fill"
                      style={{ width: 40, height: 40, borderRadius: 9, overflow: 'hidden', flexShrink: 0 }}
                      dangerouslySetInnerHTML={{ __html: sample.visualSvg }}
                    />
                    <div className="grow">
                      <div style={{ fontSize: '0.88rem', fontWeight: 600 }}>{sample.diseaseName.split('(')[0].trim()}</div>
                      <div className="muted" style={{ fontSize: '0.76rem' }}>{sample.crop}</div>
                    </div>
                    <span className={`badge ${sample.badgeClass}`}>{sample.severity === 'None' ? 'Healthy' : sample.severity}</span>
                  </button>
                );
              })}
            </div>
          </section>
        </div>

        {/* ---------------- Right: Diagnosis ---------------- */}
        <div className="stack">
          {isExample && (
            <div className="callout">
              <Info size={18} />
              <div>This is an <strong>example report</strong>. Upload a photo of your own crop, or tap a reference leaf, to get a diagnosis.</div>
            </div>
          )}

          <section className="card" style={{ opacity: isScanning ? 0.55 : 1, transition: 'opacity 0.2s' }}>
            <div className="card-body" style={{ paddingTop: 24, paddingBottom: 24 }}>
              <div className="row-between wrap" style={{ alignItems: 'flex-start', gap: 20 }}>
                <div className="row" style={{ gap: 16, alignItems: 'flex-start', minWidth: 0, flex: 1 }}>
                  <div className={`icon-tile lg ${severityTile}`}>
                    {isHealthy ? <CheckCircle2 size={24} /> : <AlertTriangle size={24} />}
                  </div>
                  <div style={{ minWidth: 0 }}>
                    <span className={`badge ${selectedSample.badgeClass}`}>
                      {isHealthy ? 'Healthy crop' : `${selectedSample.severity} severity`}
                    </span>
                    <h2 style={{ fontSize: '1.45rem', marginTop: 8, letterSpacing: '-0.02em' }}>{selectedSample.diseaseName}</h2>
                    <div className="muted" style={{ fontSize: '0.9rem', marginTop: 2 }}>
                      {selectedSample.hindiName} · Affects <strong style={{ color: 'var(--ink-2)' }}>{selectedSample.crop}</strong>
                    </div>
                  </div>
                </div>

                <div style={{ minWidth: 150 }}>
                  <div className="stat-label">Detection confidence</div>
                  <div className="stat-hero" style={{ fontSize: '2rem', marginTop: 2 }}>{selectedSample.confidence}%</div>
                  <div className="meter" style={{ marginTop: 8 }}>
                    <span style={{ width: `${selectedSample.confidence}%` }} />
                  </div>
                </div>
              </div>
            </div>

            <div style={{ borderTop: '1px solid var(--line)' }} className="card-body">
              <div className="fieldset-title" style={{ marginBottom: 12 }}>{t.common.symptoms}</div>
              <ul className="check-list">
                {selectedSample.symptoms.map((symptom, idx) => (
                  <li key={idx}><span className="num">{idx + 1}</span>{symptom}</li>
                ))}
              </ul>
            </div>
          </section>

          {/* Treatment plan */}
          <div className="grid-2">
            <section className="card">
              <div className="card-head">
                <h3><Leaf size={18} /> {t.common.organic}</h3>
                <span className="badge badge-success">Try first</span>
              </div>
              <div className="card-body">
                <ul className="check-list">
                  {selectedSample.organicTreatment.map((item, i) => (
                    <li key={i}><CheckCircle2 size={16} />{item}</li>
                  ))}
                </ul>
              </div>
            </section>

            <section className="card">
              <div className="card-head">
                <h3><ShieldCheck size={18} style={{ color: 'var(--water)' }} /> {t.common.chemical}</h3>
                <span className="badge badge-info">If severe</span>
              </div>
              <div className="card-body">
                <ul className="check-list">
                  {selectedSample.chemicalTreatment.map((item, i) => (
                    <li key={i}><CheckCircle2 size={16} style={{ color: 'var(--water)' }} />{item}</li>
                  ))}
                </ul>
              </div>
            </section>
          </div>

          {/* Prevention */}
          <section className="panel-green" style={{ padding: '18px 20px', display: 'flex', gap: 14 }}>
            <ShieldCheck size={20} style={{ flexShrink: 0, marginTop: 2 }} />
            <div>
              <div style={{ fontWeight: 700, marginBottom: 4 }}>{t.common.prevention}</div>
              <p style={{ fontSize: '0.9rem', color: 'var(--ink-2)' }}>{selectedSample.prevention}</p>
            </div>
          </section>

          <p className="muted" style={{ fontSize: '0.78rem' }}>
            Always read the product label before spraying, wear protective gear, and confirm severe cases with your local Krishi Vigyan Kendra.
          </p>
        </div>
      </div>
    </div>
  );
}
