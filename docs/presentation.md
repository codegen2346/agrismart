# Presentation Notes

All numbers here come from `docs/model_report.md` and the test runs. Don't claim more than this in front of a jury.

## 1. How it works (simple)

You tell AgriSmart where your farm is, your soil type, the season and how much water you have. If you have a soil test, you can add N, P, K and pH.

1. AgriSmart looks up **10 years of real weather history** for your location.
2. An **AI model** suggests which crops match your soil and climate pattern.
3. **Agricultural rules** from FAO and Indian crop calendars remove any crop that can't work on your farm (wrong season, too little water, wrong pH).
4. The crops that remain are **ranked**, and each one tells you **why** it was chosen, what the **risks** are and **what to do next**. You can hear it in Telugu.

## 2. 30-second pitch

> Farmers in India often choose crops by habit, not by data. AgriSmart's crop advisor combines a machine-learning model with FAO crop-climate rules and 10 years of satellite-era weather data for the farmer's exact location. It never recommends a crop that fails a basic agricultural check, even if the AI likes it. Every suggestion comes with plain-language reasons, risks and next steps, in English or Telugu, by voice, on a basic phone screen. It's decision support, honest about its uncertainty, and built to be validated with agriculture officers.

## 3. Two-minute technical talk

- **Problem with the old version:** a fixed score that started at 100, never dropped below 45%, ignored rainfall and used made-up soil values.
- **Layer 1 (ML):** five algorithms compared on the public Crop Recommendation Dataset (2,200 rows, 22 crops) with grid search and a 70/15/15 stratified split. Random Forest won: validation macro-F1 0.991, test accuracy 0.997, top-3 1.0.
- **Layer 2 (rules):** 30 crops with FAO EcoCrop temperature, rainfall and pH ranges, NCERT season calendars, FAO crop water needs, and elevation limits for coffee and apple. Mandatory failures exclude a crop.
- **Layer 3 (ranking):** configurable weights (ML 0.4, climate 0.2, water 0.2, season 0.1, soil 0.1, economics 0.1), renormalised when data is missing and fully disclosed per crop.
- **Climate:** Open-Meteo ERA5, ten years of daily data turned into season normals, cached, with labelled fallback.
- **Safety:** an out-of-range guard, units checks (Soil Health Card kg/ha values are never fed to the model), hash-verified model files, strict validation.
- **Tests:** 55 backend, 22 frontend and 14 end-to-end tests passing, including a 360 px mobile layout check.

## 4. Live demo flow

1. Log in as the demo farmer and open **Crop Recommendation**. (Shortcut: **Try a sample farm** fills steps 2–3 with labelled example values and runs them.)
2. Search "Srikakulam" and pick it. The climate panel fills in: season temperature about 28 °C, season rainfall about 1,190 mm, source ERA5 2016–2025.
3. Choose **Advanced**: clay loam, Kharif, partial borewell, N 90, P 42, K 43, pH 6.5. Press **Find Suitable Crops**. Rice is #1 (about 83); open **View details** and show the reasons and the score breakdown.
4. Press **Compare** on two crops to show the charts.
5. Switch the header language to **తెలుగు** and press **Listen**.
6. Change the season to **Zaid**. The top crops become watermelon and muskmelon (verified live: 63.6 and 62.3), and jute appears under "AI favoured but failed essential checks: not normally grown in Zaid".
7. Set irrigation to **None** and water to **Low**. Rice *stays* #1 for Srikakulam kharif, because the 10-year kharif rainfall (about 1,190 mm) covers its water need; rainfed kharif paddy is normal there. To show water exclusion, tick "Enter climate values manually" and set annual rainfall 500 mm and season rainfall 250 mm: rice, banana, sugarcane and cotton become "Not suitable" with water reasons.
8. Enter N = 400. The UI warns that the value is outside the AI range and the result switches to "Agricultural rules only" (ML status `out_of_distribution`).

## 5. Likely jury questions

| Question | Accurate answer |
|---|---|
| How accurate is it? | 99.7% on a held-out test split **of the dataset**. That measures separability of a dataset that appears synthetic; we have **no field accuracy figure yet**. |
| Is the data real? | The public dataset shows strong signs of synthetic generation (uniform ranges, exactly 100 rows per crop). That's why we added independent FAO rules and real ERA5 climate, and why certainty is capped at "medium". |
| Why Random Forest? | It had the best validation macro-F1 and cross-validation accuracy. It's fast (under 30 ms), handles non-linear ranges, and permutation importance explains it. XGBoost was close; Logistic Regression had better calibration. Both are documented. |
| What if the AI is wrong? | Mandatory agronomic rules veto it, the AI is only 40% of the score, and out-of-range inputs switch the AI off. |
| Can I use my Soil Health Card? | Yes. OCR reads it and you confirm every value. Card N/P/K are in kg/ha, a different scale from the training data, so the AI isn't used for those; pH and soil rules are. |
| Does it predict profit? | Not automatically, because we have no verified yield or cost data. You enter your own numbers and get low/expected/high scenarios, with MSP as an optional official reference. |
| Does it work offline? | It needs the backend. If the weather service is down it uses labelled cached data or manual entry; it never invents weather. |
| Is Telugu reviewed? | It was drafted for the module and needs native-speaker review. |
| Is it deployed? | No. Deployment configs for Vercel, Render and Neon are prepared, not deployed. |

## 6. Why Random Forest

It had the best validation macro-F1 (0.9909) and the best 5-fold CV accuracy (0.9955 ± 0.0033). It needs no feature scaling, is robust to the dataset's box-shaped class regions, and offers permutation-importance explanations. Calibration was tested and rejected because it worsened log-loss.

## 7. How this differs from a rule-only app

- **Old app:** fixed point deductions, no data provenance, no exclusions, no uncertainty.
- **New module:** combines a data-driven model with independently sourced rules, real location climate and transparent weighting. It can return "no suitable crop", every statement is traceable to a source or model output, and it is honest about missing data.

## 8. Dataset and limitations

2,200 rows, 22 crops, undocumented N/P/K units and rainfall period, no location or time, and likely synthetic. There is no field validation. EcoCrop ranges are global. Andhra Pradesh sowing calendars need ANGRAU review. Economics depends on farmer inputs.

## 9. Showing that inputs change the result

Use the season (Kharif → Zaid), irrigation (Partial → None) and N (90 → 400) steps from the demo above. Each change produces a visible, explained change in the ranking.

## 10. Scaling and validation path

1. Partner with a KVK or ANGRAU to log recommendations against actual outcomes, using the history table's selected crop and feedback fields.
2. Retrain on georeferenced district data (DES or ICRISAT district-level crop statistics plus Soil Health Card aggregates).
3. Validate ranking weights against those outcomes.
4. Add AGMARKNET prices and CACP costs.
5. Add real authentication and PostgreSQL.

The FastAPI backend is stateless apart from its cache and database, so it scales horizontally.
