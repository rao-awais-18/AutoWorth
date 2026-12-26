import React from "react";

export function AutoWorthLogo({ size = 44, zoom = "scale-125" }) {
  return (
    <div
      style={{ width: size, height: size }}
      className="relative flex shrink-0 items-center justify-center overflow-hidden rounded-xl"
    >
      <img
        src="/autoworth-logo.webp"
        alt="AutoWorth"
        className={`h-full w-full object-contain ${zoom}`}
      />
    </div>
  );
}

export function RaoAwaisMark({ size = "md" }) {
  const dim = size === "lg" ? "h-10 w-10 text-xs" : "h-7 w-7 text-[10px]";
  return (
    <span
      className={`inline-flex shrink-0 items-center justify-center rounded-full border border-white/75 bg-white/5 font-heading font-bold tracking-tight text-white ${dim}`}
    >
      A/&gt;
    </span>
  );
}