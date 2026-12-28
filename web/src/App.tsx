import { useCallback, useEffect, useState } from "react";
import type { NvdaModelData } from "./types";
import { Header } from "./components/Header";
import { PriceChart } from "./components/PriceChart";
import { WhatIfSimulator } from "./components/WhatIfSimulator";
import { EvaluationTabs } from "./components/EvaluationTabs";
import { MethodologySection } from "./components/MethodologySection";
import { formatSignedPct, formatSignedUsd, formatUsd } from "./lib/ridgeMath";

type LoadState =
  | { status: "loading" }
  | { status: "error"; message: string }
  | { status: "ready"; data: NvdaModelData };

export default function App() {
  const [theme, setTheme] = useState<"dark" | "light">(() => {
    try {
      const saved = window.localStorage.getItem("nvda-insight-theme");
      if (saved === "light" || saved === "dark") return saved;
    } catch {
      // Ignore storage access errors
    }
    return "dark";
  });

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [loadState, setLoadState] = useState<LoadState>({ status: "loading" });

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    try {
      window.localStorage.setItem("nvda-insight-theme", theme);
    } catch {
      // Ignore storage access errors
    }
  }, [theme]);

  const fetchArtifact = useCallback(async () => {
    setLoadState({ status: "loading" });
    try {
      const res = await fetch("/data/nvda_model_data.json");
      if (!res.ok) {
        throw new Error(`HTTP ${res.status} saat memuat data model.`);
      }
      const json: NvdaModelData = await res.json();
      setLoadState({ status: "ready", data: json });
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : "Gagal memuat berkas data model NVDA Insight.";
      setLoadState({ status: "error", message: msg });
    }
  }, []);

  useEffect(() => {
    fetchArtifact();
  }, [fetchArtifact]);

  const toggleTheme = () => {
    setTheme((prev) => (prev === "dark" ? "light" : "dark"));
  };

  const repoUrl =
    loadState.status === "ready"
      ? loadState.data.project.repoUrl
      : "https://github.com/Rathallah03/NVDA-Insight";

  return (
    <>
      <a href="#main-content" className="skip-link">
        Langsung ke konten utama
      </a>

      <Header
        theme={theme}
        onToggleTheme={toggleTheme}
        repoUrl={repoUrl}
        mobileMenuOpen={mobileMenuOpen}
        onSetMobileMenuOpen={setMobileMenuOpen}
      />

      <main id="main-content">
        {loadState.status === "loading" && (
          <div className="container">
            <div className="state-panel" role="status" aria-live="polite">
              <h1>Memuat data NVDA Insight</h1>
              <p>
                Sedang mengambil parameter model Ridge Regression dan 1.366
                observasi uji historis NVIDIA.
              </p>
            </div>
          </div>
        )}

        {loadState.status === "error" && (
          <div className="container">
            <div className="state-panel" role="alert">
              <h1>Data model gagal dimuat</h1>
              <p>
                Terjadi kendala saat mengambil berkas{" "}
                <span className="mono">/data/nvda_model_data.json</span>:{" "}
                {loadState.message}
              </p>
              <button
                type="button"
                className="btn-accent"
                onClick={fetchArtifact}
              >
                Coba Muat Ulang
              </button>
            </div>
          </div>
        )}

        {loadState.status === "ready" && (
          <>
            <section id="forecast" className="page-section">
              <div className="container">
                <div className="section-header">
                  <p className="section-kicker">
                    01 / LIVE FORECAST & REKAPITULASI MODEL
                  </p>
                  <h1>Prediksi Harga Penutupan Saham NVIDIA (T+1)</h1>
                  <p className="lead-text">
                    Model Ridge Regression terkalibrasi (alpha ={" "}
                    {loadState.data.model.alpha.toFixed(1)}) pada 6 fitur bebas
                    multikolinearitas (VIF &lt;= 3.32) yang dilatih dari{" "}
                    {loadState.data.dataset.trainRows.toLocaleString("id-ID")}{" "}
                    hari perdagangan kronologis.
                  </p>
                </div>

                <div className="forecast-grid">
                  <div className="forecast-hero-panel">
                    <div className="forecast-meta-row">
                      <span>
                        Data input terakhir:{" "}
                        <strong className="mono">
                          {loadState.data.liveForecast.date}
                        </strong>
                      </span>
                      <span>
                        Sasaran:{" "}
                        <strong>Hari Bursa Berikutnya (T+1)</strong>
                      </span>
                    </div>

                    <span className="mini-stat-label">
                      Prediksi Next_Close Model Final
                    </span>
                    <div className="forecast-price-block">
                      <span className="forecast-price">
                        {formatUsd(
                          loadState.data.liveForecast.predictedNextClose,
                          4
                        )}
                      </span>
                      <span
                        className={`delta-text ${
                          loadState.data.liveForecast.deltaUsd >= 0
                            ? "delta-positive"
                            : "delta-negative"
                        }`}
                      >
                        {formatSignedUsd(
                          loadState.data.liveForecast.deltaUsd,
                          4
                        )}{" "}
                        (
                        {formatSignedPct(
                          loadState.data.liveForecast.deltaPct,
                          4
                        )}
                        )
                      </span>
                    </div>

                    <div className="forecast-sub-grid">
                      <div>
                        <span className="mini-stat-label">Close Terakhir</span>
                        <span className="mini-stat-value">
                          {formatUsd(loadState.data.liveForecast.close, 4)}
                        </span>
                      </div>
                      <div>
                        <span className="mini-stat-label">Daily Return</span>
                        <span className="mini-stat-value">
                          {formatSignedPct(
                            loadState.data.liveForecast.features.Daily_Return,
                            2
                          )}
                        </span>
                      </div>
                      <div>
                        <span className="mini-stat-label">Volatility 20H</span>
                        <span className="mini-stat-value">
                          {loadState.data.liveForecast.features.Volatility_20.toFixed(
                            2
                          )}
                          %
                        </span>
                      </div>
                      <div>
                        <span className="mini-stat-label">Intraday Range</span>
                        <span className="mini-stat-value">
                          {loadState.data.liveForecast.features.Intraday_Range.toFixed(
                            2
                          )}
                          %
                        </span>
                      </div>
                    </div>

                    <div className="caveat-note">
                      <strong>Catatan Akademik & Bias Arah:</strong> Model ini
                      dibuat untuk Tugas Besar Kecerdasan Buatan (bukan saran
                      investasi). Karena tren historis NVDA naik kuat, koefisien
                      Close sedikit di atas 1 (
                      <span className="mono">
                        {loadState.data.model.closeSlopeUnscaled.toFixed(4)}
                      </span>
                      ) sehingga prediksi T+1 cenderung selalu naik tipis dari
                      harga penutupan hari sebelumnya.
                    </div>
                  </div>

                  <aside
                    className="ledger-panel"
                    aria-label="Ringkasan metrik uji"
                  >
                    <h2 className="ledger-title">
                      Evaluasi Test Set ({loadState.data.dataset.testStartDate}{" "}
                      s.d. {loadState.data.dataset.testEndDate})
                    </h2>
                    <p className="ledger-subtitle">
                      Perbandingan langsung {loadState.data.model.name} terhadap
                      Baseline Naive pada{" "}
                      {loadState.data.dataset.testRows.toLocaleString("id-ID")}{" "}
                      hari perdagangan.
                    </p>

                    <ul className="ledger-list">
                      <li className="ledger-row">
                        <span className="ledger-key">
                          Mean Absolute Error (MAE)
                        </span>
                        <span className="ledger-val-group">
                          <span className="ledger-val">
                            {loadState.data.metrics.final.mae.toFixed(5)} USD
                          </span>
                          <span className="ledger-compare">
                            Baseline:{" "}
                            {loadState.data.metrics.baseline.mae.toFixed(5)} (
                            {loadState.data.metrics.maeImprovementUsd.toFixed(5)}
                            )
                          </span>
                        </span>
                      </li>
                      <li className="ledger-row">
                        <span className="ledger-key">
                          Root Mean Squared Error (RMSE)
                        </span>
                        <span className="ledger-val-group">
                          <span className="ledger-val">
                            {loadState.data.metrics.final.rmse.toFixed(5)} USD
                          </span>
                          <span className="ledger-compare">
                            Baseline:{" "}
                            {loadState.data.metrics.baseline.rmse.toFixed(5)} (
                            {loadState.data.metrics.rmseImprovementUsd.toFixed(
                              5
                            )}
                            )
                          </span>
                        </span>
                      </li>
                      <li className="ledger-row">
                        <span className="ledger-key">
                          Mean Absolute Percentage Error (MAPE)
                        </span>
                        <span className="ledger-val-group">
                          <span className="ledger-val">
                            {loadState.data.metrics.final.mape.toFixed(4)}%
                          </span>
                          <span className="ledger-compare">
                            Baseline:{" "}
                            {loadState.data.metrics.baseline.mape.toFixed(4)}%
                          </span>
                        </span>
                      </li>
                      <li className="ledger-row">
                        <span className="ledger-key">
                          Koefisien Determinasi (R2)
                        </span>
                        <span className="ledger-val-group">
                          <span className="ledger-val">
                            {loadState.data.metrics.final.r2.toFixed(5)}
                          </span>
                          <span className="ledger-compare">
                            Median AE:{" "}
                            {loadState.data.metrics.final.median_ae.toFixed(5)}{" "}
                            USD
                          </span>
                        </span>
                      </li>
                      <li className="ledger-row">
                        <span className="ledger-key">
                          Directional Accuracy (1.364 hari)
                        </span>
                        <span className="ledger-val-group">
                          <span className="ledger-val">
                            {loadState.data.metrics.final.dir_acc?.toFixed(2)}%
                          </span>
                          <span className="ledger-compare">
                            735 Naik benar / 0 prediksi Turun
                          </span>
                        </span>
                      </li>
                    </ul>

                    <div className="ledger-actions">
                      <a href="#simulator" className="btn-accent">
                        Buka Simulator What-If
                      </a>
                      <a href="#evaluasi" className="btn-secondary">
                        Lihat Evaluasi Model
                      </a>
                    </div>
                  </aside>
                </div>

                <PriceChart series={loadState.data.testSeries} />
              </div>
            </section>

            <WhatIfSimulator
              model={loadState.data.model}
              presets={loadState.data.presets}
            />

            <EvaluationTabs data={loadState.data} />

            <MethodologySection data={loadState.data} />
          </>
        )}
      </main>

      <footer className="site-footer">
        <div className="container footer-inner">
          <div>
            <strong>NVDA Insight (Kelompok 9)</strong>
            <p style={{ margin: "4px 0 0", maxWidth: 560 }}>
              Proyek akademik mata kuliah Kecerdasan Buatan. Seluruh prediksi
              dihasilkan dari data historis OHLCV (1999-01-22 s.d. 2026-04-13)
              dan tidak ditujukan sebagai saran investasi atau rekomendasi
              transaksi saham.
            </p>
          </div>
          <div className="footer-links">
            <a href="#forecast">Live Forecast</a>
            <a href="#simulator">Simulator</a>
            <a href="#evaluasi">Evaluasi</a>
            <a href="#metodologi">Tim</a>
            <a href={repoUrl} target="_blank" rel="noopener noreferrer">
              GitHub
            </a>
          </div>
        </div>
      </footer>
    </>
  );
}
