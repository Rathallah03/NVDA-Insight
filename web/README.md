# NVDA Insight Web Dashboard

Aplikasi web interaktif untuk proyek Tugas Besar Kecerdasan Buatan **NVDA Insight (Kelompok 9)**, menampilkan Live Forecast T+1, grafik aktual vs prediksi pada 1.366 hari uji, simulator What-If, serta evaluasi model `Ridge Fitur Terpilih (alpha = 1.0)`.

## Menjalankan Secara Lokal

1. Pastikan data model terbaru sudah diekspor dari `NVidia_stock_history.csv`:

```bash
python3 ../train_and_export.py
```

2. Jalankan server pengembangan di dalam folder `web/`:

```bash
npm install
npm run dev
```

3. Build produksi:

```bash
npm run build
```

## Deploy Gratis ke Vercel (Link Publik untuk Tim)

1. Push folder `web/` (bersama `train_and_export.py` dan dataset) ke repositori GitHub `Rathallah03/NVDA-Insight`.
2. Buka [vercel.com](https://vercel.com) dan login menggunakan akun GitHub.
3. Klik **Add New -> Project**, lalu pilih repositori `Rathallah03/NVDA-Insight`.
4. Pada bagian **Root Directory**, klik **Edit** dan pilih folder `web`.
5. Vercel akan mendeteksi Vite secara otomatis (`Build Command: npm run build`, `Output Directory: dist`). Klik **Deploy**.
6. Setelah selesai (~30 detik), bagikan URL `https://<nama-proyek>.vercel.app` ke rekan kelompok.
