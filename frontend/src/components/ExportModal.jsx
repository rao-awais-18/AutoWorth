import React, { useRef, useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import { toPng } from "html-to-image";
import { jsPDF } from "jspdf";
import { X, Download, FileImage, FileText, LayoutTemplate, Smartphone } from "lucide-react";
import { AutoWorthLogo, RaoAwaisMark } from "./BrandLogo";

export default function ExportModal({ open, onClose, car, result, adjustedRange, conditionScore, carImageUrl }) {
  const [format, setFormat] = useState("png");
  const [layout, setLayout] = useState("horizontal");
  const [exporting, setExporting] = useState(false);
  const cardRef = useRef(null);

  if (!open || !result) return null;

  const { ref_id, prediction, verdict, price_drivers, depreciation_forecast } = result;
  const maxImpact = Math.max(...price_drivers.map((d) => Math.abs(d.impact_lacs)), 1);
  const qrUrl = `${window.location.origin}/?ref=${ref_id}`;
// const qrUrl = `https://autoworth.vercel.app/?ref=${ref_id}`;

  const verdictColor =
    verdict.color === "emerald"
      ? "text-emerald-400"
      : verdict.color === "amber"
      ? "text-amber-400"
      : verdict.color === "crimson"
      ? "text-rose-400"
      : "text-slate-300";

  const handleExport = async () => {
    if (!cardRef.current) return;
    setExporting(true);
    try {
      await document.fonts.ready;
      const dataUrl = await toPng(cardRef.current, {
        cacheBust: false,
        pixelRatio: 2,
        backgroundColor: "#0B1220",
      });
      const baseName = `AutoWorth-${car.make}-${car.model}-${car.model_year}-${layout}`;
      if (format === "png") {
        const link = document.createElement("a");
        link.download = `${baseName}.png`;
        link.href = dataUrl;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
      } else {
        const isHoriz = layout === "horizontal";
        const pdf = new jsPDF({
          orientation: isHoriz ? "landscape" : "portrait",
          unit: "px",
          format: isHoriz ? [860, 480] : [460, 780],
        });
        pdf.addImage(dataUrl, "PNG", 0, 0, isHoriz ? 860 : 460, isHoriz ? 480 : 780);
        pdf.save(`${baseName}.pdf`);
      }
      onClose();
    } catch (err) {
      console.error("Export failed:", err);
      alert("Export failed. Check browser console for details.");
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#070D19]/80 p-4 backdrop-blur-sm">
      {/* Export Controls Modal */}
      <div className="w-full max-w-md rounded-2xl border border-slate-800 bg-[#111827] p-5 shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-800 pb-3">
          <h3 className="font-heading text-base font-bold text-white">Export Valuation Report</h3>
          <button
            onClick={onClose}
            className="rounded-lg p-1 text-slate-400 transition hover:bg-slate-800 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-4 space-y-4 text-xs">
          <div>
            <p className="mb-2 font-medium text-slate-300">Format</p>
            <div className="grid grid-cols-2 gap-2">
              <button
                onClick={() => setFormat("png")}
                className={`flex items-center justify-center gap-2 rounded-xl border py-2.5 font-semibold transition ${
                  format === "png"
                    ? "border-sky-400 bg-sky-500/15 text-sky-300"
                    : "border-slate-700 bg-[#0B1220] text-slate-400 hover:text-white"
                }`}
              >
                <FileImage className="h-4 w-4" /> PNG Image
              </button>
              <button
                onClick={() => setFormat("pdf")}
                className={`flex items-center justify-center gap-2 rounded-xl border py-2.5 font-semibold transition ${
                  format === "pdf"
                    ? "border-sky-400 bg-sky-500/15 text-sky-300"
                    : "border-slate-700 bg-[#0B1220] text-slate-400 hover:text-white"
                }`}
              >
                <FileText className="h-4 w-4" /> PDF Document
              </button>
            </div>
          </div>

          <div>
            <p className="mb-2 font-medium text-slate-300">Layout</p>
            <div className="grid grid-cols-2 gap-2">
              <button
                onClick={() => setLayout("horizontal")}
                className={`flex items-center justify-center gap-2 rounded-xl border py-2.5 font-semibold transition ${
                  layout === "horizontal"
                    ? "border-sky-400 bg-sky-500/15 text-sky-300"
                    : "border-slate-700 bg-[#0B1220] text-slate-400 hover:text-white"
                }`}
              >
                <LayoutTemplate className="h-4 w-4" /> Horizontal (16:9)
              </button>
              <button
                onClick={() => setLayout("vertical")}
                className={`flex items-center justify-center gap-2 rounded-xl border py-2.5 font-semibold transition ${
                  layout === "vertical"
                    ? "border-sky-400 bg-sky-500/15 text-sky-300"
                    : "border-slate-700 bg-[#0B1220] text-slate-400 hover:text-white"
                }`}
              >
                <Smartphone className="h-4 w-4" /> Vertical (4:5)
              </button>
            </div>
          </div>

          <button
            onClick={handleExport}
            disabled={exporting}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-sky-500 py-3 text-xs font-bold text-slate-950 transition hover:bg-sky-400 disabled:opacity-50"
          >
            <Download className="h-4 w-4" />
            {exporting ? "Generating..." : `Download ${format.toUpperCase()} (${layout})`}
          </button>
        </div>
      </div>

      {/* Off-screen Navy & Sky Blue Valuation Card */}
      <div className="pointer-events-none fixed -left-[9999px] top-0">
        <div
          ref={cardRef}
          className={`flex flex-col justify-between rounded-2xl border border-slate-700/80 bg-gradient-to-b from-[#0F172A] to-[#0B1220] p-7 text-slate-100 ${
            layout === "horizontal" ? "h-[480px] w-[860px]" : "h-[780px] w-[460px]"
          }`}
        >
          {/* Card Header */}
          <div className="flex items-center justify-between gap-4 border-b border-slate-800 pb-4">
            <div className="flex items-center gap-3 shrink-0">
              <AutoWorthLogo size={52} zoom="scale-125" />
              <div>
                <h2 className="font-brand text-3xl leading-none tracking-wide text-white whitespace-nowrap">
                  Auto<span className="text-sky-400">Worth</span>
                </h2>
                <p className="mt-1 text-[10px] font-medium tracking-[0.2em] text-slate-400 whitespace-nowrap">
                  CERTIFIED ESTIMATE
                </p>
              </div>
            </div>
            <div className="flex flex-col items-end shrink-0 text-right">
              <p className="font-mono text-xs font-semibold text-sky-400 whitespace-nowrap">
                Ref: #{ref_id}
              </p>
              <p className="mt-1 text-[11px] text-slate-400 whitespace-nowrap">
                Pakistan Market Index
              </p>
            </div>
          </div>

          {/* Card Body */}
          <div className={`my-auto grid gap-6 py-4 ${layout === "horizontal" ? "grid-cols-12 items-center" : "grid-cols-1"}`}>
            <div className={layout === "horizontal" ? "col-span-5" : ""}>
              <h3 className="font-heading text-xl font-bold text-white whitespace-nowrap truncate">
                {car.make} {car.model}{" "}
                <span className="text-sky-400">
                  {car.engine_cc >= 1000 ? `${(car.engine_cc / 1000).toFixed(1)}` : `${car.engine_cc}cc`}
                </span>
              </h3>
              <p className="mt-1 text-xs text-slate-300 whitespace-nowrap">
                {car.model_year} • {Number(car.mileage_km).toLocaleString()} km • {car.city}
              </p>
              <p className="text-xs text-slate-400 whitespace-nowrap">
                {car.transmission} • {car.engine_type} • Cond {conditionScore}/10
              </p>

              <div className="mt-4 flex h-[175px] w-full items-center justify-center overflow-hidden rounded-xl border border-slate-700/80 bg-[#070D19]">
                {carImageUrl ? (
                  <img
                    src={carImageUrl}
                    alt={`${car.make} ${car.model}`}
                    className="h-full w-full object-cover object-center"
                  />
                ) : (
                  <AutoWorthLogo size={96} zoom="scale-125" />
                )}
              </div>
            </div>

            <div className={`space-y-4 ${layout === "horizontal" ? "col-span-7" : ""}`}>
              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-xl border border-slate-800 bg-[#111827] p-3.5">
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-sky-400 whitespace-nowrap">
                    MARKET RANGE
                  </p>
                  <p className="mt-1 font-mono text-lg font-bold text-white whitespace-nowrap">
                    PKR {adjustedRange.low} – {adjustedRange.high} L
                  </p>
                  <p className="mt-0.5 text-[10px] text-slate-400 whitespace-nowrap">
                    {prediction.confidence_score}% Conf • {prediction.model_used}
                  </p>
                </div>
                <div className="rounded-xl border border-slate-800 bg-[#111827] p-3.5">
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-sky-400 whitespace-nowrap">
                    DEAL VERDICT
                  </p>
                  <p className={`mt-1 font-heading text-lg font-bold whitespace-nowrap ${verdictColor}`}>
                    [ {verdict.status} ]
                  </p>
                  <p className="mt-0.5 text-[10px] text-slate-400 whitespace-nowrap">
                    {car.asking_price_lacs
                      ? `Ask: ${car.asking_price_lacs}L (${verdict.diff_pct > 0 ? "+" : ""}${verdict.diff_pct}%)`
                      : "No asking price"}
                  </p>
                </div>
              </div>

              <div>
                <p className="mb-2 text-[10px] font-semibold uppercase tracking-wider text-sky-400 whitespace-nowrap">
                  TOP PRICE DRIVERS
                </p>
                <div className="space-y-2">
                  {price_drivers.slice(0, 3).map((d, i) => {
                    const widthPct = Math.max(12, (Math.abs(d.impact_lacs) / maxImpact) * 100);
                    const isPos = d.impact_lacs >= 0;
                    return (
                      <div key={i} className="grid grid-cols-12 items-center gap-2 text-xs">
                        <div className="col-span-6 flex items-center gap-2 text-slate-200 min-w-0">
                          <span className={`h-2 w-2 shrink-0 rounded-full ${isPos ? "bg-emerald-400" : "bg-rose-400"}`} />
                          <span className="whitespace-nowrap text-[11px]">{d.label}</span>
                        </div>
                        <div className="col-span-3 h-1.5 overflow-hidden rounded-full bg-slate-800">
                          <div
                            className={`h-full rounded-full ${isPos ? "bg-emerald-400" : "bg-rose-400"}`}
                            style={{ width: `${widthPct}%` }}
                          />
                        </div>
                        <div className={`col-span-3 text-right font-mono text-[10px] font-semibold whitespace-nowrap ${isPos ? "text-emerald-400" : "text-rose-400"}`}>
                          {isPos ? "+" : ""}{d.impact_lacs}L
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="rounded-xl border border-slate-800 bg-[#111827] px-3.5 py-2.5 text-[11px] whitespace-nowrap">
                <span className="mr-2 font-semibold text-sky-400">3-YR FORECAST:</span>
                {depreciation_forecast.slice(1).map((item, idx) => (
                  <span key={item.year_offset} className="text-slate-300">
                    {idx > 0 && <span className="mx-1.5 text-slate-500">→</span>}
                    {item.label}: <span className="font-mono font-semibold text-white">{item.price_lacs}L</span>
                  </span>
                ))}
              </div>
            </div>
          </div>

          {/* Card Footer */}
          <div className="flex items-center justify-between gap-6 border-t border-slate-800 pt-3.5">
            <p className="font-footer text-base text-slate-300 whitespace-nowrap shrink-0">
              Generated by AutoWorth
            </p>
            <div className="flex items-center gap-5 shrink-0">
              <div className="flex items-center gap-3 shrink-0">
                <span className="font-footer text-base text-sky-400 whitespace-nowrap inline-block pr-1">
                  A Project by Rao Awais
                </span>
                <div className="shrink-0">
                  <RaoAwaisMark size="sm" />
                </div>
              </div>
              <div className="flex flex-col items-center justify-center rounded-lg border border-slate-700 bg-[#070D19] px-1.5 py-1 shrink-0">
                <QRCodeSVG value={qrUrl} size={36} bgColor="transparent" fgColor="#E2E8F0" level="M" />
                <span className="mt-0.5 text-[7px] text-slate-400 whitespace-nowrap leading-none">
                  Scan to verify
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}