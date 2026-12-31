<div align="center">

![NVDA Insight Banner](assets/nvda_insight_banner.png)

# NVDA Insight — Sistem Prediksi Harga Penutupan Saham NVIDIA

**Tugas Besar Kecerdasan Buatan · Kelompok 9 (Semester Ganjil 2026/2027)**

Prediksi harga penutupan hari perdagangan berikutnya (`Next_Close`) saham **NVIDIA Corporation (NVDA)** menggunakan **Ridge Regression (`α = 1.0`)**, seleksi fitur berbasis **VIF**, validasi deret waktu kronologis (*no data leakage*), verifikasi manual & analitik, serta dasbor web interaktif.

![Python](https://img.shields.io/badge/Python-3.x-3776AB?logo=python&logoColor=white)
![scikit-learn](https://img.shields.io/badge/Model-Ridge_Regression-F7931E?logo=scikitlearn&logoColor=white)
![React](https://img.shields.io/badge/Web-React_19_+_TypeScript-61DAFB?logo=react&logoColor=black)
![Vite](https://img.shields.io/badge/Build-Vite_6-646CFF?logo=vite&logoColor=white)
[![Open In Colab](https://colab.research.google.com/assets/colab-badge.svg)](https://colab.research.google.com/drive/1-XlH0-coALdLn86_c73dOEAiJqozWLP-)
[![Live Demo](https://img.shields.io/badge/Live_Demo-nvda--insight.vercel.app-000000?logo=vercel&logoColor=white)](https://nvda-insight.vercel.app)

</div>

> **Disclaimer:** Proyek ini dibuat untuk tujuan akademik dan pendukung analisis (*decision support*) guna mempelajari penerapan serta keterbatasan model regresi linear pada data pasar saham—**bukan** rekomendasi investasi atau transaksi finansial.

---

## Anggota Kelompok 9

| Nama | NIM | Peran Utama |
|---|---|---|
| **Raihan Athallah** | `101032400117` | Repositori & integrasi notebook, EDA, preprocessing, feature engineering, skrip ekspor (`src/train_and_export.py`), dasbor web (`web/`), dan validasi Kasus Uji 1 |
| **Ridho Darmawan** | `101032400004` | Split kronologis 80/20, seleksi fitur VIF, pemodelan OLS & Ridge, tuning `α`, prediksi live T+1, dan validasi Kasus Uji 2 |
| **Hafidz Luthfi Al Hakim** | `101032400090` | Evaluasi metrik, diagnostik residual, 5-Fold TimeSeriesSplit, verifikasi analitik *from scratch* vs scikit-learn, analisis error & kesimpulan |

---

## Ringkasan Proyek & Alur Metodologi

```mermaid
flowchart LR
    A["Data Mentah (OHLCV)<br/>6.847 baris (1999–2026)"] --> B["Preprocessing &<br/>Feature Engineering<br/>6.826 baris, 9 kandidat fitur"]
    B --> C["Chronological Split<br/>80% Train (5.460) / 20% Test (1.366)"]
    C --> D["Seleksi Fitur VIF ≤ 10<br/>(Fit di Train Saja)<br/>6 fitur terpilih (VIF ≤ 3.32)"]
    D --> E["Pipeline StandardScaler<br/>+ Ridge (α = 1.0)"]
    E --> F["Evaluasi Test, Residual,<br/>5-Fold CV & Validasi Manual"]
    E --> G["Web Dashboard<br/>Live Forecast T+1 & What-If"]
```

### Dataset
- **Sumber:** [NVidia - Stock Data - Latest and Updated (Kaggle)](https://www.kaggle.com/datasets/kalilurrahman/nvidia-stock-data-latest-and-updated), disimpan lokal di [`data/NVidia_stock_history.csv`](data/NVidia_stock_history.csv).
- **Rentang waktu:** `1999-01-22` s.d. `2026-04-13` (`6.847` observasi harian, 0 nilai kosong, 0 duplikat).
- **Data pemodelan:** `6.826` baris setelah menghapus 20 baris awal (rolling window `Volatility_20`) dan 1 baris terakhir (tidak memiliki `Next_Close`).
- **Pembagian kronologis (`shuffle=False`):**
  - **Train (80%):** `5.460` baris (`1999-02-22` s.d. `2020-10-29`) — mean `1.3227 USD`, max `14.3465 USD`
  - **Test (20%):** `1.366` baris (target `2020-11-02` s.d. `2026-04-13`) — mean `71.4289 USD`, max `207.0400 USD` (**14.43×** batas atas data latih)

### Fitur Terpilih (Seleksi VIF Iteratif)
Empat fitur berbasis harga awal mengalami multikolinearitas ekstrem (`MA_10` = `4149.29`, `MA_5` = `3986.74`, `Close` = `1088.14`, `MA_20` = `960.58`). Eliminasi iteratif membuang fitur dengan `VIF > 10` yang memiliki korelasi absolut terkecil terhadap `y_train` (`MA_20`, `MA_10`, `MA_5`), sehingga diperoleh **6 fitur terpilih** dengan seluruh `VIF ≤ 3.32`:

| Fitur | Keterangan | Koefisien Terstandarisasi |
|---|---|---:|
| `Close` | Harga penutupan hari `t` | `+2.279598` |
| `Daily_Return` | Perubahan persentase harian (`%`) | `-0.005411` |
| `Open_Close_Change` | Perubahan harga pembukaan ke penutupan (`%`) | `+0.002041` |
| `Intraday_Range` | Rentang `(High - Low) / Close × 100` | `+0.001507` |
| `Volume_Log` | `ln(1 + Volume)` | `-0.000943` |
| `Volatility_20` | Standar deviasi rolling `Daily_Return` 20 hari | `-0.000286` |

- **Intersep (`β₀`):** `1.322659` | **Hyperparameter:** `α = 1.0` (hasil `GridSearchCV` + 5-Fold `TimeSeriesSplit` pada `X_train`) | **Unscaled slope `Close`:** `1.001494`

---

## Hasil Evaluasi

### Perbandingan Model pada Data Uji (`1.366` Hari)

| Model | Fitur | Max VIF | MAE (USD) | RMSE (USD) | R² | Directional Accuracy |
|---|---:|---:|---:|---:|---:|---:|
| Baseline Naive (`ŷₜ₊₁ = yₜ`) | 1 | 1.00 | 1.54933 | 2.61305 | 0.99820 | — |
| OLS Semua Fitur | 9 | 4149.29 | 1.53879 | 2.60589 | 0.99821 | 51.17% |
| OLS Fitur Terpilih | 6 | 3.32 | 1.54391 | 2.61157 | 0.99820 | 53.89% |
| Ridge Semua Fitur (Tuned) | 9 | 4149.29 | 1.54456 | 2.61162 | 0.99820 | 50.73% |
| **Ridge Fitur Terpilih (Tuned)** | **6** | **3.32** | **1.54426** | **2.61124** | **0.99820** | **53.89%** |

- **MAPE Model Final:** `2.3487%` (Baseline: `2.3541%`)
- **Selisih terhadap Baseline Naive:** `-0.00507 USD` (MAE) dan `-0.00181 USD` (RMSE)
- **5-Fold `TimeSeriesSplit` (rata-rata ± std):**
  - Baseline Naive: MAE `0.39806 ± 0.78705` USD | RMSE `0.63151 ± 1.24892` USD | R² `0.99455`
  - Ridge Terpilih: MAE `0.39674 ± 0.78436` USD | RMSE `0.63113 ± 1.24811` USD | R² `0.99454`
- **Live Forecast T+1** (dari penutupan `2026-04-13` = `188.3350 USD`): **`188.6201 USD`** (`+0.2851 USD` / `+0.1514%`)

### Keterbatasan Utama
- **Bullish Drift Bias:** Directional Accuracy `53.89%` berasal dari prediksi *Naik* pada seluruh `1.364` hari bergerak (735 TP, 629 FP, 0 TN, 0 FN; 2 hari datar dikecualikan) karena tren naik historis NVIDIA.
- **Heteroskedastisitas & Guncangan Eksternal:** Error nominal membesar pada rezim harga tinggi 2024–2026 dan gagal menangkap *market shocks* akibat berita/laporan keuangan/kebijakan makro yang tidak tercermin di data OHLCV.
- **Keunggulan Tipis atas Baseline:** Konsisten dengan karakteristik *random walk* harga saham jangka pendek, sehingga belum layak dipakai langsung sebagai sinyal transaksi otomatis.

---

## Visualisasi Hasil

| Split Kronologis 80/20 | Tuning Alpha (5-Fold TimeSeriesSplit) |
| :---: | :---: |
| ![Train Test Split](outputs/03_chronological_train_test_split.png) | ![Alpha Tuning](outputs/07_ridge_alpha_tuning.png) |

| Aktual vs Prediksi (Periode Uji) | Zoom 60 Hari Terakhir (Semua Model) |
| :---: | :---: |
| ![Actual vs Predicted](outputs/08_actual_vs_predicted_test.png) | ![Zoom 60 Hari](outputs/06_model_comparison_zoom60d.png) |

| Diagnostik Residual | Pengaruh Fitur Terstandarisasi |
| :---: | :---: |
| ![Residual Diagnostics](outputs/11_residual_diagnostics.png) | ![Feature Coefficients](outputs/13_feature_coefficients.png) |

Seluruh grafik lengkap (13 file PNG) tersedia di folder [`outputs/`](outputs/).

---

## Video Presentasi

Rekaman presentasi Tugas Besar Kecerdasan Buatan Kelompok 9 dapat ditonton melalui YouTube:

[▶️ Tonton Video Presentasi NVDA Insight di YouTube](https://youtu.be/pZwko1og2hQ)

---

## Struktur Repositori

```text
NVDA-Insight/
├── assets/                          # Banner visual README
│   └── nvda_insight_banner.png
├── data/                            # Dataset historis NVDA (Kaggle)
│   ├── NVidia_stock_history.csv
│   └── NVidia_stock_info.csv
├── docs/                            # Laporan akhir tugas besar
│   └── Laporan_Tubes_AI_NVDA_Insight_Kelompok_9.pdf
├── models/                          # Artefak parameter model terlatih
│   └── ridge_nvda_params.json
├── notebooks/                       # Notebook eksperimen (Full Pipeline & per tahap)
│   ├── 00_FULL_PIPELINE_NVDA_Insight.ipynb
│   ├── 01_NVDA_Insight_EDA.ipynb
│   ├── 02_NVDA_Insight_Data_Preprocessing.ipynb
│   └── 03_NVDA_Insight_Feature_Engineering.ipynb
├── outputs/                         # 13 grafik evaluasi & diagnostik
├── src/                             # Skrip Python reproduksibel
│   └── train_and_export.py
├── validation/                      # Bukti perhitungan manual tulis tangan
│   ├── kasus_uji_1.pdf
│   └── kasus_uji_2.pdf
├── web/                             # Aplikasi web interaktif (React + Vite + TS)
│   ├── public/data/nvda_model_data.json
│   ├── src/
│   ├── package.json
│   ├── vercel.json
│   └── README.md
├── .gitignore
├── requirements.txt
└── README.md
```

---

## Cara Menjalankan Proyek

### Demo Langsung (Tanpa Instalasi)
Dasbor web interaktif **NVDA Insight** sudah tersedia secara *online* dan dapat langsung dibuka untuk mencoba demo, melihat evaluasi model, dan simulasi prediksi *What-If*:

- **Live Web App:** [https://nvda-insight.vercel.app](https://nvda-insight.vercel.app)

> Jika Anda ingin menjalankan proyek, melatih ulang model, atau mengembangkan dasbor secara lokal di komputer Anda, ikuti langkah-langkah di bawah ini.

### 1. Clone Repositori & Siapkan Environment Python
```bash
git clone https://github.com/Rathallah03/NVDA-Insight.git
cd NVDA-Insight
python3 -m venv .venv
source .venv/bin/activate   # Windows: .venv\Scripts\activate
pip install -r requirements.txt
```

### 2. Latih Ulang & Ekspor Artefak Model
Skrip [`src/train_and_export.py`](src/train_and_export.py) dapat dijalankan bahkan dengan Python standard library saja (menggunakan *Normal Equation* analitik yang identik dengan `scikit-learn` hingga `< 1e-10`):

```bash
python3 src/train_and_export.py
```

Output yang dihasilkan:
- `web/public/data/nvda_model_data.json` — data lengkap untuk dasbor web
- `models/ridge_nvda_params.json` — parameter model final (`scaler_mean`, `scaler_scale`, `coefficients`, `intercept`)
- `models/ridge_nvda.joblib` — otomatis dibuat juga jika `scikit-learn` dan `joblib` terpasang

### 3. Jalankan Notebook
Buka notebook di folder [`notebooks/`](notebooks/) menggunakan Jupyter atau langsung di Google Colab:
- **Google Colab (Full Pipeline):** [![Open In Colab](https://colab.research.google.com/assets/colab-badge.svg)](https://colab.research.google.com/drive/1-XlH0-coALdLn86_c73dOEAiJqozWLP-)
- **Lokal:** mulai dari [`00_FULL_PIPELINE_NVDA_Insight.ipynb`](notebooks/00_FULL_PIPELINE_NVDA_Insight.ipynb) untuk alur lengkap dari EDA hingga kesimpulan.

### 4. Jalankan Dasbor Web Interaktif
Anda dapat langsung mengakses versi *production* di [https://nvda-insight.vercel.app](https://nvda-insight.vercel.app), atau menjalankannya secara lokal:

```bash
cd web
npm install
npm run dev
```

Untuk panduan build produksi dan deploy ke Vercel, lihat [`web/README.md`](web/README.md).

---

## Validasi & Dokumentasi

- **Laporan Akhir:** [`docs/Laporan_Tubes_AI_NVDA_Insight_Kelompok_9.pdf`](docs/Laporan_Tubes_AI_NVDA_Insight_Kelompok_9.pdf)
- **Perhitungan Manual (Kasus Uji 1 & 2):** [`validation/kasus_uji_1.pdf`](validation/kasus_uji_1.pdf) dan [`validation/kasus_uji_2.pdf`](validation/kasus_uji_2.pdf)
