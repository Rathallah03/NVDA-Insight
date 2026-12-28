export interface TeamMember {
  name: string;
  nim: string;
  role: string;
}

export interface VerificationSample {
  inputDate: string;
  targetDate: string;
  actual: number;
  predicted: number;
}

export interface HistoricalPreset {
  id: string;
  label: string;
  note: string;
  date: string;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
  prev_close: number;
  prior_19_returns: number[];
  actual_next_close: number | null;
  actual_next_date: string | null;
}

export interface MetricsBlock {
  mae: number;
  median_ae: number;
  rmse: number;
  mape: number;
  r2: number;
  dir_acc?: number | null;
}

export interface ModelComparisonRow {
  model: string;
  features: number;
  maxVif: number;
  mae: number;
  rmse: number;
  r2: number;
  dirAcc: number | null;
  selected: boolean;
}

export interface VifBeforeRow {
  feature: string;
  vif: number;
  corr: number;
  status: string;
}

export interface VifAfterRow {
  feature: string;
  vif: number;
}

export interface YearlyRow {
  year: number;
  days: number;
  meanActual: number;
  maeFinal: number;
  rmseFinal: number;
  mapeFinal: number;
  maeBaseline: number;
  beatsBaseline: boolean;
}

export interface FoldRow {
  fold: number;
  trainSize: number;
  valSize: number;
  baseMae: number;
  modelMae: number;
  baseRmse: number;
  modelRmse: number;
  baseMape: number;
  modelMape: number;
  baseR2: number;
  modelR2: number;
}

export interface CvAggregate {
  maeMean: number;
  maeStd: number;
  rmseMean: number;
  rmseStd: number;
  mapeMean: number;
  mapeStd: number;
  r2Mean: number;
  r2Std: number;
}

export interface TestSeriesPoint {
  date: string;
  targetDate: string;
  closeToday: number;
  actual: number;
  predicted: number;
  baseline: number;
  error: number;
  errorPct: number;
  volatility20: number;
}

export interface VolatilityRegimeRow {
  regime: string;
  days: number;
  mae: number;
  rmse: number;
  mape: number;
}

export interface NvdaModelData {
  project: {
    name: string;
    subtitle: string;
    course: string;
    group: string;
    repoUrl: string;
    members: TeamMember[];
  };
  dataset: {
    source: string;
    rawRows: number;
    modelingRows: number;
    trainRows: number;
    testRows: number;
    rawStartDate: string;
    rawEndDate: string;
    trainStartDate: string;
    trainEndDate: string;
    testStartDate: string;
    testEndDate: string;
    distributionShift: {
      trainMean: number;
      trainMax: number;
      testMean: number;
      testMax: number;
      maxMultiplier: number;
    };
  };
  model: {
    name: string;
    alpha: number;
    features: string[];
    scalerMean: number[];
    scalerScale: number[];
    coefficients: number[];
    intercept: number;
    closeSlopeUnscaled: number;
    verificationSamples: VerificationSample[];
  };
  liveForecast: {
    date: string;
    open: number;
    high: number;
    low: number;
    close: number;
    volume: number;
    predictedNextClose: number;
    deltaUsd: number;
    deltaPct: number;
    features: Record<string, number>;
  };
  presets: HistoricalPreset[];
  metrics: {
    final: MetricsBlock;
    baseline: MetricsBlock;
    maeImprovementUsd: number;
    rmseImprovementUsd: number;
    confusionMatrix: {
      tp: number;
      fp: number;
      tn: number;
      fn: number;
      flatDaysExcluded: number;
      evaluatedDays: number;
    };
    residualDiagnostics: {
      mean_bias: number;
      std: number;
      min: number;
      max: number;
      skewness: number;
      kurtosis: number;
      autocorr_lag1: number;
      autocorr_lag5: number;
    };
    volatilityRegimes: VolatilityRegimeRow[];
    volatilityMedian: number;
    modelComparison: ModelComparisonRow[];
    vifBefore: VifBeforeRow[];
    vifAfter: VifAfterRow[];
    yearlyEvaluation: YearlyRow[];
    cv5Fold: {
      folds: FoldRow[];
      baseline: CvAggregate;
      model: CvAggregate;
    };
    worst10: TestSeriesPoint[];
  };
  testSeries: TestSeriesPoint[];
}
