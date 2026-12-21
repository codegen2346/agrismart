# Model Report

Generated from `ml/reports/model_comparison.json` and `ml/reports/evaluation_metrics.json` (training run of 2026-12-21, seed 42). Re-run with `.venv\Scripts\python ml\train.py`.

> **Read this first.** These are *dataset classification* metrics on a held-out split of a dataset that is very likely synthetic (`docs/dataset_report.md` §2.2). They measure how well a model separates the dataset's per-crop value ranges. **They are not a measure of real-world agronomic accuracy**, and no field validation has been done.

## Pipeline

1. Load and validate the schema, types and plausible bounds; clean (0 missing, 0 duplicates).
2. Split 70 / 15 / 15 with stratification: train 1,540, validation 330, test 330. There are no location or time columns, so grouped or temporal evaluation is **not possible**.
3. For each algorithm, run `GridSearchCV` (5-fold stratified, macro-F1) on the **training set only**. Scalers sit inside the pipeline, so they are fitted only on training folds.
4. Select a model on the validation set: the highest macro-F1, with ties (≤ 0.005) broken by lowest log-loss and then by size.
5. Calibration check: wrap the chosen model in `CalibratedClassifierCV(sigmoid)` and keep it only if validation log-loss improves.
6. Evaluate once on the untouched test set, plus permutation importance, noise robustness and out-of-range probes.
7. Export `crop_model.joblib` and `crop_model_no_rainfall.joblib` with SHA-256 hashes in `model_metadata.json`.

## Model comparison (validation set unless stated)

| Model | Best params | 5-fold CV acc (train) | Train acc | Val acc | Val macro-F1 | Val top-3 | Val log-loss | Val ECE | Size | Latency* |
|---|---|---|---|---|---|---|---|---|---|---|
| Logistic Regression | C=100 | 0.9792 ± 0.0060 | 0.9896 | 0.9818 | 0.9818 | 1.0000 | **0.0417** | 0.0207 | 2.5 KB | 0.8 ms |
| Decision Tree | depth 16, leaf 1 | 0.9838 ± 0.0109 | 1.0000 | 0.9758 | 0.9755 | 0.9788 | 0.6698 | 0.0242 | 3.2 KB | 0.6 ms |
| **Random Forest** | 100 trees, no depth limit | **0.9955 ± 0.0033** | 1.0000 | **0.9909** | **0.9909** | 1.0000 | 0.0674 | 0.0465 | 477 KB | 30 ms |
| KNN | k=3, uniform | 0.9669 ± 0.0095 | 0.9864 | 0.9818 | 0.9817 | 1.0000 | 0.1262 | 0.0141 | 127 KB | 2.9 ms |
| XGBoost | 200 trees, depth 3, lr 0.2 | 0.9916 ± 0.0033 | 1.0000 | 0.9848 | 0.9848 | 1.0000 | 0.0564 | **0.0070** | 290 KB | 4.9 ms |

\*Single-row latency measured during training with `n_jobs=-1` (thread start-up dominates). The API sets `n_jobs=1` at load time.

**Overfitting indicators:** the train/validation accuracy gap is small for all models (0.0045–0.0242). The Decision Tree has the largest gap and the worst log-loss.

## Selected model: Random Forest

- **Why:** best validation macro-F1 (0.9909) and best cross-validation accuracy. Its lead over XGBoost (0.0061) is above the 0.005 tie threshold.
- **Trade-offs accepted:** XGBoost and Logistic Regression have better-calibrated probabilities (lower log-loss and ECE), and LR is about 200× smaller. Random Forest is still fast enough (under 30 ms) and small enough (under 0.5 MB), and its probabilities are only one input to the final score, never shown as "confidence".
- **Calibration:** sigmoid calibration made validation log-loss *worse* (0.067 → 0.463; ECE 0.046 → 0.321), so **no calibration is applied** (`calibrated: false` in the metadata).

## Test-set results (330 rows, used once)

| Metric | Primary (7 features) | Fallback (no rainfall) |
|---|---|---|
| Accuracy | 0.9970 | 0.9758 |
| Precision (macro) | 0.9972 | 0.9781 |
| Recall (macro) | 0.9970 | 0.9758 |
| F1 (macro) | 0.9970 | 0.9758 |
| F1 (weighted) | 0.9970 | 0.9758 |
| Top-3 accuracy | 1.0000 | 0.9970 |
| Log-loss | 0.0550 | 0.2006 |
| Multiclass Brier | 0.0150 | 0.0551 |
| Top-label ECE | 0.0453 | 0.0662 |

- **Per-crop:** F1 is 1.0 for 20 crops. The exceptions are rice (0.966) and jute (0.968), which overlap in the dataset. The confusion matrix is in `ml/reports/confusion_matrix.png`.
- **The fallback model** (same algorithm, rainfall removed) is used only when rainfall is unknown, and the response says so (`ML_NO_RAINFALL`).

## Explainability

Global permutation importance on the test set (drop in macro-F1), from `ml/reports/feature_importance.png`:

| humidity | N | rainfall | P | K | pH | temperature |
|---|---|---|---|---|---|---|
| 0.305 | 0.233 | 0.214 | 0.164 | 0.138 | **0.009** | **0.004** |

**The model barely uses temperature or pH.** So AgriSmart never says "the AI checked your temperature". Temperature and pH suitability come from the separate FAO EcoCrop rules.

Per-recommendation explanations come from the model itself (occlusion). For each feature, the value is replaced by the middle of its training range and the change in the crop's probability is reported, together with whether the farmer's value lies inside that crop's training range.

## Robustness and out-of-distribution behaviour

| Gaussian noise added (× feature std) | Accuracy | Top-3 |
|---|---|---|
| 0.05 | 0.994 | 0.997 |
| 0.10 | 0.964 | 0.994 |
| 0.25 | 0.803 | 0.958 |

Measurement error of the size typical in field soil tests degrades predictions noticeably.

Probes far outside the training data (N=400, 48 °C, 1,100 mm rainfall, pH 3.0) all still return a crop (banana) with a maximum probability of about 0.26–0.30. A classifier always answers, so the API applies an explicit **out-of-distribution guard**: inputs more than 5% of the span outside the training range disable the ML layer and the response explains why.

## Known limitations

- The data is likely synthetic, has no geography or time, and its N/P/K and rainfall units are undocumented (see the dataset report).
- It covers 22 crops only. Accuracy figures **do not transfer to real farms** without field validation, for example against KVK trial records or farmer outcome data.
- Model probabilities are peaky: a crop that isn't the model's favourite usually gets about 0%. The final ranking therefore also depends heavily on the rule scores.
