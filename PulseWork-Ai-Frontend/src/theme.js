// One place for the terminal theme. Change a style here and every page updates.
export const heading = "font-display";

// Button variants:  className={`${btn.base} ${btn.primary}`}
export const btn = {
  base: "inline-flex items-center justify-center gap-2 rounded border px-5 py-2.5 font-display text-[13px] font-semibold tracking-wide transition-colors duration-150 ease-out focus-visible:outline-2 focus-visible:outline-primary disabled:cursor-wait disabled:opacity-60",
  primary: "border-primary bg-transparent text-primary shadow-[0_0_12px_rgba(0,255,156,0.15)] hover:bg-primary hover:text-on-primary",
  outline: "border-outline text-on-surface hover:border-primary hover:text-primary",
  ghost: "border-transparent text-on-surface-muted hover:text-primary",
};

// Panel look
export const card = "rounded border border-outline bg-surface-subtle";

// Small uppercase label above headings
export const label = "font-display text-[11px] font-medium uppercase tracking-[0.08em]";

// Look for <select>, <textarea> and date inputs
export const fieldClass =
  "w-full rounded border border-outline bg-surface px-4 py-3 text-sm text-on-surface outline-none transition-colors duration-150 placeholder:text-muted focus:border-primary focus:ring-2 focus:ring-primary/20 [color-scheme:dark] [&>option]:bg-surface-subtle";

// [HEALTHY] [WARNING] [CRITICAL] tags
export const statusText = {
  HEALTHY: "text-status-green",
  WARNING: "text-status-yellow",
  CRITICAL: "text-status-red",
  ACTIVE: "text-primary",
  OK: "text-primary",
};
export const statusColor = { HEALTHY: "#00FF9C", WARNING: "#FBBF24", CRITICAL: "#FF4D4D" };
