"use client";

import { ChartCard } from "@/components/chart-card";
import { api } from "@/lib/api";
import { useMutation, useQuery } from "@tanstack/react-query";
import { motion } from "framer-motion";
import { Zap } from "lucide-react";
import { useSearchParams } from "next/navigation";

export default function KeywordsPage() {
  const searchParams = useSearchParams();
  const projectId = searchParams.get("project") || "";
  const token =
    typeof window !== "undefined" ? localStorage.getItem("accessToken") : "";

  const { data: keywords, refetch } = useQuery({
    queryKey: ["keywords", projectId],
    queryFn: () => api(`/projects/${projectId}/keywords`, { token: token || "" }),
    enabled: !!projectId && !!token,
  });

  const discover = useMutation({
    mutationFn: () =>
      api(`/projects/${projectId}/keywords/discover`, {
        token: token || "",
        method: "POST",
        body: JSON.stringify({}),
      }),
    onSuccess: () => refetch(),
  });

  if (!projectId) {
    return (
      <div className="p-8">
        <p className="text-zinc-400">Select a project to view keywords</p>
      </div>
    );
  }

  return (
    <div className="p-8 max-w-7xl">
      <motion.div
        initial={{ opacity: 0, y: -20 }}
        animate={{ opacity: 1, y: 0 }}
        className="mb-8 flex items-center justify-between"
      >
        <div>
          <h1 className="text-4xl font-bold text-white mb-2">Keywords</h1>
          <p className="text-zinc-400">Discover, cluster, and track keywords</p>
        </div>
        <button
          onClick={() => discover.mutate()}
          disabled={discover.isPending}
          className="px-6 py-3 bg-gradient-to-r from-indigo-600 to-cyan-600 text-white rounded-lg hover:from-indigo-700 hover:to-cyan-700 disabled:opacity-50 transition flex items-center gap-2"
        >
          <Zap className="w-4 h-4" />
          {discover.isPending ? "Discovering..." : "Discover Keywords"}
        </button>
      </motion.div>

      <ChartCard title="Tracked Keywords">
        {keywords && keywords.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-zinc-700">
                  <th className="text-left py-3 px-4 text-zinc-400 font-medium">
                    Keyword
                  </th>
                  <th className="text-right py-3 px-4 text-zinc-400 font-medium">
                    Volume
                  </th>
                  <th className="text-right py-3 px-4 text-zinc-400 font-medium">
                    Difficulty
                  </th>
                  <th className="text-right py-3 px-4 text-zinc-400 font-medium">
                    CPC
                  </th>
                  <th className="text-center py-3 px-4 text-zinc-400 font-medium">
                    Status
                  </th>
                </tr>
              </thead>
              <tbody>
                {keywords.map((kw: any, idx: number) => (
                  <motion.tr
                    key={kw.id}
                    initial={{ opacity: 0, x: -10 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: idx * 0.03 }}
                    className="border-b border-zinc-700/50 hover:bg-zinc-800/30 transition"
                  >
                    <td className="py-3 px-4 text-zinc-200">{kw.phrase}</td>
                    <td className="py-3 px-4 text-right text-zinc-300">
                      {kw.searchVolume?.toLocaleString() || "–"}
                    </td>
                    <td className="py-3 px-4 text-right text-zinc-300">
                      {kw.difficulty || "–"}
                    </td>
                    <td className="py-3 px-4 text-right text-zinc-300">
                      ${kw.cpc?.toFixed(2) || "–"}
                    </td>
                    <td className="py-3 px-4 text-center">
                      <span
                        className={`text-xs px-2 py-1 rounded-full ${
                          kw.isTracked
                            ? "bg-green-500/20 text-green-300"
                            : "bg-zinc-700/50 text-zinc-400"
                        }`}
                      >
                        {kw.isTracked ? "Tracking" : "Not tracked"}
                      </span>
                    </td>
                  </motion.tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="text-zinc-400 text-center py-8">
            No keywords yet. Click "Discover Keywords" to get started.
          </p>
        )}
      </ChartCard>
    </div>
  );
}
