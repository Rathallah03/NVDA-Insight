import { useMemo, useState } from "react";
import type { HistoricalPreset, NvdaModelData } from "../types";
import {
  formatSignedPct,
  formatSignedUsd,
  formatUsd,
  runRidgeSimulation,
  validateSimulatorInputs,
} from "../lib/ridgeMath";

interface WhatIfSimulatorProps {
  model: NvdaModelData["model"];
  presets: HistoricalPreset[];
}

export function WhatIfSimulator({ model, presets }: WhatIfSimulatorProps) {
  const [selectedPresetId, setSelectedPresetId] = useState(presets[0].id);
  const activePreset =
    presets.find((p) => p.id === selectedPresetId) ?? presets[0];

  const [formValues, setFormValues] = useState({
    open: String(activePreset.open),
    high: String(activePreset.high),
    low: String(activePreset.low),
    close: String(activePreset.close),
    volume: String(activePreset.volume),
  });

  const applyPreset = (preset: HistoricalPreset) => {
    setSelectedPresetId(preset.id);
    setFormValues({
      open: String(preset.open),
      high: String(preset.high),
      low: String(preset.low),
      close: String(preset.close),
      volume: String(preset.volume),
    });
  };

  const { parsed, errors } = useMemo(
    () => validateSimulatorInputs(formValues),
    [formValues]
  );

  const simulation = useMemo(() => {
    if (!parsed) return null;
    return runRidgeSimulation(
      model,
      parsed,
      activePreset.prev_close,
      activePreset.prior_19_returns
    );
  }, [model, parsed, activePreset]);

  const isUnmodifiedPreset =
    parsed !== null &&
    Math.abs(parsed.open - activePreset.open) < 1e-4 &&
    Math.abs(parsed.high - activePreset.high) < 1e-4 &&
    Math.abs(parsed.low - activePreset.low) < 1e-4 &&
    Math.abs(parsed.close - activePreset.close) < 1e-4 &&
    Math.abs(parsed.volume - activePreset.volume) < 1;

  const maxNonCloseContrib = useMemo(() => {
    if (!simulation) return 1;
    const vals = simulation.features
      .filter((f) => f.name !== "Close")
      .map((f) => Math.abs(f.contributionUsd));
    return Math.max(...vals, 0.01);
  }, [simulation]);

  return (
    <section id="simulator" className="page-section">
      <div className="container">
        <div className="section-header">
          <p className="section-kicker">02 / SIMULASI INTERAKTIF</p>
          <h2>Simulator What-If Prediksi T+1</h2>
          <p className="lead-text">
            Ubah data perdagangan harian (Open, High, Low, Close, Volume) untuk
            menguji respons persamaan Ridge Regression. Fitur turunan termasuk
            Volatility_20 dihitung otomatis menggunakan jendela 19 return harian
            historis sebelum tanggal skenario.
          </p>
        </div>

        <div className="preset-bar" role="group" aria-label="Skenario historis">
          {presets.map((preset) => (
            <button
              key={preset.id}
              type="button"
              className="range-btn"
              aria-pressed={preset.id === activePreset.id}
              onClick={() => applyPreset(preset)}
            >
              {preset.label}
            </button>
          ))}
        </div>

        <div className="simulator-grid">
          <form
            className="sim-form"
            onSubmit={(e) => e.preventDefault()}
            noValidate
          >
            <h3>Input Perdagangan Hari-T ({activePreset.date})</h3>
            <p className="ledger-subtitle">{activePreset.note}</p>

            <div className="sim-fields">
              <div className="field-group">
                <label htmlFor="sim-open" className="field-label">
                  Open (USD)
                </label>
                <input
                  id="sim-open"
                  type="number"
                  inputMode="decimal"
                  step="0.01"
                  className="field-input"
                  value={formValues.open}
                  aria-invalid={Boolean(errors.open)}
                  aria-describedby={errors.open ? "sim-open-err" : undefined}
                  onChange={(e) =>
                    setFormValues((v) => ({ ...v, open: e.target.value }))
                  }
                />
                {errors.open && (
                  <p id="sim-open-err" className="field-error" role="alert">
                    {errors.open}
                  </p>
                )}
              </div>

              <div className="field-group">
                <label htmlFor="sim-close" className="field-label">
                  Close (USD)
                </label>
                <input
                  id="sim-close"
                  type="number"
                  inputMode="decimal"
                  step="0.01"
                  className="field-input"
                  value={formValues.close}
                  aria-invalid={Boolean(errors.close)}
                  aria-describedby={errors.close ? "sim-close-err" : undefined}
                  onChange={(e) =>
                    setFormValues((v) => ({ ...v, close: e.target.value }))
                  }
                />
                {errors.close && (
                  <p id="sim-close-err" className="field-error" role="alert">
                    {errors.close}
                  </p>
                )}
              </div>

              <div className="field-group">
                <label htmlFor="sim-high" className="field-label">
                  High (USD)
                </label>
                <input
                  id="sim-high"
                  type="number"
                  inputMode="decimal"
                  step="0.01"
                  className="field-input"
                  value={formValues.high}
                  aria-invalid={Boolean(errors.high)}
                  aria-describedby={errors.high ? "sim-high-err" : undefined}
                  onChange={(e) =>
                    setFormValues((v) => ({ ...v, high: e.target.value }))
                  }
                />
                {errors.high && (
                  <p id="sim-high-err" className="field-error" role="alert">
                    {errors.high}
                  </p>
                )}
              </div>

              <div className="field-group">
                <label htmlFor="sim-low" className="field-label">
                  Low (USD)
                </label>
                <input
                  id="sim-low"
                  type="number"
                  inputMode="decimal"
                  step="0.01"
                  className="field-input"
                  value={formValues.low}
                  aria-invalid={Boolean(errors.low)}
                  aria-describedby={errors.low ? "sim-low-err" : undefined}
                  onChange={(e) =>
                    setFormValues((v) => ({ ...v, low: e.target.value }))
                  }
                />
                {errors.low && (
                  <p id="sim-low-err" className="field-error" role="alert">
                    {errors.low}
                  </p>
                )}
              </div>

              <div className="field-group field-full">
                <label htmlFor="sim-volume" className="field-label">
                  Volume Perdagangan (lembar saham)
                </label>
                <input
                  id="sim-volume"
                  type="number"
                  inputMode="numeric"
                  step="1000000"
                  className="field-input"
                  value={formValues.volume}
                  aria-invalid={Boolean(errors.volume)}
                  aria-describedby={
                    errors.volume ? "sim-volume-err" : undefined
                  }
                  onChange={(e) =>
                    setFormValues((v) => ({ ...v, volume: e.target.value }))
                  }
                />
                {errors.volume && (
                  <p id="sim-volume-err" className="field-error" role="alert">
                    {errors.volume}
                  </p>
                )}
              </div>
            </div>

            <div className="sim-form-footer">
              <span className="mini-stat-label">
                Close hari sebelumnya (T-1):{" "}
                <strong className="mono">
                  {formatUsd(activePreset.prev_close, 4)}
                </strong>
              </span>
              <button
                type="button"
                className="btn-secondary"
                onClick={() => applyPreset(activePreset)}
              >
                Reset ke Preset
              </button>
            </div>
          </form>

          <div className="sim-output" aria-live="polite">
            {!simulation ? (
              <div>
                <h3>Input simulasi belum valid</h3>
                <p className="lead-text">
                  Perbaiki nilai yang ditandai merah pada formulir di samping
                  (pastikan Low lebih kecil atau sama dengan Open/Close, dan High
                  lebih besar atau sama dengan Open/Close) agar prediksi Ridge
                  dapat dihitung.
                </p>
              </div>
            ) : (
              <>
                <div className="sim-result-header">
                  <div>
                    <span className="mini-stat-label">
                      Prediksi Next_Close (T+1)
                    </span>
                    <div className="sim-pred-value">
                      {formatUsd(simulation.predictedNextClose, 4)}
                    </div>
                  </div>
                  <div style={{ textAlign: "right" }}>
                    <span className="mini-stat-label">
                      Selisih dari Close Hari-T
                    </span>
                    <div
                      className={`delta-text ${
                        simulation.deltaUsd >= 0
                          ? "delta-positive"
                          : "delta-negative"
                      }`}
                    >
                      {formatSignedUsd(simulation.deltaUsd, 4)} (
                      {formatSignedPct(simulation.deltaPct, 4)})
                    </div>
                  </div>
                </div>

                {isUnmodifiedPreset &&
                  activePreset.actual_next_close !== null && (
                    <div className="caveat-note" style={{ marginBottom: 18 }}>
                      <strong>Perbandingan Aktual Historis:</strong> Pada{" "}
                      <span className="mono">
                        {activePreset.actual_next_date}
                      </span>
                      , harga penutupan aktual adalah{" "}
                      <strong className="mono">
                        {formatUsd(activePreset.actual_next_close, 4)}
                      </strong>{" "}
                      (selisih aktual terhadap prediksi:{" "}
                      <strong className="mono">
                        {formatSignedUsd(
                          activePreset.actual_next_close -
                            simulation.predictedNextClose,
                          4
                        )}
                      </strong>
                      ). Ini menunjukkan keterbatasan model OHLCV saat terjadi
                      kejutan berita eksternal.
                    </div>
                  )}

                <h3>Rincian 6 Fitur & Kontribusi Persamaan Ridge</h3>
                <p className="ledger-subtitle">
                  Intercept dasar model (rata-rata target latih):{" "}
                  <strong className="mono">
                    {formatUsd(simulation.intercept, 6)}
                  </strong>
                  . Prediksi akhir adalah penjumlahan intercept dan kontribusi
                  seluruh fitur terstandarisasi.
                </p>

                <div className="contrib-list">
                  {simulation.features.map((feat) => {
                    const isClose = feat.name === "Close";
                    const pctWidth = isClose
                      ? 100
                      : Math.min(
                          100,
                          Math.max(
                            4,
                            (Math.abs(feat.contributionUsd) /
                              maxNonCloseContrib) *
                              100
                          )
                        );
                    return (
                      <div key={feat.name} className="contrib-row">
                        <div>
                          <span className="contrib-name">{feat.name}</span>{" "}
                          <span className="contrib-raw">
                            ({feat.rawValue.toFixed(4)} {feat.unit}, z ={" "}
                            {feat.zScore.toFixed(2)})
                          </span>
                        </div>
                        <span
                          className={`contrib-val ${
                            feat.contributionUsd >= 0
                              ? "delta-positive"
                              : "delta-negative"
                          }`}
                        >
                          {formatSignedUsd(feat.contributionUsd, 4)}
                        </span>
                        <div className="contrib-bar-track" aria-hidden="true">
                          <div
                            className="contrib-bar-fill"
                            style={{
                              width: `${pctWidth}%`,
                              backgroundColor: isClose
                                ? "var(--accent)"
                                : feat.contributionUsd >= 0
                                ? "var(--positive)"
                                : "var(--negative)",
                            }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
