"use client";

import { ChartCard } from "@/components/chart-card";
import { api } from "@/lib/api";
import { useQuery } from "@tanstack/react-query";
import { motion } from "framer-motion";
import {
  TrendingDown,
  TrendingUp,
  Award,
  Eye,
} from "lucide-react";
import { useSearchParams } from "next/navigation";

export default function RankingsPage() {
  const searchParams = useSearchParams();
  const projectId = searchParams.get("project") || "";
  const token =
    typeof window !== "undefined" ? localStorage.getItem("accessToken") : "";

  const { data: metrics } = useQuery({
    queryKey: ["rankings-metrics", projectId],
    queryFn: () =>
      api(`/projects/${projectId}/rankings/metrics`, { token: token || "" }),
    enabled: !!projectId && !!token,
  });

  if (!projectId) {
    return (
      <div className="p-8">
        <p className="text-zinc-400">Select a project to view rankings</p>
      </div>
    );
  }

  return (
    <div className="p-8 max-w-7xl">
      <motion.div
        initial={{ opacity: 0, y: -20 }}
        animate={{ opacity: 1, y: 0 }}
        className="mb-8"
      >
        <h1 className="text-4xl font-bold text-white mb-2">Rank Tracking</h1>
        <p className="text-zinc-400">Monitor keyword rankings and SEO visibility</p>
      </motion.div>

      {metrics && (
        <>
          <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-8">
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              className="bg-gradient-to-br from-indigo-900/30 to-indigo-800/10 border border-indigo-700/50 rounded-lg p-6"
            >
              <div className="flex items-center justify-between mb-4">
                <span className="text-sm font-medium text-indigo-400">
                  Tracked Keywords
                </span>
                <Eye className="w-5 h-5 text-indigo-400" />
              </div>
              <div className="text-3xl font-bold text-white">
                {metrics.trackedKeywords}
              </div>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.1 }}
              className="bg-gradient-to-br from-cyan-900/30 to-cyan-800/10 border border-cyan-700/50 rounded-lg p-6"
            >
              <div className="flex items-center justify-between mb-4">
                <span className="text-sm font-medium text-cyan-400">
                  Top 10 Rankings
                </span>
                <Award className="w-5 h-5 text-cyan-400" />
              </div>
              <div className="text-3xl font-bold text-white">
                {metrics.top10Rankings}
              </div>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.2 }}
              className="bg-gradient-to-br from-green-900/30 to-green-800/10 border border-green-700/50 rounded-lg p-6"
            >
              <div className="flex items-center justify-between mb-4">
                <span className="text-sm font-medium text-green-400">
                  Top 3 Rankings
                </span>
                <TrendingUp className="w-5 h-5 text-green-400" />
              </div>
              <div className="text-3xl font-bold text-white">
                {metrics.top3Rankings}
              </div>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.3 }}
              className="bg-gradient-to-br from-yellow-900/30 to-yellow-800/10 border border-yellow-700/50 rounded-lg p-6"
            >
              <div className="flex items-center justify-between mb-4">
                <span className="text-sm font-medium text-yellow-400">
                  Est. Monthly Traffic
                </span>
                <TrendingDown className="w-5 h-5 text-yellow-400" />
              </div>
              <div className="text-3xl font-bold text-white">
                {metrics.estimatedMonthlyTraffic?.toLocaleString()}
              </div>
            </motion.div>
          </div>

          <ChartCard title="Average Position">
            <div className="text-center py-8">
              <div className="text-5xl font-bold text-indigo-400 mb-2">
                {metrics.averagePosition || "–"}
              </div>
              <p className="text-zinc-400">
                Current average ranking position across all tracked keywords
              </p>
            </div>
          </ChartCard>
        </>
      )}
    </div>
  );
}
