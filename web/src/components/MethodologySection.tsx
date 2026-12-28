import type { NvdaModelData } from "../types";
import { formatUsd } from "../lib/ridgeMath";

interface MethodologySectionProps {
  data: NvdaModelData;
}

export function MethodologySection({ data }: MethodologySectionProps) {
  const { dataset, project } = data;
  const shift = dataset.distributionShift;

  return (
    <section id="metodologi" className="page-section">
      <div className="container">
        <div className="section-header">
          <p className="section-kicker">04 / BATASAN & TIM PENELITI</p>
          <h2>Keterbatasan Model, Arah Pengembangan, dan Kelompok 9</h2>
          <p className="lead-text">
            Evaluasi kritis dari Bab 9 notebook untuk menjaga interpretasi hasil
            prediksi tetap objektif dan sesuai kaidah ilmiah.
          </p>
        </div>

        <div className="editorial-grid">
          <div>
            <h3>Empat Keterbatasan Utama (Bab 9C)</h3>
            <ul className="plain-list">
              <li>
                <strong>Pergeseran Distribusi Harga (Distribution Shift)</strong>
                <p>
                  Harga penutupan rata-rata pada data latih ({dataset.trainStartDate}{" "}
                  s.d. {dataset.trainEndDate}) hanya{" "}
                  <span className="mono">{formatUsd(shift.trainMean, 2)}</span>{" "}
                  dengan maksimum{" "}
                  <span className="mono">{formatUsd(shift.trainMax, 2)}</span>,
                  sedangkan pada data uji melonjak ke rata-rata{" "}
                  <span className="mono">{formatUsd(shift.testMean, 2)}</span>{" "}
                  dan maksimum{" "}
                  <span className="mono">{formatUsd(shift.testMax, 2)}</span> (
                  {shift.maxMultiplier}x batas atas data latih). Model linear
                  harus melakukan ekstrapolasi skala besar sehingga error
                  nominal USD membesar di level harga tinggi.
                </p>
              </li>
              <li>
                <strong>Bias Arah Naik (Bullish Drift Bias)</strong>
                <p>
                  Tren historis NVIDIA yang naik kuat membuat slope pada Close
                  berada sedikit di atas 1, sehingga model hampir selalu
                  memprediksi Next_Close sedikit lebih tinggi dari Close hari
                  ini (recall kelas Turun = 0%).
                </p>
              </li>
              <li>
                <strong>Hanya Mengandalkan Data OHLCV</strong>
                <p>
                  Model tidak menerima laporan laba (earnings), rilis produk,
                  kebijakan suku bunga, atau sentimen berita pasar. Saat terjadi
                  market shock seperti 27 Januari 2025 (-20.62%), data harga
                  sehari sebelumnya tidak mampu memberi sinyal dini.
                </p>
              </li>
              <li>
                <strong>Asumsi Linearitas & Dominasi Close</strong>
                <p>
                  Prediksi harga nominal sangat didominasi oleh Close hari ini,
                  sedangkan hubungan antara volatilitas, volume, dan perubahan
                  harga esok hari sering kali bersifat non-linear.
                </p>
              </li>
            </ul>

            <h3 style={{ marginTop: 28 }}>Rencana Pengembangan Lanjutan (Bab 9D)</h3>
            <p className="lead-text">
              Pengembangan berikutnya diarahkan pada perubahan target menjadi
              daily return atau log-return untuk mengurangi efek non-stationarity,
              pengujian model non-linear dan sekuensial (XGBoost, LightGBM, LSTM),
              penerapan walk-forward retraining berkala, serta penambahan fitur
              indeks semikonduktor (SOX/NASDAQ) dan sentimen berita.
            </p>
          </div>

          <div className="team-panel">
            <h3>{project.group}: {project.name}</h3>
            <p className="ledger-subtitle">{project.course}</p>

            <div style={{ marginBottom: 16 }}>
              <div className="ledger-row" style={{ borderTop: "none" }}>
                <span className="ledger-key">Sumber Dataset</span>
                <span className="mono">{dataset.source}</span>
              </div>
              <div className="ledger-row">
                <span className="ledger-key">Rentang Observasi</span>
                <span className="mono">
                  {dataset.rawStartDate} s.d. {dataset.rawEndDate}
                </span>
              </div>
              <div className="ledger-row">
                <span className="ledger-key">Split Kronologis (80/20)</span>
                <span className="mono">
                  {dataset.trainRows.toLocaleString("id-ID")} Train /{" "}
                  {dataset.testRows.toLocaleString("id-ID")} Test
                </span>
              </div>
            </div>

            <h3 style={{ marginTop: 18 }}>Anggota Kelompok</h3>
            {project.members.map((member) => (
              <div key={member.nim} className="member-row">
                <div className="member-top">
                  <span className="member-name">{member.name}</span>
                  <span className="member-nim">{member.nim}</span>
                </div>
                <p className="member-role">{member.role}</p>
              </div>
            ))}

            <div className="ledger-actions">
              <a
                href={project.repoUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="btn-accent"
              >
                Buka Repositori GitHub
              </a>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
