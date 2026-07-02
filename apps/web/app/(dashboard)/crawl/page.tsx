"use client";

import { ChartCard } from "@/components/chart-card";
import { api } from "@/lib/api";
import { useQuery } from "@tanstack/react-query";
import { motion } from "framer-motion";
import { Play, TrendingUp } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { useState } from "react";

export default function CrawlPage() {
  const searchParams = useSearchParams();
  const projectId = searchParams.get("project") || "";
  const token = typeof window !== "undefined" ? localStorage.getItem("accessToken") : "";
  const [domain, setDomain] = useState("");
  const [crawling, setCrawling] = useState(false);

  const { data: crawls, refetch } = useQuery({
    queryKey: ["crawls", projectId],
    queryFn: () => api(`/projects/${projectId}/crawl`, { token: token || "" }),
    enabled: !!projectId && !!token,
  });

  const startCrawl = async () => {
    if (!domain || !projectId) return;
    setCrawling(true);
    try {
      await api(`/projects/${projectId}/crawl`, {
        token: token || "",
        method: "POST",
        body: JSON.stringify({ domain }),
      });
      setDomain("");
      await refetch();
    } finally {
      setCrawling(false);
    }
  };

  if (!projectId) {
    return (
      <div className="p-8">
        <p className="text-zinc-400">Select a project to view crawls</p>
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
        <h1 className="text-4xl font-bold text-white mb-2">Website Crawl</h1>
        <p className="text-zinc-400">
          Crawl your entire website to discover SEO issues and opportunities
        </p>
      </motion.div>

      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="bg-zinc-800/50 border border-zinc-700 rounded-lg p-6 mb-8"
      >
        <h2 className="text-lg font-semibold text-white mb-4">Start a Crawl</h2>
        <div className="flex gap-3">
          <input
            type="url"
            value={domain}
            onChange={(e) => setDomain(e.target.value)}
            placeholder="https://example.com"
            className="flex-1 px-4 py-3 bg-zinc-700/50 border border-zinc-600 rounded-lg text-zinc-100 placeholder-zinc-500 focus:outline-none focus:border-indigo-500 transition"
          />
          <button
            onClick={startCrawl}
            disabled={crawling || !domain}
            className="px-6 py-3 bg-gradient-to-r from-indigo-600 to-cyan-600 text-white rounded-lg hover:from-indigo-700 hover:to-cyan-700 disabled:opacity-50 transition flex items-center gap-2"
          >
            <Play className="w-4 h-4" />
            {crawling ? "Crawling..." : "Crawl"}
          </button>
        </div>
      </motion.div>

      <ChartCard title="Recent Crawls">
        {crawls && crawls.length > 0 ? (
          <div className="space-y-3">
            {crawls.map((crawl: any) => (
              <motion.div
                key={crawl.id}
                initial={{ opacity: 0, x: -10 }}
                animate={{ opacity: 1, x: 0 }}
                className="flex items-center justify-between p-4 bg-zinc-700/30 border border-zinc-600 rounded-lg hover:border-indigo-500/50 transition"
              >
                <div className="flex-1">
                  <div className="font-medium text-white">{crawl.status}</div>
                  <div className="text-sm text-zinc-400">
                    {crawl.pagesCrawled} pages crawled
                  </div>
                </div>
                <div className="text-right">
                  <div className="text-2xl font-bold text-white">
                    {crawl.stats?.overallScore || 0}
                  </div>
                  <div className="text-xs text-zinc-400 flex items-center gap-1 justify-end">
                    <TrendingUp className="w-3 h-3" />
                    Score
                  </div>
                </div>
              </motion.div>
            ))}
          </div>
        ) : (
          <p className="text-zinc-400">No crawls yet. Start your first crawl above.</p>
        )}
      </ChartCard>
    </div>
  );
}
