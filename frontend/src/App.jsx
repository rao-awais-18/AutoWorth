import * as tf from "@tensorflow/tfjs";
import * as cocoSsd from "@tensorflow-models/coco-ssd";
import React, { useEffect, useMemo, useState } from "react";
import {
  Calculator,
  Download,
  SlidersHorizontal,
  TrendingDown,
  MapPin,
  Receipt,
  ThumbsUp,
  ThumbsDown,
  AlertTriangle,
  Upload,
  Wand2,
  GitCompare,
  BarChart3,
  ChevronDown,
  ChevronUp,
  Eye,
  Trophy,
  X,
  ExternalLink,
  Mail,
} from "lucide-react";
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  PieChart,
  Pie,
  Cell,
} from "recharts";
import { removeBackground } from "@imgly/background-removal";
import {
  fetchMetadata,
  predictCar,
  compareCars,
  submitFeedback,
} from "./api/client";
import { AutoWorthLogo } from "./components/BrandLogo";
import { MeterDial, RadialScoreRing } from "./components/Guages";
import ExportModal from "./components/ExportModal";

const DEFAULT_CAR = {
  make: "Honda",
  model: "Civic",
  model_year: 2020,
  mileage_km: 62000,
  engine_cc: 1800,
  engine_type: "Petrol",
  transmission: "Automatic",
  registered_in: "Lahore",
  city: "Lahore",
  assembly: "Local",
  body_type: "Sedan",
  color: "White",
  feature_count: 18,
  asking_price_lacs: 50.0,
  model_name: "XGBoost",
  market_multiplier: 1.0,
};

const DEFAULT_CAR_B = {
  ...DEFAULT_CAR,
  make: "Toyota",
  model: "Corolla",
  model_year: 2019,
  mileage_km: 70000,
  asking_price_lacs: 52.0,
};

function conditionMultiplier(score) {
  if (score >= 9) return 1.04;
  if (score >= 7) return 1.0;
  if (score >= 5) return 0.94;
  return 0.85;
}

let vehicleModelPromise = null;
function getVehicleModel() {
  if (!vehicleModelPromise) {
    vehicleModelPromise = cocoSsd.load();
  }
  return vehicleModelPromise;
}

const VEHICLE_CLASSES = new Set(["car", "truck", "bus", "motorcycle"]);

async function analyzeImagesWithAWIS(urls) {
  if (!urls.length) return null;
  const model = await getVehicleModel();

  const validUrls = [];
  let rejectedCount = 0;
  let totalScore = 0;
  const detectedLabels = new Set();

  for (const url of urls.slice(0, 6)) {
    const img = new Image();
    img.crossOrigin = "anonymous";
    await new Promise((res, rej) => {
      img.onload = res;
      img.onerror = rej;
      img.src = url;
    });

    const predictions = await model.detect(img);
    const vehicleHits = predictions.filter(
      (p) => VEHICLE_CLASSES.has(p.class) && p.score >= 0.45
    );

    if (!vehicleHits.length) {
      rejectedCount++;
      continue; // Skip non-vehicle images!
    }

    validUrls.push(url);
    vehicleHits.forEach((v) => detectedLabels.add(v.class));

    // Compute brightness/contrast score ONLY for confirmed vehicles
    const canvas = document.createElement("canvas");
    canvas.width = 64;
    canvas.height = 64;
    const ctx = canvas.getContext("2d");
    ctx.drawImage(img, 0, 0, 64, 64);
    const data = ctx.getImageData(0, 0, 64, 64).data;
    let sum = 0;
    for (let i = 0; i < data.length; i += 4) {
      sum += 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
    }
    const mean = sum / (data.length / 4);
    let variance = 0;
    for (let i = 0; i < data.length; i += 4) {
      const lum = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
      variance += (lum - mean) ** 2;
    }
    const std = Math.sqrt(variance / (data.length / 4));
    let s = 7.0;
    if (mean > 85 && mean < 195) s += 0.9;
    if (std > 45) s += 0.9;
    totalScore += Math.min(9.5, Math.max(5.5, s));
  }

  if (!validUrls.length) {
    return {
      validUrls: [],
      rejectedCount,
      score: null,
      rawScore: null,
      count: 0,
      tags: [],
      error: "No vehicle detected. Please upload a clear photo of a car.",
    };
  }

  const avg = Number((totalScore / validUrls.length).toFixed(1));
  const tags = [`Detected: ${Array.from(detectedLabels).join(", ")}`];
  if (avg >= 8.5) tags.push("Clear Lighting", "Verify physical damage manually");
  else if (avg >= 7.0) tags.push("Good Visibility", "Verify physical damage manually");
  else tags.push("Low Light / Inspection Recommended");

  return {
    validUrls,
    rejectedCount,
    score: Math.round(avg),
    rawScore: avg,
    count: validUrls.length,
    tags,
    error: rejectedCount ? `${rejectedCount} non-vehicle photo(s) rejected.` : "",
  };
}

export default function App() {
  const [tab, setTab] = useState("valuate");
  const [metadata, setMetadata] = useState(null);
  const [car, setCar] = useState(DEFAULT_CAR);
  const [carB, setCarB] = useState(DEFAULT_CAR_B);
  const [result, setResult] = useState(null);
  const [compareRes, setCompareRes] = useState(null);
  const [loading, setLoading] = useState(false);
  const [showMore, setShowMore] = useState(false);
  const [conditionScore, setConditionScore] = useState(8);
  const [carImages, setCarImages] = useState([]);
  const [awisResult, setAwisResult] = useState(null);
  const [removingBg, setRemovingBg] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);
  const [feedbackSent, setFeedbackSent] = useState(false);
  const [error, setError] = useState("");
  const [activeDriverIdx, setActiveDriverIdx] = useState(null);
  const [activeYearIdx, setActiveYearIdx] = useState(1);

  useEffect(() => {
    fetchMetadata()
      .then((d) => setMetadata(d))
      .catch(() => setError("API offline. Start uvicorn on port 8000."));
  }, []);

  const runPrediction = async (payload = car) => {
    setLoading(true);
    setError("");
    setFeedbackSent(false);
    try {
      const data = await predictCar(payload);
      setResult(data);
    } catch {
      setError("Prediction failed.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    runPrediction(DEFAULT_CAR);
  }, []);

  const runComparison = async () => {
    setLoading(true);
    setError("");
    try {
      const data = await compareCars(car, carB);
      setCompareRes(data);
    } catch {
      setError("Comparison failed.");
    } finally {
      setLoading(false);
    }
  };

  const adjustedRange = useMemo(() => {
    if (!result) return { low: 0, high: 0, mid: 0 };
    const m = conditionMultiplier(conditionScore);
    return {
      low: (result.prediction.price_low_lacs * m).toFixed(2),
      high: (result.prediction.price_high_lacs * m).toFixed(2),
      mid: (result.prediction.predicted_mid_lacs * m).toFixed(2),
    };
  }, [result, conditionScore]);

  const gaugeScale = useMemo(() => {
    const low = Number(adjustedRange.low) || 0;
    const high = Number(adjustedRange.high) || 100;
    const pad = Math.max(4, (high - low) * 0.9);
    const min = Math.max(0, Math.floor(low - pad));
    const max = Math.ceil(high + pad);
    const ask = Number(car.asking_price_lacs) || Number(adjustedRange.mid);
    return { min, max, ask };
  }, [adjustedRange, car.asking_price_lacs]);

  const donutData = useMemo(() => {
    if (!result?.price_drivers) return [];
    return result.price_drivers.map((d, i) => ({
      name: d.label,
      value: Math.max(0.1, Math.abs(d.impact_lacs)),
      raw: d.impact_lacs,
      isPos: d.impact_lacs >= 0,
      color: d.impact_lacs >= 0 ? "#10B981" : "#F43F5E",
      idx: i,
    }));
  }, [result]);

  const netDriverImpact = useMemo(() => {
    if (!result?.price_drivers) return 0;
    return result.price_drivers.reduce((acc, d) => acc + d.impact_lacs, 0);
  }, [result]);

  const sellInsight = useMemo(() => {
    if (!result?.depreciation_forecast) return "";
    const f = result.depreciation_forecast;
    const drop1 = (f[0].price_lacs - f[1].price_lacs).toFixed(1);
    const drop3 = (f[2].price_lacs - f[3].price_lacs).toFixed(1);
    return Number(drop1) > Number(drop3)
      ? `Hold 2–3 yrs: Yr 1 drop (-${drop1}L) > Yr 3 drop (-${drop3}L)`
      : `Steady drop (~${drop1}L–${drop3}L/yr)`;
  }, [result]);

  const compareWinner = useMemo(() => {
    if (!compareRes) return null;
    const a = compareRes.car_a;
    const b = compareRes.car_b;
    const scoreA =
      a.prediction.confidence_score * 0.4 +
      (a.depreciation_forecast[3]?.price_lacs /
        Math.max(1, a.prediction.predicted_mid_lacs)) *
        60;
    const scoreB =
      b.prediction.confidence_score * 0.4 +
      (b.depreciation_forecast[3]?.price_lacs /
        Math.max(1, b.prediction.predicted_mid_lacs)) *
        60;
    const winner = scoreA >= scoreB ? "A" : "B";
    const wTitle =
      winner === "A"
        ? `${car.make} ${car.model} ${car.model_year}`
        : `${carB.make} ${carB.model} ${carB.model_year}`;
    const wData = winner === "A" ? a : b;
    const lData = winner === "A" ? b : a;
    const reasons = [];
    if (
      wData.prediction.confidence_score > lData.prediction.confidence_score
    ) {
      reasons.push(
        `Higher model confidence (${wData.prediction.confidence_score}% vs ${lData.prediction.confidence_score}%)`,
      );
    }
    const retW = (
      (wData.depreciation_forecast[3]?.price_lacs /
        wData.prediction.predicted_mid_lacs) *
      100
    ).toFixed(1);
    const retL = (
      (lData.depreciation_forecast[3]?.price_lacs /
        lData.prediction.predicted_mid_lacs) *
      100
    ).toFixed(1);
    reasons.push(`Stronger 3-year resale retention (${retW}% vs ${retL}%)`);
    return { title: wTitle, reasons, winner };
  }, [compareRes, car, carB]);

const handlePhotoUpload = async (e) => {
  const files = Array.from(e.target.files || []);
  if (!files.length) return;
  setError("");
  const urls = files.map((f) => URL.createObjectURL(f));
  const combined = [...carImages, ...urls].slice(0, 6);

  const vision = await analyzeImagesWithAWIS(combined);
  if (!vision || !vision.validUrls.length) {
    setError(vision?.error || "No vehicle detected in uploaded photo.");
    return;
  }

  setCarImages(vision.validUrls);
  setAwisResult(vision);
  // Keep user manual condition score (COCO-SSD only verifies vehicle presence)
  if (vision.error) setError(vision.error);
};

  const removeImage = (idx) => {
    const updated = carImages.filter((_, i) => i !== idx);
    setCarImages(updated);
    if (!updated.length) setAwisResult(null);
  };

  const handleRemoveBg = async () => {
    if (!carImages.length) return;
    setRemovingBg(true);
    try {
      const blob = await removeBackground(carImages[0]);
      const updated = [...carImages];
      updated[0] = URL.createObjectURL(blob);
      setCarImages(updated);
    } catch {
      setError("Background removal failed on primary photo.");
    } finally {
      setRemovingBg(false);
    }
  };

  const handleFeedback = async (wasAccurate) => {
    if (!result) return;
    await submitFeedback({
      ref_id: result.ref_id,
      car_summary: `${car.make} ${car.model} ${car.model_year}`,
      predicted_mid_lacs: result.prediction.predicted_mid_lacs,
      was_accurate: wasAccurate,
    });
    setFeedbackSent(true);
  };

  const verdictStyle = result
    ? result.verdict.color === "emerald"
      ? "bg-emerald-500/15 text-emerald-300 border-emerald-500/30"
      : result.verdict.color === "amber"
        ? "bg-amber-500/15 text-amber-300 border-amber-500/30"
        : "bg-rose-500/15 text-rose-300 border-rose-500/30"
    : "";

  const cardClass = "rounded-2xl border border-slate-800 bg-[#111827]";
  const inputClass =
    "w-full rounded-xl border border-slate-700 bg-[#0B1220] px-3 py-2 text-slate-100 placeholder-slate-500 outline-none transition focus:border-sky-400 focus:ring-2 focus:ring-sky-400/20";

  return (
    <div className="flex min-h-screen flex-col overflow-x-hidden bg-[#0B1220] text-slate-100">
      {/* Header */}
      <header className="sticky top-0 z-30 border-b border-slate-800 bg-[#0F172A]/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2 px-3 py-2.5 sm:flex-nowrap sm:gap-4 sm:px-4 sm:py-3">
<button
            type="button"
            onClick={() => { window.location.href = "/"; }}
            className="flex cursor-pointer items-center gap-3 focus:outline-none"
            title="Reset & Go to Valuate"
          >
            <AutoWorthLogo size={42} zoom="scale-125" />
            <h1 className="font-brand text-2xl tracking-wide text-white">
              Auto<span className="text-sky-400">Worth</span>
            </h1>
          </button>

          <nav className="order-3 flex w-full items-center justify-center gap-1 rounded-xl border border-slate-800 bg-[#0B1220] p-1 text-xs sm:order-none sm:w-auto">
            {[
              { id: "valuate", label: "Valuate", icon: Calculator },
              { id: "compare", label: "Compare", icon: GitCompare },
              { id: "models", label: "Models", icon: BarChart3 },
            ].map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                onClick={() => {
                  setTab(id);
                  if (id === "compare" && !compareRes) runComparison();
                }}
                className={`flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 font-semibold transition ${
                  tab === id
                    ? "bg-sky-500 text-slate-950 shadow-sm"
                    : "text-slate-400 hover:text-white"
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {label}
              </button>
            ))}
          </nav>

          <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-sky-400/40 bg-sky-500/10 font-heading text-xs font-bold tracking-tight text-sky-300">
            A/&gt;
          </span>
        </div>
      </header>

      {/* Main */}
      <main className="mx-auto w-full max-w-6xl flex-1 space-y-5 px-4 py-6">
        {error && (
          <div className="flex items-center gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-2.5 text-xs text-rose-300">
            <AlertTriangle className="h-4 w-4 shrink-0" /> {error}
          </div>
        )}

        {/* ================= TAB 1: VALUATE ================= */}
        {tab === "valuate" && (
          <>
            {/* Search Bar */}
            <div className="mb-4 border-b border-slate-800 pb-3">
              <h2 className="text-base font-bold text-white">
                Enter Car Details to Get a Dedicated Prediction
              </h2>
              <p className="mt-0.5 text-xs text-slate-400">
                Fill in the specs below and click Analyze for an instant AI
                market valuation.
              </p>
            </div>
            <section className={`${cardClass} p-5`}>
              <div className="grid grid-cols-2 gap-3 text-xs sm:grid-cols-3 lg:grid-cols-6">
                <div>
                  <label className="mb-1 block text-slate-400">Make</label>
                  <input
                    value={car.make}
                    onChange={(e) => setCar({ ...car, make: e.target.value })}
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-slate-400">Model</label>
                  <input
                    value={car.model}
                    onChange={(e) => setCar({ ...car, model: e.target.value })}
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-slate-400">Year</label>
                  <input
                    type="number"
                    value={car.model_year}
                    onChange={(e) =>
                      setCar({ ...car, model_year: (e.target.value === "" ? "" : Number(e.target.value)) })
                    }
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-slate-400">
                    Mileage (km)
                  </label>
                  <input
                    type="number"
                    value={car.mileage_km}
                    onChange={(e) =>
                      setCar({ ...car, mileage_km: (e.target.value === "" ? "" : Number(e.target.value)) })
                    }
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-sky-400">
                    Asking (Lacs)
                  </label>
                  <input
                    type="number"
                    step="0.5"
                    value={car.asking_price_lacs}
                    onChange={(e) =>
                      setCar({
                        ...car,
                        asking_price_lacs: (e.target.value === "" ? "" : Number(e.target.value)),
                      })
                    }
                    className={`${inputClass} border-sky-500/40 font-mono font-semibold text-sky-200`}
                  />
                </div>
                <div className="flex items-end gap-2">
                  <button
                    onClick={() => runPrediction(car)}
                    disabled={loading}
                    className="flex h-[38px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-sky-500 text-xs font-bold text-slate-950 transition hover:bg-sky-400 disabled:opacity-50"
                  >
                    <Calculator className="h-3.5 w-3.5" />
                    {loading ? "..." : "Analyze"}
                  </button>
                  <button
                    onClick={() => setShowMore(!showMore)}
                    className="flex h-[38px] items-center justify-center rounded-xl border border-slate-700 bg-[#0B1220] px-2.5 text-slate-300 hover:border-slate-500 hover:text-white"
                    title="All Specs"
                  >
                    {showMore ? (
                      <ChevronUp className="h-4 w-4" />
                    ) : (
                      <ChevronDown className="h-4 w-4" />
                    )}
                  </button>
                </div>
              </div>

              {showMore && (
                <div className="mt-4 grid grid-cols-2 gap-3 border-t border-slate-800 pt-4 text-xs sm:grid-cols-3 lg:grid-cols-5">
                  <div>
                    <label className="mb-1 block text-slate-400">
                      Engine (cc)
                    </label>
                    <input
                      type="number"
                      value={car.engine_cc}
                      onChange={(e) =>
                        setCar({ ...car, engine_cc: (e.target.value === "" ? "" : Number(e.target.value)) })
                      }
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-slate-400">
                      Transmission
                    </label>
                    <select
                      value={car.transmission}
                      onChange={(e) =>
                        setCar({ ...car, transmission: e.target.value })
                      }
                      className={inputClass}
                    >
                      <option>Automatic</option>
                      <option>Manual</option>
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block text-slate-400">
                      Engine Type
                    </label>
                    <select
                      value={car.engine_type}
                      onChange={(e) =>
                        setCar({ ...car, engine_type: e.target.value })
                      }
                      className={inputClass}
                    >
                      <option>Petrol</option>
                      <option>Hybrid</option>
                      <option>Diesel</option>
                      <option>CNG</option>
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block text-slate-400">City</label>
                    <input
                      value={car.city}
                      onChange={(e) => setCar({ ...car, city: e.target.value })}
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-slate-400">
                      Registered In
                    </label>
                    <input
                      value={car.registered_in}
                      onChange={(e) =>
                        setCar({ ...car, registered_in: e.target.value })
                      }
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-slate-400">
                      Assembly
                    </label>
                    <select
                      value={car.assembly}
                      onChange={(e) =>
                        setCar({ ...car, assembly: e.target.value })
                      }
                      className={inputClass}
                    >
                      <option>Local</option>
                      <option>Imported Cars</option>
                      <option>Imported</option>
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block text-slate-400">
                      Body Type
                    </label>
                    <select
                      value={car.body_type}
                      onChange={(e) =>
                        setCar({ ...car, body_type: e.target.value })
                      }
                      className={inputClass}
                    >
                      <option>Sedan</option>
                      <option>Hatchback</option>
                      <option>SUV</option>
                      <option>Crossover</option>
                      <option>Mini Van</option>
                      <option>MPV</option>
                      <option>Double Cabin</option>
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block text-slate-400">Color</label>
                    <input
                      value={car.color}
                      onChange={(e) =>
                        setCar({ ...car, color: e.target.value })
                      }
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-slate-400">
                      Car Features Count
                    </label>
                    <input
                      type="number"
                      min="0"
                      max="40"
                      value={car.feature_count}
                      onChange={(e) =>
                        setCar({
                          ...car,
                          feature_count: (e.target.value === "" ? "" : Number(e.target.value)),
                        })
                      }
                      className={inputClass}
                    />
                  </div>
                  <div className="flex items-end gap-2">
                    <label className="flex h-[38px] flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-dashed border-sky-400/50 bg-sky-500/10 px-2 text-sky-300 hover:bg-sky-500/15">
                      <Upload className="h-3.5 w-3.5" />
                      <span className="truncate font-medium">
                        {carImages.length
                          ? `Add (${carImages.length})`
                          : "Photos"}
                      </span>
                      <input
                        type="file"
                        accept="image/*"
                        multiple
                        onChange={handlePhotoUpload}
                        className="hidden"
                      />
                    </label>
                    {carImages.length > 0 && (
                      <button
                        onClick={handleRemoveBg}
                        disabled={removingBg}
                        className="flex h-[38px] items-center justify-center rounded-xl border border-slate-700 bg-[#0B1220] px-2.5 text-sky-300 hover:border-slate-500"
                        title="Remove BG on Primary Photo"
                      >
                        <Wand2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              )}

              {carImages.length > 0 && (
                <div className="mt-4 flex flex-wrap items-center justify-between gap-4 border-t border-slate-800 pt-3">
                  <div className="flex flex-wrap items-center gap-2.5">
                    {carImages.map((src, i) => (
                      <div
                        key={i}
                        className="group relative h-14 w-20 overflow-hidden rounded-lg border border-slate-700 bg-[#0B1220]"
                      >
                        <img
                          src={src}
                          alt={`Car ${i + 1}`}
                          className="h-full w-full object-cover"
                        />
                        <button
                          onClick={() => removeImage(i)}
                          className="absolute right-1 top-1 rounded-full bg-slate-950/85 p-0.5 text-white opacity-0 transition group-hover:opacity-100"
                        >
                          <X className="h-3 w-3" />
                        </button>
                        {i === 0 && (
                          <span className="absolute bottom-0 left-0 right-0 bg-sky-500 text-center text-[8px] font-bold text-slate-950">
                            CARD
                          </span>
                        )}
                      </div>
                    ))}
                  </div>

                  {awisResult && (
                    <div className="flex items-center gap-3 rounded-xl border border-sky-500/30 bg-sky-500/10 px-3.5 py-2 text-xs">
                      <Eye className="h-4 w-4 text-sky-400 shrink-0" />
                      <div>
                        <p className="font-heading text-[11px] font-bold text-white">
                          Vehicle Photo Verified
                        </p>
                        <p className="text-[10px] text-slate-300">
                          {awisResult.tags.join(" • ")} ({awisResult.count}{" "}
                          photo{awisResult.count > 1 ? "s" : ""})
                        </p>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </section>

            {result && (
              <>
                {result.prediction.low_data_warning && (
                  <div className="flex items-center gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-2 text-xs text-amber-300">
                    <AlertTriangle className="h-4 w-4 shrink-0" />
                    Low sample count ({
                      result.prediction.sample_support_count
                    }{" "}
                    listings) — wider market bracket applied.
                  </div>
                )}

                {/* TOP HERO: Tightly Attached 3-Dial Car Instrument Cluster */}
                <section className="rounded-3xl border border-slate-800 bg-gradient-to-b from-[#0F172A] to-[#0B1220] px-4 py-7 shadow-xl sm:px-6">
                  {/* Prominent Predicted Valuation Callout */}
                  <div className="mb-5 text-center">
                    <p className="text-xs font-semibold uppercase tracking-widest text-sky-400">
                      AI Predicted Market Value
                    </p>
                    <div className="mt-1 flex flex-wrap items-center justify-center gap-3">
                      <span className="font-mono text-3xl font-extrabold tracking-tight text-white sm:text-4xl">
                        PKR {adjustedRange.low} – {adjustedRange.high} L
                      </span>
                      <span
                        className={`inline-flex rounded-full border px-3 py-1 text-xs font-bold ${verdictStyle}`}
                      >
                        {result.verdict.status}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-slate-300">
                      Mid Estimate:{" "}
                      <strong className="font-mono text-white">
                        {adjustedRange.mid} L
                      </strong>
                      <span className="mx-2 text-slate-600">•</span>
                      Your Asking:{" "}
                      <strong className="font-mono text-sky-300">
                        {car.asking_price_lacs} L
                      </strong>{" "}
                      <span className="text-slate-400">
                        ({result.verdict.diff_pct > 0 ? "+" : ""}
                        {result.verdict.diff_pct}%)
                      </span>
                    </p>
                  </div>

                  {/* Attached Instrument Cluster (Stacks cleanly on mobile) */}
                  <div className="flex flex-col items-center justify-center md:flex-row md:items-end">
                    {/* Left Dial */}
                    <div className="z-10 flex flex-col items-center md:-mr-7 md:mb-3">
                      <MeterDial
                        value={result.prediction.confidence_score}
                        min={0}
                        max={100}
                        size={175}
                        displayValue={`${result.prediction.confidence_score}%`}
                        label="CONFIDENCE"
                        sublabel={result.prediction.model_used}
                        accent="#38BDF8"
                      />
                    </div>

                    {/* Center Main Dial */}
                    <div className="z-20 flex flex-col items-center">
                      <MeterDial
                        value={gaugeScale.ask}
                        min={gaugeScale.min}
                        max={gaugeScale.max}
                        size={245}
                        displayValue={`${car.asking_price_lacs}L`}
                        label="ASKING PRICE"
                        accent="#38BDF8"
                        zones={[
                          { from: 0, to: 0.35, color: "#10B981" },
                          { from: 0.35, to: 0.65, color: "#38BDF8" },
                          { from: 0.65, to: 1, color: "#F43F5E" },
                        ]}
                      />
                    </div>

                    {/* Right Dial */}
                    <div className="z-10 flex flex-col items-center md:-ml-7 md:mb-3">
                      <MeterDial
                        value={conditionScore}
                        min={3}
                        max={10}
                        size={175}
                        displayValue={`${conditionScore}/10`}
                        label="CONDITION"
                        sublabel={awisResult ? "Photo Verified • Manual" : "Manual Rating"}
                        accent="#10B981"
                      />
                    </div>
                  </div>

                  {/* Crisp Action Row */}
                  <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
                    <button
                      onClick={() => setExportOpen(true)}
                      className="flex items-center gap-2 rounded-xl bg-sky-500 px-5 py-2.5 text-xs font-bold text-slate-950 transition hover:bg-sky-400"
                    >
                      <Download className="h-4 w-4" /> Export Valuation Card
                    </button>
                    {!feedbackSent ? (
                      <div className="flex items-center gap-2 rounded-xl border border-slate-700 bg-[#111827] px-3 py-2 text-xs text-slate-300">
                        <span>Accurate?</span>
                        <button
                          onClick={() => handleFeedback(true)}
                          className="rounded p-0.5 hover:bg-emerald-500/20 hover:text-emerald-400"
                          title="Accurate"
                        >
                          <ThumbsUp className="h-3.5 w-3.5" />
                        </button>
                        <button
                          onClick={() => handleFeedback(false)}
                          className="rounded p-0.5 hover:bg-rose-500/20 hover:text-rose-400"
                          title="Inaccurate"
                        >
                          <ThumbsDown className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ) : (
                      <span className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs font-medium text-emerald-300">
                        Feedback Saved
                      </span>
                    )}
                  </div>
                </section>

                {/* Live Sliders Strip */}
                <div
                  className={`grid grid-cols-1 gap-5 ${cardClass} px-5 py-4 sm:grid-cols-3`}
                >
                  <div className="text-xs">
                    <div className="mb-1.5 flex justify-between">
                      <span className="flex items-center gap-1.5 text-slate-300">
                        <SlidersHorizontal className="h-3 w-3 text-sky-400" />{" "}
                        Mileage
                      </span>
                      <span className="font-mono font-semibold text-white">
                        {Number(car.mileage_km).toLocaleString()} km
                      </span>
                    </div>
                    <input
                      type="range"
                      min="0"
                      max="250000"
                      step="5000"
                      value={car.mileage_km}
                      onChange={(e) => {
                        const u = {
                          ...car,
                          mileage_km: (e.target.value === "" ? "" : Number(e.target.value)),
                        };
                        setCar(u);
                        runPrediction(u);
                      }}
                      className="w-full accent-sky-400"
                    />
                  </div>
                  <div className="text-xs">
                    <div className="mb-1.5 flex justify-between">
                      <span className="text-slate-300">Model Year</span>
                      <span className="font-mono font-semibold text-white">
                        {car.model_year}
                      </span>
                    </div>
                    <input
                      type="range"
                      min="2000"
                      max="2023"
                      step="1"
                      value={car.model_year}
                      onChange={(e) => {
                        const u = {
                          ...car,
                          model_year: (e.target.value === "" ? "" : Number(e.target.value)),
                        };
                        setCar(u);
                        runPrediction(u);
                      }}
                      className="w-full accent-sky-400"
                    />
                  </div>
                  <div className="text-xs">
                    <div className="mb-1.5 flex justify-between">
                      <span className="text-slate-300">Condition Rating</span>
                      <span className="font-mono font-semibold text-emerald-400">
                        {conditionScore}/10
                      </span>
                    </div>
                    <input
                      type="range"
                      min="3"
                      max="10"
                      step="1"
                      value={conditionScore}
                      onChange={(e) =>
                        setConditionScore((e.target.value === "" ? "" : Number(e.target.value)))
                      }
                      className="w-full accent-emerald-400"
                    />
                  </div>
                </div>

                {/* BOTTOM: Left = Interactive Timeline Curve | Right = Single Hover-Linked SHAP Donut */}
                <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
                  {/* Interactive 3-Year Depreciation Timeline */}
                  <div
                    className={`${cardClass} p-5 lg:col-span-7 flex flex-col justify-between`}
                  >
                    <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                      <h3 className="flex items-center gap-2 font-heading text-sm font-bold text-white">
                        <TrendingDown className="h-4 w-4 text-sky-400" /> 3-Year
                        Depreciation Timeline
                      </h3>
                      <span className="rounded-full bg-sky-500/15 px-3 py-0.5 text-[10px] font-medium text-sky-300">
                        {sellInsight}
                      </span>
                    </div>

                    <div className="h-[185px] w-full">
                      <ResponsiveContainer width="100%" height="100%">
                        <AreaChart data={result.depreciation_forecast}>
                          <defs>
                            <linearGradient
                              id="skyTimeline"
                              x1="0"
                              y1="0"
                              x2="0"
                              y2="1"
                            >
                              <stop
                                offset="5%"
                                stopColor="#38BDF8"
                                stopOpacity={0.3}
                              />
                              <stop
                                offset="95%"
                                stopColor="#38BDF8"
                                stopOpacity={0}
                              />
                            </linearGradient>
                          </defs>
                          <CartesianGrid
                            strokeDasharray="3 3"
                            stroke="#1E293B"
                          />
                          <XAxis
                            dataKey="label"
                            stroke="#94A3B8"
                            fontSize={12}
                          />
                          <YAxis stroke="#94A3B8" fontSize={12} unit="L" />
                          <Tooltip
                            contentStyle={{
                              backgroundColor: "#0F172A",
                              border: "1px solid #334155",
                              borderRadius: "10px",
                              fontSize: "12px",
                              color: "#F1F5F9",
                            }}
                            formatter={(v) => [`${v} L`, "Value"]}
                          />
                          <Area
                            type="monotone"
                            dataKey="price_lacs"
                            stroke="#38BDF8"
                            strokeWidth={2.5}
                            fill="url(#skyTimeline)"
                            activeDot={{
                              r: 6,
                              fill: "#38BDF8",
                              stroke: "#0F172A",
                              strokeWidth: 2,
                            }}
                          />
                        </AreaChart>
                      </ResponsiveContainer>
                    </div>

                    {/* Interactive Milestone Nodes */}
                    <div className="mt-4 grid grid-cols-4 gap-2 border-t border-slate-800 pt-3">
                      {result.depreciation_forecast.map((item, idx) => {
                        const base =
                          result.depreciation_forecast[0].price_lacs || 1;
                        const retention = (
                          (item.price_lacs / base) *
                          100
                        ).toFixed(0);
                        const active = activeYearIdx === idx;
                        return (
                          <button
                            key={item.year_offset}
                            onClick={() => setActiveYearIdx(idx)}
                            className={`rounded-xl px-2 py-2 text-center transition ${
                              active
                                ? "bg-sky-500/15 ring-1 ring-sky-400/50"
                                : "hover:bg-slate-800/60"
                            }`}
                          >
                            <p className="text-[10px] uppercase tracking-wider text-slate-400">
                              {item.label}
                            </p>
                            <p className="font-mono text-xs font-bold text-white">
                              {item.price_lacs}L
                            </p>
                            <p className="text-[9px] text-sky-400">
                              {retention}% retained
                            </p>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Single Interactive SHAP Donut Chart */}
                  <div className={`${cardClass} p-5 lg:col-span-5`}>
                    <h3 className="mb-2 font-heading text-sm font-bold text-white">
                      Price Drivers (SHAP)
                    </h3>
                    <div className="flex flex-col items-center sm:flex-row sm:items-center gap-4">
                      <div className="relative h-[190px] w-[190px] shrink-0">
                        <ResponsiveContainer width="100%" height="100%">
                          <PieChart>
                            <Pie
                              data={donutData}
                              dataKey="value"
                              nameKey="name"
                              innerRadius={56}
                              outerRadius={80}
                              paddingAngle={3}
                              stroke="none"
                              onMouseEnter={(_, idx) => setActiveDriverIdx(idx)}
                              onMouseLeave={() => setActiveDriverIdx(null)}
                            >
                              {donutData.map((entry, idx) => (
                                <Cell
                                  key={idx}
                                  fill={entry.color}
                                  opacity={
                                    activeDriverIdx === null ||
                                    activeDriverIdx === idx
                                      ? 1
                                      : 0.3
                                  }
                                  style={{ transition: "opacity 0.25s ease" }}
                                />
                              ))}
                            </Pie>
                          </PieChart>
                        </ResponsiveContainer>
                        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
                          <span className="text-[9px] uppercase tracking-wider text-slate-400">
                            Net Impact
                          </span>
                          <span
                            className={`font-mono text-lg font-bold ${netDriverImpact >= 0 ? "text-emerald-400" : "text-rose-400"}`}
                          >
                            {netDriverImpact >= 0 ? "+" : ""}
                            {netDriverImpact.toFixed(1)}L
                          </span>
                        </div>
                      </div>

                      <div className="w-full divide-y divide-slate-800 text-xs">
                        {donutData.map((d) => (
                          <div
                            key={d.idx}
                            onMouseEnter={() => setActiveDriverIdx(d.idx)}
                            onMouseLeave={() => setActiveDriverIdx(null)}
                            className={`flex cursor-pointer items-center justify-between gap-2 py-2 transition ${
                              activeDriverIdx === d.idx
                                ? "text-white"
                                : "text-slate-300"
                            }`}
                          >
                            <div className="flex items-center gap-2 min-w-0">
                              <span
                                className="h-2 w-2 shrink-0 rounded-full"
                                style={{ backgroundColor: d.color }}
                              />
                              <span className="truncate">{d.name}</span>
                            </div>
                            <span
                              className={`font-mono text-[11px] font-semibold shrink-0 ${d.isPos ? "text-emerald-400" : "text-rose-400"}`}
                            >
                              {d.isPos ? "+" : ""}
                              {d.raw}L
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Comparables & Tax */}
                <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
<div className={`${cardClass} p-5 md:col-span-2`}>
  <div className="mb-4 flex items-center justify-between gap-2">
    <div>
      <h3 className="flex items-center gap-2 text-sm font-bold text-white">
        <MapPin className="h-4 w-4 text-sky-400" />
        Similar Market Deals Found
      </h3>
      <p className="text-[11px] text-slate-400">
        Real comparable listings matched against your selected vehicle
      </p>
    </div>
    <span className="rounded-full bg-sky-500/15 px-2.5 py-0.5 font-mono text-[10px] font-bold text-sky-300">
      {result.comparables.length} MATCHES
    </span>
  </div>

  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
    {result.comparables.map((c, idx) => {
      const diff = Number((c.price_lacs - Number(adjustedRange.mid)).toFixed(1));
      const isGood = diff <= 0;
      return (
        <div
          key={idx}
          className="flex flex-col justify-between rounded-xl border border-slate-700/80 bg-[#0B1220] p-3.5 transition hover:border-sky-400/60"
        >
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="text-sm font-bold text-white">
                {c.make} {c.model} ({c.model_year})
              </p>
              <p className="mt-0.5 text-[11px] text-slate-400">
                {Number(c.mileage_km).toLocaleString()} km • {c.transmission} • {c.city}
              </p>
            </div>
            <span
              className={`rounded-md px-2 py-0.5 text-[9px] font-bold ${
                isGood
                  ? "bg-emerald-500/15 text-emerald-300"
                  : "bg-amber-500/15 text-amber-300"
              }`}
            >
              {isGood ? `${Math.abs(diff)}L BELOW` : `+${diff}L ABOVE`}
            </span>
          </div>
          <div className="mt-3 flex items-center justify-between border-t border-slate-800 pt-2">
            <span className="text-[10px] uppercase tracking-wider text-slate-500">
              Market Listing
            </span>
            <span className="font-mono text-base font-bold text-sky-400">
              PKR {c.price_lacs} L
            </span>
          </div>
        </div>
      );
    })}
  </div>
</div>

                  <div className={`${cardClass} p-5 text-xs`}>
                    <h3 className="mb-3 flex items-center gap-2 font-heading text-xs font-bold uppercase tracking-wider text-slate-400">
                      <Receipt className="h-3.5 w-3.5 text-sky-400" /> Transfer
                      Tax Est.
                    </h3>
                    <div className="divide-y divide-slate-800">
                      <div className="flex justify-between py-3">
                        <span className="text-slate-300">Filer</span>
                        <span className="font-mono font-semibold text-emerald-400">
                          ~{result.tax_estimate.filer_tax_lacs}L
                        </span>
                      </div>
                      <div className="flex justify-between py-3">
                        <span className="text-slate-300">Non-Filer</span>
                        <span className="font-mono font-semibold text-amber-400">
                          ~{result.tax_estimate.non_filer_tax_lacs}L
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              </>
            )}
          </>
        )}

        {/* ================= TAB 2: COMPARE (Dual Racing Gauges) ================= */}
        {tab === "compare" && (
          <div className="space-y-5">
{/* Compare Inputs with Full Details */}
<div className="grid grid-cols-1 gap-4 md:grid-cols-2">
  {[
    { label: "Vehicle A", state: car, setter: setCar, accent: "text-sky-400" },
    { label: "Vehicle B", state: carB, setter: setCarB, accent: "text-emerald-400" },
  ].map(({ label, state, setter, accent }) => (
    <div key={label} className={`${cardClass} p-5 text-xs`}>
      <h3 className={`mb-3 text-sm font-bold ${accent}`}>{label} — Full Specs</h3>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div>
          <label className="mb-1 block text-slate-400">Make</label>
          <input value={state.make} onChange={(e) => setter({ ...state, make: e.target.value })} className={inputClass} />
        </div>
        <div>
          <label className="mb-1 block text-slate-400">Model</label>
          <input value={state.model} onChange={(e) => setter({ ...state, model: e.target.value })} className={inputClass} />
        </div>
        <div>
          <label className="mb-1 block text-slate-400">Year</label>
          <input type="number" value={state.model_year} onChange={(e) => setter({ ...state, model_year: (e.target.value === "" ? "" : Number(e.target.value)) })} className={inputClass} />
        </div>
        <div>
          <label className="mb-1 block text-slate-400">Mileage (km)</label>
          <input type="number" value={state.mileage_km} onChange={(e) => setter({ ...state, mileage_km: (e.target.value === "" ? "" : Number(e.target.value)) })} className={inputClass} />
        </div>
        <div>
          <label className="mb-1 block text-slate-400">Engine (cc)</label>
          <input type="number" value={state.engine_cc} onChange={(e) => setter({ ...state, engine_cc: (e.target.value === "" ? "" : Number(e.target.value)) })} className={inputClass} />
        </div>
        <div>
          <label className="mb-1 block text-slate-400">Transmission</label>
          <select value={state.transmission} onChange={(e) => setter({ ...state, transmission: e.target.value })} className={inputClass}>
            <option>Automatic</option>
            <option>Manual</option>
          </select>
        </div>
        <div>
          <label className="mb-1 block text-slate-400">City</label>
          <input value={state.city} onChange={(e) => setter({ ...state, city: e.target.value })} className={inputClass} />
        </div>
        <div>
          <label className="mb-1 block text-slate-400">Asking (L)</label>
          <input type="number" step="0.5" value={state.asking_price_lacs} onChange={(e) => setter({ ...state, asking_price_lacs: (e.target.value === "" ? "" : Number(e.target.value)) })} className={inputClass} />
        </div>
      </div>
    </div>
  ))}
</div>

            <div className="flex justify-center">
              <button
                onClick={runComparison}
                disabled={loading}
                className="rounded-xl bg-sky-500 px-8 py-2.5 text-xs font-bold text-slate-950 shadow-lg hover:bg-sky-400"
              >
                {loading ? "Comparing..." : "Race Both Vehicles"}
              </button>
            </div>

           {compareRes && (
              <section className="rounded-3xl border border-slate-800 bg-gradient-to-b from-[#0F172A] to-[#0B1220] px-6 py-8 shadow-xl">
                <div className="flex flex-col items-center justify-center gap-2 md:flex-row md:gap-4">
                  {/* Gauge A */}
                  <div className={`flex flex-col items-center ${compareWinner?.winner === "A" ? "scale-105" : "opacity-85"}`}>
                    <span className="mb-2 text-xs font-bold uppercase tracking-widest text-sky-400">
                      {car.make} {car.model} {car.model_year}
                    </span>
                    <MeterDial
                      value={compareRes.car_a.prediction.confidence_score}
                      min={0}
                      max={100}
                      size={245}
                      displayValue={`${compareRes.car_a.prediction.predicted_mid_lacs}L`}
                      label={`${compareRes.car_a.prediction.confidence_score}% CONF`}
                      sublabel={`Range: ${compareRes.car_a.prediction.price_low_lacs}–${compareRes.car_a.prediction.price_high_lacs}L`}
                      accent="#38BDF8"
                    />
                    <span className="mt-2 font-mono text-xs text-slate-300">
                      Yr 3 Value: <strong className="text-white">{compareRes.car_a.depreciation_forecast[3]?.price_lacs}L</strong>
                    </span>
                  </div>

                  {/* Center VS Badge */}
                  <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full border border-slate-700 bg-[#111827] font-brand text-xl text-sky-400 shadow-lg">
                    VS
                  </div>

                  {/* Gauge B */}
                  <div className={`flex flex-col items-center ${compareWinner?.winner === "B" ? "scale-105" : "opacity-85"}`}>
                    <span className="mb-2 text-xs font-bold uppercase tracking-widest text-emerald-400">
                      {carB.make} {carB.model} {carB.model_year}
                    </span>
                    <MeterDial
                      value={compareRes.car_b.prediction.confidence_score}
                      min={0}
                      max={100}
                      size={245}
                      displayValue={`${compareRes.car_b.prediction.predicted_mid_lacs}L`}
                      label={`${compareRes.car_b.prediction.confidence_score}% CONF`}
                      sublabel={`Range: ${compareRes.car_b.prediction.price_low_lacs}–${compareRes.car_b.prediction.price_high_lacs}L`}
                      accent="#10B981"
                    />
                    <span className="mt-2 font-mono text-xs text-slate-300">
                      Yr 3 Value: <strong className="text-white">{compareRes.car_b.depreciation_forecast[3]?.price_lacs}L</strong>
                    </span>
                  </div>
                </div>
              </section>
            )}

            {compareWinner && (
              <div className="rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-5 text-center">
                <div className="flex items-center justify-center gap-2 text-emerald-300">
                  <Trophy className="h-5 w-5" />
                  <h4 className="font-heading text-base font-bold">
                    Winner: {compareWinner.title}
                  </h4>
                </div>
                <p className="mt-1.5 text-xs text-slate-200">
                  {compareWinner.reasons.join("  •  ")}
                </p>
              </div>
            )}
          </div>
        )}

        {/* ================= TAB 3: MODELS (Circular Radial R² Dials) ================= */}
        {tab === "models" && metadata && (
          <section className="rounded-3xl border border-slate-800 bg-gradient-to-b from-[#0F172A] to-[#0B1220] px-6 py-8 shadow-xl">
            <div className="mb-6 text-center">
              <h2 className="font-heading text-lg font-bold text-white">
                Model Accuracy Leaderboard
              </h2>
              <p className="text-xs text-slate-400">
                Click any radial dial to switch the active valuation engine
              </p>
            </div>
            <div className="flex flex-wrap justify-center gap-6">
              {Object.entries(metadata.metrics).map(([name, m]) => {
                const isBest = name === metadata.best_model;
                const isSelected = name === car.model_name;
                return (
                  <button
                    key={name}
                    onClick={() => {
                      const u = { ...car, model_name: name };
                      setCar(u);
                      runPrediction(u);
                      setTab("valuate");
                    }}
                    className={`group flex w-full max-w-[260px] flex-col items-center rounded-3xl border p-6 transition ${
                      isBest
                        ? "border-sky-400/50 bg-sky-500/10"
                        : "border-slate-800 bg-[#111827]/70 hover:border-slate-600"
                    } ${isSelected ? "ring-2 ring-emerald-400/60" : ""}`}
                  >
                    <div className="mb-3 flex min-h-[20px] items-center gap-1.5">
                      {isSelected && (
                        <span className="rounded-full bg-emerald-500/20 px-2.5 py-0.5 text-[9px] font-bold text-emerald-300">
                          ACTIVE
                        </span>
                      )}
                      {isBest && (
                        <span className="rounded-full bg-sky-500 px-2.5 py-0.5 text-[9px] font-bold text-slate-950">
                          BEST
                        </span>
                      )}
                    </div>

                    <RadialScoreRing
                      score={Number(m.r2)}
                      size={140}
                      stroke={11}
                      color={
                        isBest ? "#38BDF8" : isSelected ? "#10B981" : "#64748B"
                      }
                      centerText={String(m.r2)}
                      subText="R² Score"
                    />

                    <h4 className="mt-4 font-heading text-sm font-bold text-white group-hover:text-sky-300">
                      {name}
                    </h4>
                    <div className="mt-2 flex gap-4 font-mono text-[11px] text-slate-400">
                      <span>RMSE {m.rmse_lacs}L</span>
                      <span>MAE {m.mae_lacs}L</span>
                    </div>
                  </button>
                );
              })}
            </div>
          </section>
        )}
      </main>

      {/* Footer */}
      <footer className="mt-auto border-t border-slate-800 bg-[#0F172A] py-5">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-4 text-xs text-slate-400 sm:flex-row">
          <div className="flex flex-col items-center gap-1 sm:items-start">
            <span className="font-footer text-base text-slate-200">
              Generated by AutoWorth
            </span>
            <div className="flex flex-wrap items-center justify-center gap-3 text-[11px]">
              <a
                href="https://rao-awais-18.github.io/portfolio-website"
                target="_blank"
                rel="noreferrer"
                className="flex items-center gap-1 hover:text-sky-400"
              >
                Portfolio <ExternalLink className="h-3 w-3" />
              </a>
              <a
                href="mailto:raoawais.dev@gmail.com"
                className="flex items-center gap-1 hover:text-sky-400"
              >
                <Mail className="h-3 w-3" /> raoawais.dev@gmail.com
              </a>
              <a
                href="https://github.com/rao-awais-18"
                target="_blank"
                rel="noreferrer"
                className="hover:text-sky-400"
              >
                GitHub
              </a>
              <a
                href="https://www.linkedin.com/in/ali-awais-cs"
                target="_blank"
                rel="noreferrer"
                className="hover:text-sky-400"
              >
                LinkedIn
              </a>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span className="font-footer text-base text-sky-400">
              A Project by Rao Awais
            </span>
            <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-sky-400/40 bg-sky-500/10 font-heading text-[10px] font-bold text-sky-300">
              A/&gt;
            </span>
          </div>
        </div>
      </footer>

      <ExportModal
        open={exportOpen}
        onClose={() => setExportOpen(false)}
        car={car}
        result={result}
        adjustedRange={adjustedRange}
        conditionScore={conditionScore}
        carImageUrl={carImages[0] || ""}
      />
    </div>
  );
}
