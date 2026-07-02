"use client";

import { ChartCard } from "@/components/chart-card";
import { api } from "@/lib/api";
import { useQuery } from "@tanstack/react-query";
import { motion } from "framer-motion";
import {
  TrendingUp,
  TrendingDown,
  BarChart3,
  Zap,
} from "lucide-react";
import { useSearchParams } from "next/navigation";

export default function AnalyticsPage() {
  const searchParams = useSearchParams();
  const projectId = searchParams.get("project") || "";
  const token =
    typeof window !== "undefined" ? localStorage.getItem("accessToken") : "";

  const { data: analytics } = useQuery({
    queryKey: ["analytics", projectId],
    queryFn: () =>
      api(`/projects/${projectId}/analytics`, { token: token || "" }),
    enabled: !!projectId && !!token,
  });

  if (!projectId) {
    return (
      <div className="p-8">
        <p className="text-zinc-400">Select a project to view analytics</p>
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
        <h1 className="text-4xl font-bold text-white mb-2">Analytics</h1>
        <p className="text-zinc-400">
          Deep insights into your SEO performance and trends
        </p>
      </motion.div>

      {analytics && (
        <>
          <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-8">
            {[
              {
                label: "Total Pages",
                value: analytics.overview.totalPages,
                icon: BarChart3,
                color: "text-blue-400",
              },
              {
                label: "Tracked Keywords",
                value: analytics.overview.trackedKeywords,
                icon: Zap,
                color: "text-yellow-400",
              },
              {
                label: "Published Articles",
                value: analytics.overview.publishedArticles,
                icon: TrendingUp,
                color: "text-green-400",
              },
              {
                label: "Monthly Traffic",
                value: analytics.overview.estimatedMonthlyTraffic.toLocaleString(),
                icon: BarChart3,
                color: "text-cyan-400",
              },
            ].map(({ label, value, icon: Icon, color }) => (
              <motion.div
                key={label}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                className="bg-zinc-800/50 border border-zinc-700 rounded-lg p-6"
              >
                <div className="flex items-center justify-between mb-3">
                  <span className="text-sm font-medium text-zinc-400">
                    {label}
                  </span>
                  <Icon className={`w-5 h-5 ${color}`} />
                </div>
                <div className={`text-3xl font-bold ${color}`}>{value}</div>
              </motion.div>
            ))}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
            {[
              {
                label: "Traffic Growth",
                value: analytics.trends.trafficGrowth,
                positive: analytics.trends.trafficGrowth > 0,
              },
              {
                label: "Keyword Growth",
                value: analytics.trends.keywordGrowth,
                positive: analytics.trends.keywordGrowth > 0,
              },
              {
                label: "Content Growth",
                value: analytics.trends.contentGrowth,
                positive: analytics.trends.contentGrowth > 0,
              },
            ].map(({ label, value, positive }) => (
              <motion.div
                key={label}
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                className="bg-zinc-800/50 border border-zinc-700 rounded-lg p-6 text-center"
              >
                <div className="flex items-center justify-center gap-2 mb-2">
                  {positive ? (
                    <TrendingUp className="w-5 h-5 text-green-400" />
                  ) : (
                    <TrendingDown className="w-5 h-5 text-red-400" />
                  )}
                  <span
                    className={`text-2xl font-bold ${
                      positive ? "text-green-400" : "text-red-400"
                    }`}
                  >
                    {Math.abs(value)}%
                  </span>
                </div>
                <div className="text-sm text-zinc-400">{label}</div>
              </motion.div>
            ))}
          </div>

          <ChartCard title="Top Performing Keywords">
            {analytics.performance.topKeywords.length > 0 ? (
              <div className="space-y-3">
                {analytics.performance.topKeywords.map(
                  (kw: any, idx: number) => (
                    <motion.div
                      key={idx}
                      initial={{ opacity: 0, x: -10 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ delay: idx * 0.05 }}
                      className="flex items-center justify-between p-3 bg-zinc-700/30 border border-zinc-600 rounded-lg"
                    >
                      <div>
                        <div className="font-medium text-white">{kw.phrase}</div>
                        <div className="text-xs text-zinc-400">
                          Vol: {kw.volume.toLocaleString()} | Pos: {kw.position}
                        </div>
                      </div>
                      <div className="text-right">
                        <div className="font-semibold text-green-400">
                          {kw.traffic.toLocaleString()}
                        </div>
                        <div className="text-xs text-zinc-400">traffic</div>
                      </div>
                    </motion.div>
                  ),
                )}
              </div>
            ) : (
              <p className="text-zinc-400 text-center py-8">No tracked keywords yet</p>
            )}
          </ChartCard>

          {analytics.comparison.competitorCount > 0 && (
            <ChartCard title="Competitive Position">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div>
                  <div className="text-sm text-zinc-400 mb-2">
                    Competitors Tracked
                  </div>
                  <div className="text-3xl font-bold text-white">
                    {analytics.comparison.competitorCount}
                  </div>
                </div>
                <div>
                  <div className="text-sm text-zinc-400 mb-2">
                    Traffic vs Competitors
                  </div>
                  <div className="text-lg font-semibold text-indigo-400">
                    {analytics.comparison.trafficVsCompetitors}
                  </div>
                </div>
                <div className="col-span-full">
                  <div className="text-sm text-zinc-400 mb-2">Content Gap Opportunities</div>
                  <div className="text-3xl font-bold text-cyan-400">
                    {analytics.comparison.keywordGapOpportunities}
                  </div>
                </div>
              </div>
            </ChartCard>
          )}
        </>
      )}
    </div>
  );
}
