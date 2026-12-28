import type { NvdaModelData } from "../types";

export interface SimulatorInput {
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

export interface FeatureBreakdown {
  name: string;
  rawValue: number;
  unit: string;
  zScore: number;
  coefficient: number;
  contributionUsd: number;
}

export interface SimulationResult {
  predictedNextClose: number;
  deltaUsd: number;
  deltaPct: number;
  features: FeatureBreakdown[];
  intercept: number;
}

export interface ValidationErrors {
  open?: string;
  high?: string;
  low?: string;
  close?: string;
  volume?: string;
}

const FEATURE_UNITS: Record<string, string> = {
  Close: "USD",
  Daily_Return: "%",
  Volatility_20: "%",
  Volume_Log: "ln(1+vol)",
  Intraday_Range: "%",
  Open_Close_Change: "%",
};

function sampleStd(values: number[]): number {
  const n = values.length;
  const mean = values.reduce((acc, v) => acc + v, 0) / n;
  const variance =
    values.reduce((acc, v) => acc + (v - mean) * (v - mean), 0) / (n - 1);
  return Math.sqrt(variance);
}

export function validateSimulatorInputs(raw: {
  open: string;
  high: string;
  low: string;
  close: string;
  volume: string;
}): { parsed: SimulatorInput | null; errors: ValidationErrors } {
  const errors: ValidationErrors = {};

  const parsePositive = (
    val: string,
    label: string,
    key: keyof ValidationErrors
  ): number | null => {
    if (val.trim() === "") {
      errors[key] = `${label} wajib diisi.`;
      return null;
    }
    const num = Number(val);
    if (!Number.isFinite(num) || num <= 0) {
      errors[key] = `${label} harus berupa angka lebih besar dari 0.`;
      return null;
    }
    return num;
  };

  const open = parsePositive(raw.open, "Harga Open", "open");
  const high = parsePositive(raw.high, "Harga High", "high");
  const low = parsePositive(raw.low, "Harga Low", "low");
  const close = parsePositive(raw.close, "Harga Close", "close");

  let volume: number | null = null;
  if (raw.volume.trim() === "") {
    errors.volume = "Volume perdagangan wajib diisi.";
  } else {
    const v = Number(raw.volume);
    if (!Number.isFinite(v) || v < 0) {
      errors.volume = "Volume harus berupa angka 0 atau lebih besar.";
    } else {
      volume = v;
    }
  }

  if (high !== null && low !== null && high < low) {
    errors.high = "Harga High tidak boleh lebih kecil dari harga Low.";
  }
  if (high !== null && open !== null && high < open) {
    errors.high = "Harga High minimal sama dengan harga Open.";
  }
  if (high !== null && close !== null && high < close) {
    errors.high = "Harga High minimal sama dengan harga Close.";
  }
  if (low !== null && open !== null && low > open) {
    errors.low = "Harga Low tidak boleh lebih besar dari harga Open.";
  }
  if (low !== null && close !== null && low > close) {
    errors.low = "Harga Low tidak boleh lebih besar dari harga Close.";
  }

  if (
    Object.keys(errors).length > 0 ||
    open === null ||
    high === null ||
    low === null ||
    close === null ||
    volume === null
  ) {
    return { parsed: null, errors };
  }

  return {
    parsed: { open, high, low, close, volume },
    errors: {},
  };
}

export function runRidgeSimulation(
  model: NvdaModelData["model"],
  input: SimulatorInput,
  prevClose: number,
  prior19Returns: number[]
): SimulationResult {
  const dailyReturn = ((input.close - prevClose) / prevClose) * 100;
  const volatility20 = sampleStd([...prior19Returns, dailyReturn]);
  const volumeLog = Math.log1p(input.volume);
  const intradayRange = ((input.high - input.low) / input.close) * 100;
  const openCloseChange = ((input.close - input.open) / input.open) * 100;

  const rawByFeature: Record<string, number> = {
    Close: input.close,
    Daily_Return: dailyReturn,
    Volatility_20: volatility20,
    Volume_Log: volumeLog,
    Intraday_Range: intradayRange,
    Open_Close_Change: openCloseChange,
  };

  let predicted = model.intercept;
  const features: FeatureBreakdown[] = model.features.map((name, idx) => {
    const rawValue = rawByFeature[name];
    const zScore = (rawValue - model.scalerMean[idx]) / model.scalerScale[idx];
    const coefficient = model.coefficients[idx];
    const contributionUsd = coefficient * zScore;
    predicted += contributionUsd;
    return {
      name,
      rawValue,
      unit: FEATURE_UNITS[name] ?? "",
      zScore,
      coefficient,
      contributionUsd,
    };
  });

  const deltaUsd = predicted - input.close;
  const deltaPct = (deltaUsd / input.close) * 100;

  return {
    predictedNextClose: predicted,
    deltaUsd,
    deltaPct,
    features,
    intercept: model.intercept,
  };
}

export function formatUsd(val: number, decimals = 2): string {
  return `$${val.toLocaleString("en-US", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  })}`;
}

export function formatSignedUsd(val: number, decimals = 4): string {
  const sign = val >= 0 ? "+" : "-";
  return `${sign}$${Math.abs(val).toLocaleString("en-US", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  })}`;
}

export function formatSignedPct(val: number, decimals = 2): string {
  const sign = val >= 0 ? "+" : "";
  return `${sign}${val.toFixed(decimals)}%`;
}
