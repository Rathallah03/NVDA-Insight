import { useRef, useState } from "react";
import type { NvdaModelData } from "../types";
import { formatSignedPct, formatSignedUsd, formatUsd } from "../lib/ridgeMath";

interface EvaluationTabsProps {
  data: NvdaModelData;
}

type TabId = "models" | "vif" | "yearly" | "direction";

const TABS: { id: TabId; label: string }[] = [
  { id: "models", label: "Perbandingan 5 Model & 5-Fold CV" },
  { id: "vif", label: "Seleksi VIF & Verifikasi Analitik" },
  { id: "yearly", label: "Kinerja Tahunan & Error Ekstrem" },
  { id: "direction", label: "Confusion Matrix & Bias Arah" },
];

export function EvaluationTabs({ data }: EvaluationTabsProps) {
  const [activeTab, setActiveTab] = useState<TabId>("models");
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);

  const handleTabKeyDown = (e: React.KeyboardEvent, index: number) => {
    let nextIdx = index;
    if (e.key === "ArrowRight") nextIdx = (index + 1) % TABS.length;
    else if (e.key === "ArrowLeft")
      nextIdx = (index - 1 + TABS.length) % TABS.length;
    else if (e.key === "Home") nextIdx = 0;
    else if (e.key === "End") nextIdx = TABS.length - 1;
    else return;

    e.preventDefault();
    setActiveTab(TABS[nextIdx].id);
    tabRefs.current[nextIdx]?.focus();
  };

  const { metrics, model } = data;
  const cm = metrics.confusionMatrix;
  const res = metrics.residualDiagnostics;

  return (
    <section id="evaluasi" className="page-section">
      <div className="container">
        <div className="section-header">
          <p className="section-kicker">03 / EVALUASI & DIAGNOSTIK</p>
          <h2>Validasi Model, Seleksi VIF, dan Analisis Kesalahan</h2>
          <p className="lead-text">
            Seluruh angka di bawah ini dihitung langsung dari 1.366 observasi
            uji kronologis ({data.dataset.testStartDate} s.d.{" "}
            {data.dataset.testEndDate}) dan 5-Fold TimeSeriesSplit tanpa
            pengacakan urutan waktu.
          </p>
        </div>

        <div
          className="tablist"
          role="tablist"
          aria-label="Kategori evaluasi model"
        >
          {TABS.map((tab, idx) => (
            <button
              key={tab.id}
              ref={(el) => {
                tabRefs.current[idx] = el;
              }}
              id={`tab-${tab.id}`}
              type="button"
              role="tab"
              className="tab-btn"
              aria-selected={activeTab === tab.id}
              aria-controls={`panel-${tab.id}`}
              tabIndex={activeTab === tab.id ? 0 : -1}
              onClick={() => setActiveTab(tab.id)}
              onKeyDown={(e) => handleTabKeyDown(e, idx)}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {activeTab === "models" && (
          <div
            id="panel-models"
            role="tabpanel"
            aria-labelledby="tab-models"
            className="eval-stack"
          >
            <div>
              <h3>Perbandingan 5 Model pada Test Set (n = 1.366)</h3>
              <p className="ledger-subtitle">
                Ridge Fitur Terpilih (alpha = 1.0) dipilih karena mengungguli
                Baseline Naive, bebas multikolinearitas (VIF maks 3.32 dibanding
                OLS Semua Fitur 4149.29), dan mencatat Directional Accuracy
                tertinggi (53.89%).
              </p>
              <p className="table-scroll-hint">
                Geser tabel ke samping untuk melihat seluruh kolom.
              </p>
              <div className="table-scroll-wrap">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Model</th>
                      <th className="num-col">Fitur</th>
                      <th className="num-col">VIF Maks</th>
                      <th className="num-col">MAE (USD)</th>
                      <th className="num-col">RMSE (USD)</th>
                      <th className="num-col">R2</th>
                      <th className="num-col">Dir. Acc (%)</th>
                    </tr>
                  </thead>
                  <tbody>
                    {metrics.modelComparison.map((row) => (
                      <tr
                        key={row.model}
                        className={row.selected ? "row-selected" : undefined}
                      >
                        <td>
                          <strong>{row.model}</strong>{" "}
                          {row.selected && (
                            <span className="status-tag status-tag-accent">
                              Model Final
                            </span>
                          )}
                        </td>
                        <td className="num-col">{row.features}</td>
                        <td className="num-col">{row.maxVif.toFixed(2)}</td>
                        <td className="num-col">{row.mae.toFixed(5)}</td>
                        <td className="num-col">{row.rmse.toFixed(5)}</td>
                        <td className="num-col">{row.r2.toFixed(5)}</td>
                        <td className="num-col">
                          {row.dirAcc !== null
                            ? `${row.dirAcc.toFixed(2)}%`
                            : "N/A"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div>
              <h3>Validasi 5-Fold TimeSeriesSplit (Bab 7F)</h3>
              <p className="ledger-subtitle">
                Rata-rata MAE Model Final:{" "}
                <strong className="mono">
                  {metrics.cv5Fold.model.maeMean.toFixed(5)} +/-{" "}
                  {metrics.cv5Fold.model.maeStd.toFixed(5)} USD
                </strong>{" "}
                dibanding Baseline Naive:{" "}
                <strong className="mono">
                  {metrics.cv5Fold.baseline.maeMean.toFixed(5)} +/-{" "}
                  {metrics.cv5Fold.baseline.maeStd.toFixed(5)} USD
                </strong>
                . Simpangan baku besar wajar karena perbedaan skala harga NVIDIA
                lintas dekade.
              </p>
              <p className="table-scroll-hint">
                Geser tabel ke samping untuk melihat seluruh kolom.
              </p>
              <div className="table-scroll-wrap">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Fold</th>
                      <th className="num-col">Train</th>
                      <th className="num-col">Validasi</th>
                      <th className="num-col">MAE Baseline</th>
                      <th className="num-col">MAE Ridge</th>
                      <th className="num-col">RMSE Ridge</th>
                      <th className="num-col">MAPE Ridge</th>
                      <th className="num-col">R2 Ridge</th>
                    </tr>
                  </thead>
                  <tbody>
                    {metrics.cv5Fold.folds.map((f) => (
                      <tr key={f.fold}>
                        <td className="mono">Fold {f.fold}</td>
                        <td className="num-col">
                          {f.trainSize.toLocaleString("id-ID")}
                        </td>
                        <td className="num-col">
                          {f.valSize.toLocaleString("id-ID")}
                        </td>
                        <td className="num-col">{f.baseMae.toFixed(5)}</td>
                        <td className="num-col">{f.modelMae.toFixed(5)}</td>
                        <td className="num-col">{f.modelRmse.toFixed(5)}</td>
                        <td className="num-col">{f.modelMape.toFixed(4)}%</td>
                        <td className="num-col">{f.modelR2.toFixed(5)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {activeTab === "vif" && (
          <div
            id="panel-vif"
            role="tabpanel"
            aria-labelledby="tab-vif"
            className="eval-stack"
          >
            <div className="split-2col split-vif">
              <div>
                <h3>VIF Awal Sebelum Seleksi (9 Fitur Kandidat)</h3>
                <p className="ledger-subtitle">
                  Fitur moving average (MA_20, MA_10, MA_5) dibuang secara
                  iteratif karena VIF &gt; 10 dan korelasi terhadap target lebih
                  rendah daripada Close (r = 0.999399).
                </p>
                <p className="table-scroll-hint">
                  Geser tabel ke samping untuk melihat seluruh kolom.
                </p>
                <div className="table-scroll-wrap">
                  <table className="data-table data-table-compact">
                    <thead>
                      <tr>
                        <th>Fitur</th>
                        <th className="num-col">VIF Awal</th>
                        <th className="num-col">Korelasi</th>
                        <th>Keputusan</th>
                      </tr>
                    </thead>
                    <tbody>
                      {metrics.vifBefore.map((row) => (
                        <tr key={row.feature}>
                          <td className="mono">{row.feature}</td>
                          <td className="num-col">{row.vif.toFixed(2)}</td>
                          <td className="num-col">{row.corr.toFixed(4)}</td>
                          <td>
                            <span
                              className={`status-tag ${
                                row.status === "Dibuang"
                                  ? "status-tag-warn"
                                  : "status-tag-accent"
                              }`}
                            >
                              {row.status}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              <div>
                <h3>VIF Akhir & Koefisien Ridge Terstandarisasi</h3>
                <p className="ledger-subtitle">
                  Seluruh 6 fitur terpilih memiliki VIF di bawah 3.33 (ambang
                  aman 10). Intercept model: {model.intercept.toFixed(6)} USD,
                  slope Close tanpa skala: {model.closeSlopeUnscaled.toFixed(6)}.
                </p>
                <div className="table-scroll-wrap">
                  <table className="data-table data-table-compact">
                    <thead>
                      <tr>
                        <th>Fitur Terpilih</th>
                        <th className="num-col">VIF Akhir</th>
                        <th className="num-col">Koefisien Ridge</th>
                      </tr>
                    </thead>
                    <tbody>
                      {model.features.map((feat, idx) => {
                        const vifRow = metrics.vifAfter.find(
                          (v) => v.feature === feat
                        );
                        return (
                          <tr key={feat}>
                            <td className="mono">{feat}</td>
                            <td className="num-col">
                              {vifRow ? vifRow.vif.toFixed(4) : "-"}
                            </td>
                            <td className="num-col">
                              {model.coefficients[idx].toFixed(6)}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>

            <div>
              <h3>Verifikasi Persamaan Analitik (Bab 7G)</h3>
              <p className="ledger-subtitle">
                Prediksi pada website ini dihitung memakai Normal Equation Ridge
                yang sudah diverifikasi identik dengan scikit-learn hingga
                selisih di bawah 1e-10 pada 5 sampel uji pertama berikut.
              </p>
              <div className="table-scroll-wrap">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Tanggal Input</th>
                      <th>Tanggal Target</th>
                      <th className="num-col">Aktual (USD)</th>
                      <th className="num-col">Prediksi Normal Eq / Web</th>
                      <th className="num-col">Selisih Aktual</th>
                    </tr>
                  </thead>
                  <tbody>
                    {model.verificationSamples.map((s) => (
                      <tr key={s.targetDate}>
                        <td className="mono">{s.inputDate}</td>
                        <td className="mono">{s.targetDate}</td>
                        <td className="num-col">{s.actual.toFixed(5)}</td>
                        <td className="num-col">{s.predicted.toFixed(6)}</td>
                        <td className="num-col">
                          {formatSignedUsd(s.actual - s.predicted, 5)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {activeTab === "yearly" && (
          <div
            id="panel-yearly"
            role="tabpanel"
            aria-labelledby="tab-yearly"
            className="eval-stack"
          >
            <div>
              <h3>Kinerja Model per Tahun (2020-2026)</h3>
              <p className="ledger-subtitle">
                MAPE stabil di rentang 1.55% sampai 3.22%, dan model mengungguli
                Baseline Naive pada 6 dari 7 tahun (kecuali tahun koreksi 2022).
              </p>
              <p className="table-scroll-hint">
                Geser tabel ke samping untuk melihat seluruh kolom.
              </p>
              <div className="table-scroll-wrap">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Tahun</th>
                      <th className="num-col">Hari</th>
                      <th className="num-col">Rata-rata Aktual</th>
                      <th className="num-col">MAE Ridge</th>
                      <th className="num-col">MAE Baseline</th>
                      <th className="num-col">MAPE Ridge</th>
                      <th>Vs Baseline</th>
                    </tr>
                  </thead>
                  <tbody>
                    {metrics.yearlyEvaluation.map((y) => (
                      <tr key={y.year}>
                        <td className="mono">{y.year}</td>
                        <td className="num-col">{y.days}</td>
                        <td className="num-col">
                          {formatUsd(y.meanActual, 2)}
                        </td>
                        <td className="num-col">{y.maeFinal.toFixed(4)}</td>
                        <td className="num-col">{y.maeBaseline.toFixed(4)}</td>
                        <td className="num-col">{y.mapeFinal.toFixed(2)}%</td>
                        <td>
                          <span
                            className={`status-tag ${
                              y.beatsBaseline
                                ? "status-tag-accent"
                                : "status-tag-warn"
                            }`}
                          >
                            {y.beatsBaseline ? "Unggul" : "Kalah tipis"}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="split-2col">
              <div>
                <h3>Error Berdasarkan Rezim Volatilitas (Bab 8C)</h3>
                <p className="ledger-subtitle">
                  Median Volatility_20 pada test set adalah{" "}
                  <span className="mono">
                    {metrics.volatilityMedian.toFixed(4)}%
                  </span>
                  . MAPE meningkat signifikan pada hari bervolatilitas tinggi.
                </p>
                <div className="table-scroll-wrap">
                  <table className="data-table" style={{ minWidth: 340 }}>
                    <thead>
                      <tr>
                        <th>Rezim</th>
                        <th className="num-col">Hari</th>
                        <th className="num-col">MAE (USD)</th>
                        <th className="num-col">MAPE (%)</th>
                      </tr>
                    </thead>
                    <tbody>
                      {metrics.volatilityRegimes.map((v) => (
                        <tr key={v.regime}>
                          <td>{v.regime}</td>
                          <td className="num-col">{v.days}</td>
                          <td className="num-col">{v.mae.toFixed(4)}</td>
                          <td className="num-col">{v.mape.toFixed(2)}%</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              <div>
                <h3>Diagnostik Residual (Bab 7D)</h3>
                <p className="ledger-subtitle">
                  Bias rata-rata mendekati nol (+0.0216 USD) dan autokorelasi
                  Lag-1 sangat rendah (-0.0779), namun kurtosis 10.76 menandakan
                  ekor distribusi berat akibat guncangan pasar.
                </p>
                <div className="table-scroll-wrap">
                  <table className="data-table" style={{ minWidth: 320 }}>
                    <tbody>
                      <tr>
                        <td>Mean Residual (Bias)</td>
                        <td className="num-col">
                          {formatSignedUsd(res.mean_bias, 4)}
                        </td>
                      </tr>
                      <tr>
                        <td>Std Residual</td>
                        <td className="num-col">{formatUsd(res.std, 4)}</td>
                      </tr>
                      <tr>
                        <td>Kurtosis (Heavy Tails)</td>
                        <td className="num-col">{res.kurtosis.toFixed(4)}</td>
                      </tr>
                      <tr>
                        <td>Autokorelasi Lag-1 / Lag-5</td>
                        <td className="num-col">
                          {res.autocorr_lag1.toFixed(4)} /{" "}
                          {res.autocorr_lag5.toFixed(4)}
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>
            </div>

            <div>
              <h3>10 Hari dengan Error Absolut Terbesar (Bab 8E)</h3>
              <p className="ledger-subtitle">
                Kesalahan terbesar terjadi pada hari guncangan berita atau rilis
                laporan keuangan yang belum tercermin pada data OHLCV hari
                sebelumnya.
              </p>
              <p className="table-scroll-hint">
                Geser tabel ke samping untuk melihat seluruh kolom.
              </p>
              <div className="table-scroll-wrap">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Tanggal Target</th>
                      <th className="num-col">Aktual (USD)</th>
                      <th className="num-col">Prediksi Ridge</th>
                      <th className="num-col">Error (USD)</th>
                      <th className="num-col">Error (%)</th>
                    </tr>
                  </thead>
                  <tbody>
                    {metrics.worst10.map((w) => (
                      <tr key={w.targetDate}>
                        <td className="mono">{w.targetDate}</td>
                        <td className="num-col">{formatUsd(w.actual, 2)}</td>
                        <td className="num-col">{formatUsd(w.predicted, 2)}</td>
                        <td
                          className={`num-col ${
                            w.error >= 0 ? "delta-positive" : "delta-negative"
                          }`}
                        >
                          {formatSignedUsd(w.error, 2)}
                        </td>
                        <td
                          className={`num-col ${
                            w.errorPct >= 0
                              ? "delta-positive"
                              : "delta-negative"
                          }`}
                        >
                          {formatSignedPct(w.errorPct, 2)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {activeTab === "direction" && (
          <div
            id="panel-direction"
            role="tabpanel"
            aria-labelledby="tab-direction"
            className="split-2col"
          >
            <div>
              <h3>Confusion Matrix Arah Pergerakan (Bab 7B)</h3>
              <p className="ledger-subtitle">
                Dari {data.dataset.testRows.toLocaleString("id-ID")} hari uji,{" "}
                {cm.flatDaysExcluded} hari datar (perubahan = 0) dikecualikan
                sehingga {cm.evaluatedDays.toLocaleString("id-ID")} hari
                dievaluasi arahnya.
              </p>

              <div className="cm-grid" role="table" aria-label="Confusion Matrix Arah">
                <div className="cm-cell cm-head">Aktual / Prediksi</div>
                <div className="cm-cell cm-head">Prediksi Turun</div>
                <div className="cm-cell cm-head">Prediksi Naik</div>

                <div className="cm-cell cm-head">Aktual Turun</div>
                <div className="cm-cell">
                  <span className="cm-num">{cm.tn}</span>
                  <span className="mini-stat-label">Benar Turun (TN)</span>
                </div>
                <div className="cm-cell">
                  <span className="cm-num delta-negative">{cm.fp}</span>
                  <span className="mini-stat-label">Salah Prediksi Naik (FP)</span>
                </div>

                <div className="cm-cell cm-head">Aktual Naik</div>
                <div className="cm-cell">
                  <span className="cm-num">{cm.fn}</span>
                  <span className="mini-stat-label">Salah Prediksi Turun (FN)</span>
                </div>
                <div className="cm-cell">
                  <span className="cm-num delta-positive">{cm.tp}</span>
                  <span className="mini-stat-label">Benar Naik (TP)</span>
                </div>
              </div>
            </div>

            <div>
              <h3>Mengapa Model Selalu Memprediksi Naik?</h3>
              <div className="caveat-note">
                <p style={{ marginTop: 0 }}>
                  <strong>Transparansi Bullish Drift Bias:</strong> Karena saham
                  NVIDIA memiliki tren pertumbuhan historis yang sangat kuat
                  sejak 1999, koefisien regresi tak-terstandarisasi pada fitur{" "}
                  <span className="mono">Close</span> sedikit di atas 1 (
                  <strong className="mono">
                    {model.closeSlopeUnscaled.toFixed(6)}
                  </strong>
                  ).
                </p>
                <p>
                  Akibatnya, pada 1.364 hari uji yang bergerak, model memprediksi
                  kenaikan tipis setiap hari (735 benar, 629 salah, 0 prediksi
                  turun). Ini menghasilkan Directional Accuracy{" "}
                  <strong className="mono">
                    {metrics.final.dir_acc?.toFixed(2)}%
                  </strong>{" "}
                  (setara proporsi hari naik aktual pada periode uji), dengan
                  recall kelas Turun sebesar <strong className="mono">0%</strong>.
                </p>
                <p style={{ marginBottom: 0 }}>
                  Karena itu, model ini tepat digunakan sebagai demonstrasi
                  regresi deret waktu dan pelacakan level harga, bukan sebagai
                  penghasil sinyal beli atau jual harian.
                </p>
              </div>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
