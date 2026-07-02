"use client";

import { ChartCard } from "@/components/chart-card";
import { api } from "@/lib/api";
import { useMutation, useQuery } from "@tanstack/react-query";
import { motion } from "framer-motion";
import { Plus, TrendingUp } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { useState } from "react";

export default function CompetitorsPage() {
  const searchParams = useSearchParams();
  const projectId = searchParams.get("project") || "";
  const token =
    typeof window !== "undefined" ? localStorage.getItem("accessToken") : "";
  const [domain, setDomain] = useState("");

  const { data: competitors, refetch } = useQuery({
    queryKey: ["competitors", projectId],
    queryFn: () =>
      api(`/projects/${projectId}/competitors`, { token: token || "" }),
    enabled: !!projectId && !!token,
  });

  const add = useMutation({
    mutationFn: async () => {
      if (!domain || !projectId) return;
      return api(`/projects/${projectId}/competitors`, {
        token: token || "",
        method: "POST",
        body: JSON.stringify({ domain }),
      });
    },
    onSuccess: () => {
      setDomain("");
      refetch();
    },
  });

  if (!projectId) {
    return (
      <div className="p-8">
        <p className="text-zinc-400">Select a project to view competitors</p>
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
        <h1 className="text-4xl font-bold text-white mb-2">Competitor Analysis</h1>
        <p className="text-zinc-400">
          Track competitors and identify content gaps and opportunities
        </p>
      </motion.div>

      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="bg-zinc-800/50 border border-zinc-700 rounded-lg p-6 mb-8"
      >
        <h2 className="text-lg font-semibold text-white mb-4">Add Competitor</h2>
        <div className="flex gap-3">
          <input
            type="url"
            value={domain}
            onChange={(e) => setDomain(e.target.value)}
            placeholder="https://competitor.com"
            className="flex-1 px-4 py-3 bg-zinc-700/50 border border-zinc-600 rounded-lg text-zinc-100 placeholder-zinc-500 focus:outline-none focus:border-indigo-500 transition"
          />
          <button
            onClick={() => add.mutate()}
            disabled={add.isPending || !domain}
            className="px-6 py-3 bg-gradient-to-r from-indigo-600 to-cyan-600 text-white rounded-lg hover:from-indigo-700 hover:to-cyan-700 disabled:opacity-50 transition flex items-center gap-2"
          >
            <Plus className="w-4 h-4" />
            {add.isPending ? "Adding..." : "Add"}
          </button>
        </div>
      </motion.div>

      <ChartCard title="Tracked Competitors">
        {competitors && competitors.length > 0 ? (
          <div className="space-y-3">
            {competitors.map((comp: any, idx: number) => (
              <motion.div
                key={comp.id}
                initial={{ opacity: 0, x: -10 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: idx * 0.05 }}
                className="p-4 bg-zinc-700/30 border border-zinc-600 rounded-lg hover:border-indigo-500/50 transition"
              >
                <div className="flex items-center justify-between">
                  <div>
                    <div className="font-medium text-white">{comp.domain}</div>
                    <div className="text-sm text-zinc-400">
                      Last analyzed: {comp.lastAnalyzedAt ? new Date(comp.lastAnalyzedAt).toLocaleDateString() : "Never"}
                    </div>
                  </div>
                  <TrendingUp className="w-5 h-5 text-cyan-400" />
                </div>
                {comp.metrics && (
                  <div className="mt-3 grid grid-cols-3 gap-2 text-xs text-zinc-400">
                    <div>
                      <div className="text-white font-semibold">
                        {(comp.metrics as any).estimatedTraffic.toLocaleString()}
                      </div>
                      <div>Est. Traffic</div>
                    </div>
                    <div>
                      <div className="text-white font-semibold">
                        {(comp.metrics as any).backlinks.toLocaleString()}
                      </div>
                      <div>Backlinks</div>
                    </div>
                    <div>
                      <div className="text-white font-semibold">
                        {(comp.metrics as any).domainAuthority}
                      </div>
                      <div>DA</div>
                    </div>
                  </div>
                )}
              </motion.div>
            ))}
          </div>
        ) : (
          <p className="text-zinc-400 text-center py-8">
            No competitors tracked yet. Add one above to get started.
          </p>
        )}
      </ChartCard>
    </div>
  );
}
