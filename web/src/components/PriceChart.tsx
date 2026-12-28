import { useMemo, useState } from "react";
import type { TestSeriesPoint } from "../types";
import { formatSignedPct, formatSignedUsd, formatUsd } from "../lib/ridgeMath";

interface PriceChartProps {
  series: TestSeriesPoint[];
}

type RangeKey = "60d" | "1y" | "3y" | "all";

const RANGE_OPTIONS: { key: RangeKey; label: string; count: number | null }[] = [
  { key: "60d", label: "60 Hari Terakhir", count: 60 },
  { key: "1y", label: "1 Tahun (252 Hari)", count: 252 },
  { key: "3y", label: "3 Tahun", count: 756 },
  { key: "all", label: "Semua Uji (2020-2026)", count: null },
];

const SVG_W = 920;
const SVG_H = 340;
const PAD = { top: 20, right: 20, bottom: 38, left: 66 };

export function PriceChart({ series }: PriceChartProps) {
  const [range, setRange] = useState<RangeKey>("60d");
  const [showBaseline, setShowBaseline] = useState(false);
  const [activeIndex, setActiveIndex] = useState<number | null>(null);

  const visible = useMemo(() => {
    const opt = RANGE_OPTIONS.find((o) => o.key === range);
    if (!opt || opt.count === null || series.length <= opt.count) {
      return series;
    }
    return series.slice(series.length - opt.count);
  }, [series, range]);

  const safeIndex =
    activeIndex !== null && activeIndex >= 0 && activeIndex < visible.length
      ? activeIndex
      : visible.length - 1;

  const inspected = visible[safeIndex];

  const { minY, maxY, actualPath, predPath, basePath, yTicks, xTicks } =
    useMemo(() => {
      if (visible.length === 0) {
        return {
          minY: 0,
          maxY: 1,
          actualPath: "",
          predPath: "",
          basePath: "",
          yTicks: [] as number[],
          xTicks: [] as { idx: number; label: string }[],
        };
      }

      let lo = Infinity;
      let hi = -Infinity;
      for (const p of visible) {
        lo = Math.min(lo, p.actual, p.predicted, p.baseline);
        hi = Math.max(hi, p.actual, p.predicted, p.baseline);
      }
      const padVal = Math.max((hi - lo) * 0.08, 0.5);
      const minVal = Math.max(0, lo - padVal);
      const maxVal = hi + padVal;

      const innerW = SVG_W - PAD.left - PAD.right;
      const innerH = SVG_H - PAD.top - PAD.bottom;

      const xOf = (i: number) =>
        PAD.left +
        (visible.length > 1 ? (i / (visible.length - 1)) * innerW : innerW / 2);
      const yOf = (v: number) =>
        PAD.top + innerH - ((v - minVal) / (maxVal - minVal)) * innerH;

      const buildPath = (getter: (p: TestSeriesPoint) => number) =>
        visible
          .map(
            (p, i) =>
              `${i === 0 ? "M" : "L"}${xOf(i).toFixed(2)},${yOf(
                getter(p)
              ).toFixed(2)}`
          )
          .join(" ");

      const ticksY = Array.from({ length: 5 }, (_, idx) => {
        return minVal + ((maxVal - minVal) * idx) / 4;
      });

      const xStepCount = 5;
      const ticksX: { idx: number; label: string }[] = [];
      for (let t = 0; t < xStepCount; t++) {
        const idx = Math.round((t * (visible.length - 1)) / (xStepCount - 1));
        ticksX.push({ idx, label: visible[idx].targetDate });
      }

      return {
        minY: minVal,
        maxY: maxVal,
        actualPath: buildPath((p) => p.actual),
        predPath: buildPath((p) => p.predicted),
        basePath: buildPath((p) => p.baseline),
        yTicks: ticksY,
        xTicks: ticksX,
      };
    }, [visible]);

  if (visible.length === 0) {
    return (
      <div className="chart-block">
        <h3>Data deret uji tidak tersedia</h3>
        <p className="lead-text">
          Tidak ada baris uji untuk ditampilkan. Pastikan skrip train_and_export.py
          sudah dijalankan dan menghasilkan berkas nvda_model_data.json.
        </p>
      </div>
    );
  }

  const innerW = SVG_W - PAD.left - PAD.right;
  const innerH = SVG_H - PAD.top - PAD.bottom;
  const xOf = (i: number) =>
    PAD.left +
    (visible.length > 1 ? (i / (visible.length - 1)) * innerW : innerW / 2);
  const yOf = (v: number) =>
    PAD.top + innerH - ((v - minY) / (maxY - minY)) * innerH;

  const updateIndexFromClientX = (clientX: number, svgEl: SVGSVGElement) => {
    const rect = svgEl.getBoundingClientRect();
    if (rect.width <= 0) return;
    const relX = ((clientX - rect.left) / rect.width) * SVG_W;
    const ratio = Math.max(0, Math.min(1, (relX - PAD.left) / innerW));
    const idx = Math.round(ratio * (visible.length - 1));
    setActiveIndex(idx);
  };

  return (
    <div className="chart-block">
      <div className="chart-header">
        <div>
          <h3>
            Seberapa rapat prediksi Ridge mengikuti harga penutupan aktual NVDA?
          </h3>
          <p className="lead-text">
            Menampilkan {visible.length.toLocaleString("id-ID")} hari perdagangan
            uji ({visible[0].targetDate} s.d.{" "}
            {visible[visible.length - 1].targetDate}). Arahkan kursor, sentuh
            grafik, atau geser penggeser tanggal untuk inspeksi harian.
          </p>
        </div>

        <div className="chart-controls">
          {RANGE_OPTIONS.map((opt) => (
            <button
              key={opt.key}
              type="button"
              className="range-btn"
              aria-pressed={range === opt.key}
              onClick={() => {
                setRange(opt.key);
                setActiveIndex(null);
              }}
            >
              {opt.label}
            </button>
          ))}
          <label className="toggle-label" htmlFor="toggle-baseline-line">
            <input
              id="toggle-baseline-line"
              type="checkbox"
              checked={showBaseline}
              onChange={(e) => setShowBaseline(e.target.checked)}
            />
            <span>Tampilkan Baseline Naive</span>
          </label>
        </div>
      </div>

      <div className="chart-readout" aria-live="polite">
        <div>
          <span className="mini-stat-label">Tanggal Target</span>
          <span className="mini-stat-value">{inspected.targetDate}</span>
        </div>
        <div>
          <span className="mini-stat-label">Aktual (Next_Close)</span>
          <span className="mini-stat-value">{formatUsd(inspected.actual, 2)}</span>
        </div>
        <div>
          <span className="mini-stat-label">Prediksi Ridge</span>
          <span className="mini-stat-value" style={{ color: "var(--accent)" }}>
            {formatUsd(inspected.predicted, 2)}
          </span>
        </div>
        <div>
          <span className="mini-stat-label">Baseline Naive</span>
          <span className="mini-stat-value">
            {formatUsd(inspected.baseline, 2)}
          </span>
        </div>
        <div>
          <span className="mini-stat-label">Residual (Aktual - Pred)</span>
          <span
            className={`mini-stat-value ${
              inspected.error >= 0 ? "delta-positive" : "delta-negative"
            }`}
          >
            {formatSignedUsd(inspected.error, 2)} (
            {formatSignedPct(inspected.errorPct, 2)})
          </span>
        </div>
      </div>

      <div className="chart-svg-wrap">
        <svg
          className="chart-svg"
          viewBox={`0 0 ${SVG_W} ${SVG_H}`}
          role="img"
          aria-label={`Grafik harga penutupan aktual dibanding prediksi Ridge dari ${visible[0].targetDate} sampai ${visible[visible.length - 1].targetDate}`}
          onMouseMove={(e) =>
            updateIndexFromClientX(e.clientX, e.currentTarget)
          }
          onClick={(e) => updateIndexFromClientX(e.clientX, e.currentTarget)}
          onTouchMove={(e) => {
            if (e.touches[0]) {
              updateIndexFromClientX(e.touches[0].clientX, e.currentTarget);
            }
          }}
        >
          {/* Horizontal gridlines & Y labels */}
          {yTicks.map((val, idx) => {
            const y = yOf(val);
            return (
              <g key={idx}>
                <line
                  x1={PAD.left}
                  x2={SVG_W - PAD.right}
                  y1={y}
                  y2={y}
                  stroke="var(--border-hairline)"
                  strokeWidth="1"
                />
                <text
                  x={PAD.left - 10}
                  y={y + 4}
                  textAnchor="end"
                  fill="var(--text-secondary)"
                  fontSize="11"
                  fontFamily="var(--font-mono)"
                >
                  ${val.toFixed(val >= 100 ? 0 : 1)}
                </text>
              </g>
            );
          })}

          {/* X axis labels */}
          {xTicks.map((tick, idx) => (
            <text
              key={idx}
              x={xOf(tick.idx)}
              y={SVG_H - 12}
              textAnchor={
                idx === 0
                  ? "start"
                  : idx === xTicks.length - 1
                  ? "end"
                  : "middle"
              }
              fill="var(--text-secondary)"
              fontSize="11"
              fontFamily="var(--font-mono)"
            >
              {tick.label}
            </text>
          ))}

          {/* Baseline Naive optional line */}
          {showBaseline && (
            <path
              d={basePath}
              fill="none"
              stroke="var(--chart-baseline)"
              strokeWidth="1.5"
              strokeDasharray="4 4"
            />
          )}

          {/* Actual price line */}
          <path
            d={actualPath}
            fill="none"
            stroke="var(--chart-actual)"
            strokeWidth="2"
          />

          {/* Ridge predicted price line */}
          <path
            d={predPath}
            fill="none"
            stroke="var(--chart-pred)"
            strokeWidth="2"
            strokeDasharray={range === "60d" ? "6 3" : undefined}
          />

          {/* Active inspection marker */}
          <line
            x1={xOf(safeIndex)}
            x2={xOf(safeIndex)}
            y1={PAD.top}
            y2={SVG_H - PAD.bottom}
            stroke="var(--border-control)"
            strokeWidth="1"
            strokeDasharray="3 3"
          />
          <circle
            cx={xOf(safeIndex)}
            cy={yOf(inspected.actual)}
            r="4.5"
            fill="var(--chart-actual)"
            stroke="var(--bg-surface)"
            strokeWidth="1.5"
          />
          <circle
            cx={xOf(safeIndex)}
            cy={yOf(inspected.predicted)}
            r="4.5"
            fill="var(--chart-pred)"
            stroke="var(--bg-surface)"
            strokeWidth="1.5"
          />
        </svg>
      </div>

      <div className="chart-scrubber">
        <label htmlFor="chart-day-scrubber">Inspeksi tanggal dengan keyboard/sentuh:</label>
        <input
          id="chart-day-scrubber"
          type="range"
          min={0}
          max={visible.length - 1}
          value={safeIndex}
          onChange={(e) => setActiveIndex(Number(e.target.value))}
          aria-valuetext={`${inspected.targetDate}, Aktual ${formatUsd(
            inspected.actual,
            2
          )}, Prediksi ${formatUsd(inspected.predicted, 2)}`}
        />
        <span className="mono">{inspected.targetDate}</span>
      </div>

      <div className="chart-legend" aria-label="Legenda grafik">
        <span className="legend-item">
          <span
            className="legend-swatch"
            style={{ backgroundColor: "var(--chart-actual)" }}
          />
          Harga Aktual (Next_Close)
        </span>
        <span className="legend-item">
          <span
            className="legend-swatch"
            style={{ backgroundColor: "var(--chart-pred)" }}
          />
          Prediksi Ridge Fitur Terpilih
        </span>
        {showBaseline && (
          <span className="legend-item">
            <span
              className="legend-swatch"
              style={{
                borderTop: "2px dashed var(--chart-baseline)",
                height: 0,
              }}
            />
            Baseline Naive (Close hari sebelumnya)
          </span>
        )}
      </div>
    </div>
  );
}
