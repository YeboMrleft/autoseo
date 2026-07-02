import { motion } from "framer-motion";
import { ReactNode } from "react";

interface KpiCardProps {
  label: string;
  value: string | number;
  change?: { value: number; positive: boolean };
  icon?: ReactNode;
  trend?: "up" | "down" | "stable";
}

export function KpiCard({ label, value, change, icon, trend }: KpiCardProps) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="bg-gradient-to-br from-zinc-800 to-zinc-900 border border-zinc-700 rounded-lg p-6 hover:border-indigo-500/50 transition group"
    >
      <div className="flex items-center justify-between mb-4">
        <span className="text-sm font-medium text-zinc-400">{label}</span>
        {icon && (
          <div className="text-indigo-400 group-hover:scale-110 transition">
            {icon}
          </div>
        )}
      </div>

      <div className="mb-4">
        <div className="text-3xl font-bold text-white">{value}</div>
        {change && (
          <div
            className={`text-sm mt-2 ${
              change.positive ? "text-green-400" : "text-red-400"
            }`}
          >
            {change.positive ? "↑" : "↓"} {Math.abs(change.value)}% from last
            month
          </div>
        )}
      </div>

      {trend && (
        <div className="h-1 w-full bg-zinc-700 rounded-full overflow-hidden">
          <div
            className={`h-full rounded-full ${
              trend === "up"
                ? "bg-green-500"
                : trend === "down"
                  ? "bg-red-500"
                  : "bg-blue-500"
            }`}
            style={{ width: trend === "up" ? "75%" : "50%" }}
          />
        </div>
      )}
    </motion.div>
  );
}
