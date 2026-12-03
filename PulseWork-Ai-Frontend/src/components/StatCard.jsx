import { motion } from "framer-motion";
import { card, label, statusText } from "@/theme";

// Tiny line that shows the recent trend. `points` is a list of numbers 0-100.
function Sparkline({ points = [], color }) {
  if (!Array.isArray(points) || points.length < 2) return null;
  const step = 60 / (points.length - 1);
  const line = points.map((p, i) => `${2 + i * step},${22 - (Math.max(0, Math.min(100, Number(p) || 0)) / 100) * 20}`).join(" ");
  return (
    <svg viewBox="0 0 64 24" className="h-6 w-16" aria-hidden="true">
      <polyline fill="none" stroke={color} strokeWidth="2" points={line} />
    </svg>
  );
}

// One metric tile on the dashboard: label, [TAG], big number, sparkline
function StatCard({ label: title, tag, value, unit = "%", trend, color = "#00FF9C", delay = 0 }) {
  return (
    <motion.article
      initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.2, delay }}
      className={`${card} p-5`}
    >
      <div className="flex items-center justify-between">
        <span className={`${label} text-on-surface-muted`}>{title}</span>
        {tag && <span className={`${label} ${statusText[tag] || "text-primary"}`}>[{tag}]</span>}
      </div>
      <div className="mt-3 flex items-end justify-between">
        <p className="font-display text-[28px] font-bold leading-none tracking-tight sm:text-[38px]">{value}{unit}</p>
        <Sparkline points={trend} color={color} />
      </div>
    </motion.article>
  );
}
export default StatCard;
