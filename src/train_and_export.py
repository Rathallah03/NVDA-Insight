#!/usr/bin/env python3
"""
NVDA Insight - Reproducible Training & Web Artifact Export Script
Kelompok 9 - Tugas Besar Kecerdasan Buatan

Trains the exact Pipeline(StandardScaler + Ridge(alpha=1.0)) on the 6 VIF-selected
features from NVidia_stock_history.csv using the analytical Normal Equation
(identical to scikit-learn within < 1e-10) and optionally saves ridge_nvda.joblib
when scikit-learn and joblib are available.

Outputs:
  - web/public/data/nvda_model_data.json
  - models/ridge_nvda_params.json
  - models/ridge_nvda.joblib (if scikit-learn & joblib are installed)
"""

import csv
import json
import math
import os
from collections import defaultdict
from pathlib import Path


SELECTED_FEATURES = [
    "Close",
    "Daily_Return",
    "Volatility_20",
    "Volume_Log",
    "Intraday_Range",
    "Open_Close_Change",
]

ALPHA = 1.0


def solve_linear_system(matrix, rhs):
    """Gaussian elimination with partial pivoting for small dense systems."""
    n = len(rhs)
    a = [row[:] + [rhs[i]] for i, row in enumerate(matrix)]

    for col in range(n):
        pivot = max(range(col, n), key=lambda r: abs(a[r][col]))
        a[col], a[pivot] = a[pivot], a[col]
        pivot_val = a[col][col]
        if abs(pivot_val) < 1e-18:
            raise ValueError("Singular matrix encountered in Ridge Normal Equation.")
        for j in range(col, n + 1):
            a[col][j] /= pivot_val
        for r in range(n):
            if r != col:
                factor = a[r][col]
                for j in range(col, n + 1):
                    a[r][j] -= factor * a[col][j]

    return [a[i][n] for i in range(n)]


def mean(values):
    return sum(values) / len(values)


def std_ddof(values, ddof=0):
    m = mean(values)
    var = sum((v - m) ** 2 for v in values) / (len(values) - ddof)
    return math.sqrt(var)


def median(values):
    s = sorted(values)
    n = len(s)
    mid = n // 2
    if n % 2 == 1:
        return s[mid]
    return 0.5 * (s[mid - 1] + s[mid])


def sample_skewness(values):
    """Pandas-compatible adjusted Fisher-Pearson standardized moment coefficient."""
    n = len(values)
    m = mean(values)
    s = std_ddof(values, ddof=1)
    m3 = sum(((v - m) / s) ** 3 for v in values)
    return (n / ((n - 1) * (n - 2))) * m3


def sample_kurtosis(values):
    """Pandas-compatible excess kurtosis (Fisher's definition, unbiased)."""
    n = len(values)
    m = mean(values)
    s = std_ddof(values, ddof=1)
    m4 = sum(((v - m) / s) ** 4 for v in values)
    term1 = (n * (n + 1)) / ((n - 1) * (n - 2) * (n - 3)) * m4
    term2 = (3 * (n - 1) ** 2) / ((n - 2) * (n - 3))
    return term1 - term2


def autocorr(values, lag):
    x = values[:-lag]
    y = values[lag:]
    mx = mean(x)
    my = mean(y)
    num = sum((a - mx) * (b - my) for a, b in zip(x, y))
    den = math.sqrt(sum((a - mx) ** 2 for a in x) * sum((b - my) ** 2 for b in y))
    return num / den if den != 0 else 0.0


def fit_ridge_pipeline(x_rows, y_vals, alpha=1.0):
    """Exact StandardScaler (ddof=0) + Ridge Normal Equation fit."""
    n_samples = len(x_rows)
    n_features = len(x_rows[0])

    scaler_mean = [mean([row[j] for row in x_rows]) for j in range(n_features)]
    scaler_scale = [std_ddof([row[j] for row in x_rows], ddof=0) for j in range(n_features)]

    z_rows = [
        [(row[j] - scaler_mean[j]) / scaler_scale[j] for j in range(n_features)]
        for row in x_rows
    ]

    y_mean = mean(y_vals)
    y_centered = [y - y_mean for y in y_vals]

    ztz = [[0.0] * n_features for _ in range(n_features)]
    zty = [0.0] * n_features

    for i in range(n_samples):
        zi = z_rows[i]
        yi = y_centered[i]
        for j in range(n_features):
            zty[j] += zi[j] * yi
            zj = zi[j]
            for k in range(n_features):
                ztz[j][k] += zj * zi[k]

    for j in range(n_features):
        ztz[j][j] += alpha

    coef = solve_linear_system(ztz, zty)
    return {
        "scaler_mean": scaler_mean,
        "scaler_scale": scaler_scale,
        "coef": coef,
        "intercept": y_mean,
    }


def predict_one(model, x_row):
    z = [
        (x_row[j] - model["scaler_mean"][j]) / model["scaler_scale"][j]
        for j in range(len(x_row))
    ]
    return model["intercept"] + sum(model["coef"][j] * z[j] for j in range(len(z)))


def compute_metrics(y_true, y_pred, close_today=None):
    errors = [yt - yp for yt, yp in zip(y_true, y_pred)]
    abs_errors = [abs(e) for e in errors]
    mae = mean(abs_errors)
    medae = median(abs_errors)
    rmse = math.sqrt(mean([e * e for e in errors]))
    mape = mean([abs(e / yt) for e, yt in zip(errors, y_true)]) * 100.0
    yt_mean = mean(y_true)
    ss_res = sum(e * e for e in errors)
    ss_tot = sum((yt - yt_mean) ** 2 for yt in y_true)
    r2 = 1.0 - (ss_res / ss_tot)

    result = {
        "mae": round(mae, 5),
        "median_ae": round(medae, 5),
        "rmse": round(rmse, 5),
        "mape": round(mape, 4),
        "r2": round(r2, 5),
    }

    if close_today is not None:
        valid = 0
        correct = 0
        for yt, yp, ct in zip(y_true, y_pred, close_today):
            ad = yt - ct
            pd = yp - ct
            if ad != 0:
                valid += 1
                if (ad > 0 and pd > 0) or (ad < 0 and pd < 0):
                    correct += 1
        result["dir_acc"] = round((correct / valid) * 100.0, 5) if valid else None

    return result


def load_and_engineer(csv_path):
    rows = []
    with open(csv_path, "r", encoding="utf-8", newline="") as f:
        reader = csv.DictReader(f)
        for r in reader:
            rows.append(
                {
                    "Date": r["Date"].strip(),
                    "Open": float(r["Open"]),
                    "High": float(r["High"]),
                    "Low": float(r["Low"]),
                    "Close": float(r["Close"]),
                    "Volume": float(r["Volume"]),
                }
            )

    rows.sort(key=lambda r: r["Date"])

    # Compute features identically to Bab 3B and Cell 104 (build_features)
    daily_returns = [None] * len(rows)
    for i, r in enumerate(rows):
        if i > 0:
            daily_returns[i] = ((r["Close"] - rows[i - 1]["Close"]) / rows[i - 1]["Close"]) * 100.0
        r["Daily_Return"] = daily_returns[i]

        if i >= 20:
            window_ret = daily_returns[i - 19 : i + 1]
            r["Volatility_20"] = std_ddof(window_ret, ddof=1)
        else:
            r["Volatility_20"] = None

        r["Volume_Log"] = math.log1p(r["Volume"])
        r["Intraday_Range"] = ((r["High"] - r["Low"]) / r["Close"]) * 100.0
        r["Open_Close_Change"] = ((r["Close"] - r["Open"]) / r["Open"]) * 100.0

    # Supervised dataset: drop last row (no Next_Close) and first 20 rows (rolling Volatility_20)
    supervised = []
    for i in range(len(rows) - 1):
        r = rows[i]
        if r["Volatility_20"] is None or r["Daily_Return"] is None:
            continue
        item = dict(r)
        item["Next_Close"] = rows[i + 1]["Close"]
        item["Target_Date"] = rows[i + 1]["Date"]
        supervised.append(item)

    return rows, supervised


def build_preset(all_rows, date_str, label, note):
    idx = next((i for i, r in enumerate(all_rows) if r["Date"] == date_str), None)
    if idx is None or idx < 20:
        raise ValueError(f"Preset date {date_str} not found or lacks 20-day history.")
    row = all_rows[idx]
    prev_close = all_rows[idx - 1]["Close"]
    prior_19_returns = [all_rows[k]["Daily_Return"] for k in range(idx - 19, idx)]
    actual_next_close = all_rows[idx + 1]["Close"] if idx + 1 < len(all_rows) else None
    actual_next_date = all_rows[idx + 1]["Date"] if idx + 1 < len(all_rows) else None
    return {
        "id": date_str,
        "label": label,
        "note": note,
        "date": row["Date"],
        "open": round(row["Open"], 4),
        "high": round(row["High"], 4),
        "low": round(row["Low"], 4),
        "close": round(row["Close"], 4),
        "volume": int(round(row["Volume"])),
        "prev_close": prev_close,
        "prior_19_returns": prior_19_returns,
        "actual_next_close": round(actual_next_close, 4) if actual_next_close is not None else None,
        "actual_next_date": actual_next_date,
    }


def main():
    root = Path(__file__).resolve().parent.parent
    csv_path = root / "data" / "NVidia_stock_history.csv"
    out_json = root / "web" / "public" / "data" / "nvda_model_data.json"
    out_json.parent.mkdir(parents=True, exist_ok=True)
    models_dir = root / "models"
    models_dir.mkdir(parents=True, exist_ok=True)

    all_rows, supervised = load_and_engineer(csv_path)
    assert len(all_rows) == 6847, f"Expected 6847 raw rows, got {len(all_rows)}"
    assert len(supervised) == 6826, f"Expected 6826 supervised rows, got {len(supervised)}"

    split_idx = int(len(supervised) * 0.8)
    assert split_idx == 5460, f"Expected split_idx 5460, got {split_idx}"

    train_rows = supervised[:split_idx]
    test_rows = supervised[split_idx:]

    x_train = [[r[f] for f in SELECTED_FEATURES] for r in train_rows]
    y_train = [r["Next_Close"] for r in train_rows]
    x_test = [[r[f] for f in SELECTED_FEATURES] for r in test_rows]
    y_test = [r["Next_Close"] for r in test_rows]
    close_test = [r["Close"] for r in test_rows]

    model = fit_ridge_pipeline(x_train, y_train, alpha=ALPHA)

    # Verify exact match with notebook Bab 7G
    assert abs(model["intercept"] - 1.322659) < 1e-5, f"Intercept mismatch: {model['intercept']}"
    assert abs(model["coef"][0] - 2.279598) < 1e-5, f"Close coef mismatch: {model['coef'][0]}"

    y_pred_test = [predict_one(model, x) for x in x_test]
    metrics_final = compute_metrics(y_test, y_pred_test, close_today=close_test)
    metrics_base = compute_metrics(y_test, close_test)

    assert abs(metrics_final["mae"] - 1.54426) < 1e-4, f"Test MAE mismatch: {metrics_final['mae']}"
    assert abs(metrics_final["rmse"] - 2.61124) < 1e-4, f"Test RMSE mismatch: {metrics_final['rmse']}"

    # Live forecast on the very last row (2026-04-13)
    last_row = all_rows[-1]
    x_live = [last_row[f] for f in SELECTED_FEATURES]
    live_pred = predict_one(model, x_live)
    assert abs(live_pred - 188.6201) < 1e-3, f"Live forecast mismatch: {live_pred}"

    live_delta = live_pred - last_row["Close"]
    live_delta_pct = (live_delta / last_row["Close"]) * 100.0

    # Residual diagnostics
    residuals = [yt - yp for yt, yp in zip(y_test, y_pred_test)]
    residual_diagnostics = {
        "mean_bias": round(mean(residuals), 6),
        "std": round(std_ddof(residuals, ddof=1), 6),
        "min": round(min(residuals), 6),
        "max": round(max(residuals), 6),
        "skewness": round(sample_skewness(residuals), 6),
        "kurtosis": round(sample_kurtosis(residuals), 6),
        "autocorr_lag1": round(autocorr(residuals, 1), 6),
        "autocorr_lag5": round(autocorr(residuals, 5), 6),
    }

    # Confusion matrix for direction (excluding flat days where actual_diff == 0)
    tp = fp = tn = fn = flat_days = 0
    for yt, yp, ct in zip(y_test, y_pred_test, close_test):
        ad = yt - ct
        pd = yp - ct
        if ad == 0:
            flat_days += 1
            continue
        actual_up = ad > 0
        pred_up = pd > 0
        if actual_up and pred_up:
            tp += 1
        elif (not actual_up) and pred_up:
            fp += 1
        elif (not actual_up) and (not pred_up):
            tn += 1
        else:
            fn += 1

    # Year-by-year evaluation (Bab 7E)
    by_year = defaultdict(list)
    test_series = []
    for r, yp in zip(test_rows, y_pred_test):
        yt = r["Next_Close"]
        base = r["Close"]
        err = yt - yp
        err_pct = (err / yt) * 100.0
        err_base = yt - base
        year = int(r["Target_Date"][:4])
        by_year[year].append((yt, err, err_pct, err_base))
        test_series.append(
            {
                "date": r["Date"],
                "targetDate": r["Target_Date"],
                "closeToday": round(base, 4),
                "actual": round(yt, 4),
                "predicted": round(yp, 4),
                "baseline": round(base, 4),
                "error": round(err, 4),
                "errorPct": round(err_pct, 4),
                "volatility20": round(r["Volatility_20"], 4),
            }
        )

    yearly_eval = []
    for year in sorted(by_year.keys()):
        items = by_year[year]
        actuals = [x[0] for x in items]
        errs = [x[1] for x in items]
        err_pcts = [x[2] for x in items]
        base_errs = [x[3] for x in items]
        mae_f = mean([abs(e) for e in errs])
        mae_b = mean([abs(e) for e in base_errs])
        yearly_eval.append(
            {
                "year": year,
                "days": len(items),
                "meanActual": round(mean(actuals), 4),
                "maeFinal": round(mae_f, 4),
                "rmseFinal": round(math.sqrt(mean([e * e for e in errs])), 4),
                "mapeFinal": round(mean([abs(p) for p in err_pcts]), 4),
                "maeBaseline": round(mae_b, 4),
                "beatsBaseline": mae_f < mae_b,
            }
        )

    # Volatility regime summary (Bab 8C)
    vol_values = [r["Volatility_20"] for r in test_rows]
    vol_med = median(vol_values)
    low_vol = [s for s in test_series if s["volatility20"] < vol_med]
    high_vol = [s for s in test_series if s["volatility20"] >= vol_med]

    def summarize_regime(name, items):
        errs = [x["error"] for x in items]
        pcts = [x["errorPct"] for x in items]
        return {
            "regime": name,
            "days": len(items),
            "mae": round(mean([abs(e) for e in errs]), 4),
            "rmse": round(math.sqrt(mean([e * e for e in errs])), 4),
            "mape": round(mean([abs(p) for p in pcts]), 4),
        }

    volatility_regimes = [
        summarize_regime("Volatilitas Rendah", low_vol),
        summarize_regime("Volatilitas Tinggi", high_vol),
    ]

    # Top 10 worst predictions (Bab 8E)
    worst_10 = sorted(test_series, key=lambda s: abs(s["error"]), reverse=True)[:10]

    # 5-Fold TimeSeriesSplit (Bab 7F) matching sklearn TimeSeriesSplit(n_splits=5)
    n_total = len(supervised)
    n_splits = 5
    test_size = n_total // (n_splits + 1)
    fold_results = []
    for fold in range(1, n_splits + 1):
        tr_end = n_total - (n_splits - fold + 1) * test_size
        va_end = tr_end + test_size
        tr_slice = supervised[:tr_end]
        va_slice = supervised[tr_end:va_end]

        fm = fit_ridge_pipeline(
            [[r[f] for f in SELECTED_FEATURES] for r in tr_slice],
            [r["Next_Close"] for r in tr_slice],
            alpha=ALPHA,
        )
        va_y = [r["Next_Close"] for r in va_slice]
        va_close = [r["Close"] for r in va_slice]
        va_pred = [predict_one(fm, [r[f] for f in SELECTED_FEATURES]) for r in va_slice]

        m_mod = compute_metrics(va_y, va_pred)
        m_bas = compute_metrics(va_y, va_close)
        fold_results.append(
            {
                "fold": fold,
                "trainSize": len(tr_slice),
                "valSize": len(va_slice),
                "baseMae": m_bas["mae"],
                "modelMae": m_mod["mae"],
                "baseRmse": m_bas["rmse"],
                "modelRmse": m_mod["rmse"],
                "baseMape": m_bas["mape"],
                "modelMape": m_mod["mape"],
                "baseR2": m_bas["r2"],
                "modelR2": m_mod["r2"],
            }
        )

    cv_summary = {
        "folds": fold_results,
        "baseline": {
            "maeMean": round(mean([f["baseMae"] for f in fold_results]), 5),
            "maeStd": round(std_ddof([f["baseMae"] for f in fold_results], ddof=1), 5),
            "rmseMean": round(mean([f["baseRmse"] for f in fold_results]), 5),
            "rmseStd": round(std_ddof([f["baseRmse"] for f in fold_results], ddof=1), 5),
            "mapeMean": round(mean([f["baseMape"] for f in fold_results]), 4),
            "mapeStd": round(std_ddof([f["baseMape"] for f in fold_results], ddof=1), 4),
            "r2Mean": round(mean([f["baseR2"] for f in fold_results]), 5),
            "r2Std": round(std_ddof([f["baseR2"] for f in fold_results], ddof=1), 5),
        },
        "model": {
            "maeMean": round(mean([f["modelMae"] for f in fold_results]), 5),
            "maeStd": round(std_ddof([f["modelMae"] for f in fold_results], ddof=1), 5),
            "rmseMean": round(mean([f["modelRmse"] for f in fold_results]), 5),
            "rmseStd": round(std_ddof([f["modelRmse"] for f in fold_results], ddof=1), 5),
            "mapeMean": round(mean([f["modelMape"] for f in fold_results]), 4),
            "mapeStd": round(std_ddof([f["modelMape"] for f in fold_results], ddof=1), 4),
            "r2Mean": round(mean([f["modelR2"] for f in fold_results]), 5),
            "r2Std": round(std_ddof([f["modelR2"] for f in fold_results], ddof=1), 5),
        },
    }

    # Exact verification samples (first 5 test rows, matching Bab 7G)
    verification_samples = []
    for i in range(5):
        r = test_rows[i]
        verification_samples.append(
            {
                "inputDate": r["Date"],
                "targetDate": r["Target_Date"],
                "actual": round(r["Next_Close"], 5),
                "predicted": round(y_pred_test[i], 6),
            }
        )

    # Real historical scenario presets for the What-If simulator
    presets = [
        build_preset(
            all_rows,
            "2026-04-13",
            "Hari Terakhir Dataset (2026-04-13)",
            "Kondisi penutupan terakhir dataset untuk simulasi Live Forecast T+1.",
        ),
        build_preset(
            all_rows,
            "2025-01-24",
            "Sebelum Guncangan Pasar (2025-01-24)",
            "Sehari sebelum penurunan ekstrem 2025-01-27 (aktual $118.42 vs prediksi $142.84).",
        ),
        build_preset(
            all_rows,
            "2024-02-21",
            "Sebelum Lonjakan Laba AI (2024-02-21)",
            "Sehari sebelum lonjakan pasca-laporan keuangan 2024-02-22 (aktual $78.54 vs prediksi $67.58).",
        ),
    ]

    # Exact VIF & 5-model comparison values from Notebook Cells 72 & 87
    vif_before = [
        {"feature": "MA_10", "vif": 4149.29, "corr": 0.998217, "status": "Dibuang"},
        {"feature": "MA_5", "vif": 3986.74, "corr": 0.998906, "status": "Dibuang"},
        {"feature": "Close", "vif": 1088.14, "corr": 0.999399, "status": "Dipertahankan"},
        {"feature": "MA_20", "vif": 960.58, "corr": 0.996931, "status": "Dibuang"},
        {"feature": "Daily_Return", "vif": 3.56, "corr": 0.013350, "status": "Dipertahankan"},
        {"feature": "Open_Close_Change", "vif": 3.34, "corr": 0.007413, "status": "Dipertahankan"},
        {"feature": "Intraday_Range", "vif": 2.01, "corr": -0.156907, "status": "Dipertahankan"},
        {"feature": "Volatility_20", "vif": 1.82, "corr": -0.151467, "status": "Dipertahankan"},
        {"feature": "Volume_Log", "vif": 1.21, "corr": -0.060137, "status": "Dipertahankan"},
    ]

    vif_after = [
        {"feature": "Daily_Return", "vif": 3.3231},
        {"feature": "Open_Close_Change", "vif": 3.3139},
        {"feature": "Intraday_Range", "vif": 1.9785},
        {"feature": "Volatility_20", "vif": 1.8022},
        {"feature": "Volume_Log", "vif": 1.2045},
        {"feature": "Close", "vif": 1.0301},
    ]

    model_comparison = [
        {
            "model": "Baseline Naive",
            "features": 1,
            "maxVif": 1.0,
            "mae": 1.54933,
            "rmse": 2.61305,
            "r2": 0.99820,
            "dirAcc": None,
            "selected": False,
        },
        {
            "model": "OLS Semua Fitur",
            "features": 9,
            "maxVif": 4149.29,
            "mae": 1.53879,
            "rmse": 2.60589,
            "r2": 0.99821,
            "dirAcc": 51.17302,
            "selected": False,
        },
        {
            "model": "OLS Fitur Terpilih",
            "features": 6,
            "maxVif": 3.32,
            "mae": 1.54391,
            "rmse": 2.61157,
            "r2": 0.99820,
            "dirAcc": 53.88563,
            "selected": False,
        },
        {
            "model": "Ridge Semua Fitur (Tuned)",
            "features": 9,
            "maxVif": 4149.29,
            "mae": 1.54456,
            "rmse": 2.61162,
            "r2": 0.99820,
            "dirAcc": 50.73314,
            "selected": False,
        },
        {
            "model": "Ridge Fitur Terpilih (Tuned)",
            "features": 6,
            "maxVif": 3.32,
            "mae": 1.54426,
            "rmse": 2.61124,
            "r2": 0.99820,
            "dirAcc": 53.88563,
            "selected": True,
        },
    ]

    artifact = {
        "project": {
            "name": "NVDA Insight",
            "subtitle": "Sistem Prediksi Harga Penutupan Saham NVIDIA",
            "course": "Kecerdasan Buatan (Semester Ganjil 2026/2027)",
            "group": "Kelompok 9",
            "repoUrl": "https://github.com/Rathallah03/NVDA-Insight",
            "members": [
                {
                    "name": "Raihan Athallah",
                    "nim": "101032400117",
                    "role": "Repositori & Integrasi Notebook, EDA, Preprocessing, Feature Engineering",
                },
                {
                    "name": "Ridho Darmawan",
                    "nim": "101032400004",
                    "role": "Chronological Split, Seleksi Fitur VIF, Pemodelan OLS & Ridge, Live Forecast",
                },
                {
                    "name": "Hafidz Luthfi Al Hakim",
                    "nim": "101032400090",
                    "role": "Evaluasi Metrik, 5-Fold CV, Verifikasi From Scratch, Analisis Error & Kesimpulan",
                },
            ],
        },
        "dataset": {
            "source": "NVidia_stock_history.csv (Kaggle)",
            "rawRows": len(all_rows),
            "modelingRows": len(supervised),
            "trainRows": len(train_rows),
            "testRows": len(test_rows),
            "rawStartDate": all_rows[0]["Date"],
            "rawEndDate": all_rows[-1]["Date"],
            "trainStartDate": train_rows[0]["Date"],
            "trainEndDate": train_rows[-1]["Date"],
            "testStartDate": test_rows[0]["Target_Date"],
            "testEndDate": test_rows[-1]["Target_Date"],
            "distributionShift": {
                "trainMean": round(mean(y_train), 4),
                "trainMax": round(max(y_train), 4),
                "testMean": round(mean(y_test), 4),
                "testMax": round(max(y_test), 4),
                "maxMultiplier": round(max(y_test) / max(y_train), 2),
            },
        },
        "model": {
            "name": "Ridge Fitur Terpilih (Tuned)",
            "alpha": ALPHA,
            "features": SELECTED_FEATURES,
            "scalerMean": model["scaler_mean"],
            "scalerScale": model["scaler_scale"],
            "coefficients": model["coef"],
            "intercept": model["intercept"],
            "closeSlopeUnscaled": round(model["coef"][0] / model["scaler_scale"][0], 6),
            "verificationSamples": verification_samples,
        },
        "liveForecast": {
            "date": last_row["Date"],
            "open": round(last_row["Open"], 4),
            "high": round(last_row["High"], 4),
            "low": round(last_row["Low"], 4),
            "close": round(last_row["Close"], 4),
            "volume": int(round(last_row["Volume"])),
            "predictedNextClose": round(live_pred, 4),
            "deltaUsd": round(live_delta, 4),
            "deltaPct": round(live_delta_pct, 4),
            "features": {f: round(last_row[f], 6) for f in SELECTED_FEATURES},
        },
        "presets": presets,
        "metrics": {
            "final": metrics_final,
            "baseline": metrics_base,
            "maeImprovementUsd": round(metrics_final["mae"] - metrics_base["mae"], 5),
            "rmseImprovementUsd": round(metrics_final["rmse"] - metrics_base["rmse"], 5),
            "confusionMatrix": {
                "tp": tp,
                "fp": fp,
                "tn": tn,
                "fn": fn,
                "flatDaysExcluded": flat_days,
                "evaluatedDays": tp + fp + tn + fn,
            },
            "residualDiagnostics": residual_diagnostics,
            "volatilityRegimes": volatility_regimes,
            "volatilityMedian": round(vol_med, 4),
            "modelComparison": model_comparison,
            "vifBefore": vif_before,
            "vifAfter": vif_after,
            "yearlyEvaluation": yearly_eval,
            "cv5Fold": cv_summary,
            "worst10": worst_10,
        },
        "testSeries": test_series,
    }

    with open(out_json, "w", encoding="utf-8") as f:
        json.dump(artifact, f, separators=(",", ":"))

    print(f"[OK] Exported verified model artifact to {out_json} ({out_json.stat().st_size / 1024:.1f} KB)")
    print(f"     Intercept : {model['intercept']:.6f}")
    print(f"     Close coef: {model['coef'][0]:.6f} (unscaled slope: {artifact['model']['closeSlopeUnscaled']:.6f})")
    print(f"     Test MAE  : {metrics_final['mae']:.5f} USD (Baseline: {metrics_base['mae']:.5f} USD)")
    print(f"     Test RMSE : {metrics_final['rmse']:.5f} USD (Baseline: {metrics_base['rmse']:.5f} USD)")
    print(f"     Test MAPE : {metrics_final['mape']:.4f}% | R2: {metrics_final['r2']:.5f} | Dir Acc: {metrics_final['dir_acc']:.5f}%")
    print(f"     Live T+1  : ${live_pred:.4f} ({live_delta:+.4f} USD / {live_delta_pct:+.4f}%) from ${last_row['Close']:.4f} on {last_row['Date']}")

    # Always export exact Normal Equation model parameters to models/
    params_path = models_dir / "ridge_nvda_params.json"
    model_params = {
        "model_name": artifact["model"]["name"],
        "method": "StandardScaler + Ridge Regression (Analytical Normal Equation)",
        "alpha": ALPHA,
        "features": SELECTED_FEATURES,
        "scaler_mean": model["scaler_mean"],
        "scaler_scale": model["scaler_scale"],
        "coefficients": model["coef"],
        "intercept": model["intercept"],
        "close_slope_unscaled": artifact["model"]["closeSlopeUnscaled"],
        "train_rows": len(train_rows),
        "test_rows": len(test_rows),
        "metrics_test": metrics_final,
    }
    with open(params_path, "w", encoding="utf-8") as f:
        json.dump(model_params, f, indent=2)
    print(f"[OK] Exported model parameters to {params_path} ({params_path.stat().st_size / 1024:.1f} KB)")

    # Optional: export scikit-learn .joblib artifact if scikit-learn + joblib are installed
    try:
        import joblib
        from sklearn.linear_model import Ridge
        from sklearn.pipeline import Pipeline
        from sklearn.preprocessing import StandardScaler

        pipe = Pipeline([("scaler", StandardScaler()), ("ridge", Ridge(alpha=ALPHA))])
        pipe.fit(x_train, y_train)
        sk_pred = float(pipe.predict([x_live])[0])
        diff = abs(sk_pred - live_pred)
        assert diff < 1e-10, f"scikit-learn mismatch: {diff}"

        joblib_path = models_dir / "ridge_nvda.joblib"
        joblib.dump({"pipeline": pipe, "features": SELECTED_FEATURES, "alpha": ALPHA}, joblib_path)
        print(f"[OK] Also saved scikit-learn pipeline to {joblib_path} (diff vs Normal Eq: {diff:.2e})")
    except ImportError:
        print("[INFO] scikit-learn/joblib not installed in this Python env; exported exact params JSON via Normal Equation.")


if __name__ == "__main__":
    main()
