import React, { useRef, useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import { toPng } from "html-to-image";
import { Download, LayoutTemplate, Smartphone } from "lucide-react";

export default function AutoWorthCard({ car, result, carImageUrl }) {
  const [layout, setLayout] = useState("horizontal");
  const [downloading, setDownloading] = useState(false);
  const cardRef = useRef(null);

  if (!result) return null;

  const { ref_id, prediction, verdict, price_drivers, depreciation_forecast } = result;
  const maxImpact = Math.max(...price_drivers.map((d) => Math.abs(d.impact_lacs)), 1);

  const verdictColor =
    verdict.color === "emerald"
      ? "text-emerald-400"
      : verdict.color === "amber"
      ? "text-amber-400"
      : verdict.color === "crimson"
      ? "text-red-400"
      : "text-slate-300";

  const qrUrl = `https://autoworth.vercel.app/?ref=${ref_id}`;

  const handleDownload = async () => {
    if (!cardRef.current) return;
    setDownloading(true);
    try {
      const dataUrl = await toPng(cardRef.current, {
        cacheBust: true,
        pixelRatio: 2,
        backgroundColor: "#000000",
      });
      const link = document.createElement("a");
      link.download = `AutoWorth-${car.make}-${car.model}-${car.model_year}-${layout}.png`;
      link.href = dataUrl;
      link.click();
    } catch (err) {
      console.error("Card export failed:", err);
    } finally {
      setDownloading(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1.5 rounded-lg border border-white/10 bg-[#0A0E14] p-1">
          <button
            onClick={() => setLayout("horizontal")}
            className={`flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition ${
              layout === "horizontal"
                ? "bg-amber-400/15 text-amber-300"
                : "text-gray-400 hover:text-white"
            }`}
          >
            <LayoutTemplate className="h-3.5 w-3.5" /> Horizontal (16:9)
          </button>
          <button
            onClick={() => setLayout("vertical")}
            className={`flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition ${
              layout === "vertical"
                ? "bg-amber-400/15 text-amber-300"
                : "text-gray-400 hover:text-white"
            }`}
          >
            <Smartphone className="h-3.5 w-3.5" /> Vertical (4:5)
          </button>
        </div>

        <button
          onClick={handleDownload}
          disabled={downloading}
          className="flex items-center gap-2 rounded-lg bg-amber-400 px-4 py-2 text-xs font-bold text-black transition hover:bg-amber-300 disabled:opacity-50"
        >
          <Download className="h-4 w-4" />
          {downloading ? "Generating PNG..." : "Download PNG Card"}
        </button>
      </div>

      {/* Responsive wrapper so the card NEVER clips on desktop or mobile */}
      <div className="w-full overflow-x-auto rounded-xl border border-white/10 bg-[#05070A] p-3">
        <div
          ref={cardRef}
          className={`mx-auto flex flex-col justify-between rounded-2xl border border-white/15 bg-black p-6 text-white ${
            layout === "horizontal" ? "w-full min-w-[680px] max-w-[820px]" : "w-full max-w-[420px]"
          }`}
        >
          {/* Header */}
          <div className="flex items-start justify-between border-b border-white/10 pb-4">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-amber-400/40 bg-amber-400/10 font-display text-base font-bold text-amber-300">
                AW
              </div>
              <div>
                <h2 className="font-display text-2xl font-bold tracking-tight text-white">
                  Auto<span className="text-amber-300">Worth</span>
                </h2>
                <p className="text-[10px] tracking-[0.2em] text-gray-400">
                  CERTIFIED ESTIMATE
                </p>
              </div>
            </div>
            <div className="text-right">
              <p className="font-mono text-xs font-semibold text-amber-300">Ref: #{ref_id}</p>
              <p className="text-[11px] text-gray-400">PakWheels-grade Market Analysis</p>
            </div>
          </div>

          {/* Body */}
          <div
            className={`my-5 grid gap-5 ${
              layout === "horizontal" ? "grid-cols-12 items-center" : "grid-cols-1"
            }`}
          >
            <div className={layout === "horizontal" ? "col-span-5" : ""}>
              <h3 className="font-display text-xl font-bold text-amber-300">
                {car.make} {car.model}{" "}
                {car.engine_cc >= 1000 ? `${(car.engine_cc / 1000).toFixed(1)}` : `${car.engine_cc}cc`}
              </h3>
              <p className="mt-1 text-xs text-gray-300">
                {car.model_year} • {Number(car.mileage_km).toLocaleString()} km • {car.city}
              </p>
              <p className="text-xs text-gray-400">
                {car.transmission} • {car.engine_type}
              </p>

              <div className="mt-2.5 inline-flex items-center gap-1 rounded border border-white/15 bg-white/5 px-2 py-0.5 text-[10px] text-gray-300">
                ✓ {carImageUrl ? "Verified Photo" : "Standard Market Profile"}
              </div>

              <div className="mt-3 flex h-[150px] items-end justify-center overflow-hidden rounded-xl bg-gradient-to-t from-white/5 to-transparent">
                {carImageUrl ? (
                  <img
                    src={carImageUrl}
                    alt={`${car.make} ${car.model}`}
                    className="max-h-[145px] w-auto object-contain object-bottom"
                  />
                ) : (
                  <div className="pb-10 text-center text-[11px] text-gray-500">
                    Upload a car photo to feature it here
                  </div>
                )}
              </div>
            </div>

            <div className={`space-y-4 ${layout === "horizontal" ? "col-span-7" : ""}`}>
              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-xl border border-white/10 bg-[#0B0F14] p-3">
                  <p className="text-[10px] font-semibold tracking-wider text-amber-300">
                    PREDICTED RANGE
                  </p>
                  <p className="mt-1 font-display text-base font-bold text-amber-200">
                    PKR {prediction.price_low_lacs} – {prediction.price_high_lacs} L
                  </p>
                  <p className="mt-0.5 text-[10px] text-gray-400">
                    Conf: {prediction.confidence_score}% ({prediction.model_used})
                  </p>
                </div>

                <div className="rounded-xl border border-white/10 bg-[#0B0F14] p-3">
                  <p className="text-[10px] font-semibold tracking-wider text-amber-300">
                    DEAL VERDICT
                  </p>
                  <p className={`mt-1 font-display text-base font-bold ${verdictColor}`}>
                    [ {verdict.status} ]
                  </p>
                  <p className="mt-0.5 text-[10px] text-gray-400">
                    {car.asking_price_lacs
                      ? `Asking: ${car.asking_price_lacs}L (${verdict.diff_pct > 0 ? "+" : ""}${verdict.diff_pct}%)`
                      : "No asking price"}
                  </p>
                </div>
              </div>

              <div>
                <p className="mb-2 text-[10px] font-semibold tracking-wider text-amber-300">
                  TOP PRICE DRIVERS (SHAP)
                </p>
                <div className="space-y-2">
                  {price_drivers.slice(0, 3).map((d, i) => {
                    const widthPct = Math.max(12, (Math.abs(d.impact_lacs) / maxImpact) * 100);
                    const isPos = d.impact_lacs >= 0;
                    return (
                      <div key={i} className="grid grid-cols-12 items-center gap-2 text-xs">
                        <div className="col-span-5 flex items-center gap-1.5 truncate text-gray-200">
                          <span
                            className={`h-2 w-2 shrink-0 rounded-full ${
                              isPos ? "bg-emerald-400" : "bg-red-400"
                            }`}
                          />
                          <span className="truncate text-[11px]">{d.label}</span>
                        </div>
                        <div className="col-span-4 h-1.5 overflow-hidden rounded-full bg-gray-800">
                          <div
                            className={`h-full rounded-full ${
                              isPos ? "bg-emerald-400" : "bg-red-400"
                            }`}
                            style={{ width: `${widthPct}%` }}
                          />
                        </div>
                        <div
                          className={`col-span-3 text-right font-mono text-[10px] font-semibold ${
                            isPos ? "text-emerald-400" : "text-red-400"
                          }`}
                        >
                          {isPos ? "+" : ""}
                          {d.impact_lacs}L
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="rounded-lg border border-white/10 bg-[#0B0F14] px-3 py-2 text-[10px]">
                <span className="mr-2 font-semibold text-amber-300">3-YR FORECAST:</span>
                {depreciation_forecast.slice(1).map((item, idx) => (
                  <span key={item.year_offset} className="text-gray-200">
                    {idx > 0 && <span className="mx-1.5 text-gray-500">→</span>}
                    {item.label}: <span className="font-semibold text-white">{item.price_lacs}L</span>
                  </span>
                ))}
              </div>
            </div>
          </div>

          {/* Footer */}
          <div className="flex items-center justify-between border-t border-white/10 pt-3">
            <p className="text-[11px] italic text-gray-400">Generated by AutoWorth</p>
            <div className="flex items-center gap-3">
              <div className="flex items-center gap-2">
                <span className="text-[11px] italic tracking-wide text-amber-300/90">
                  A Project by Rao Awais
                </span>
                <span className="flex h-6 w-6 items-center justify-center rounded-full border border-white/70 font-display text-[9px] font-bold not-italic text-white">
                  A/&gt;
                </span>
              </div>
              <div className="flex flex-col items-center gap-0.5 rounded-md border border-white/10 bg-[#0B0F14] p-1">
                <QRCodeSVG
                  value={qrUrl}
                  size={34}
                  bgColor="transparent"
                  fgColor="#E5E7EB"
                  level="M"
                />
                <span className="text-[6px] text-gray-400">Scan to verify</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
