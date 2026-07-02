"use client";

import { ChartCard } from "@/components/chart-card";
import { api } from "@/lib/api";
import { useMutation, useQuery } from "@tanstack/react-query";
import { motion } from "framer-motion";
import { FileText, Zap } from "lucide-react";
import { useSearchParams } from "next/navigation";

export default function ContentPage() {
  const searchParams = useSearchParams();
  const projectId = searchParams.get("project") || "";
  const token =
    typeof window !== "undefined" ? localStorage.getItem("accessToken") : "";

  const { data: articles, refetch } = useQuery({
    queryKey: ["articles", projectId],
    queryFn: () => api(`/projects/${projectId}/content/articles`, { token: token || "" }),
    enabled: !!projectId && !!token,
  });

  const strategy = useMutation({
    mutationFn: () =>
      api(`/projects/${projectId}/content/strategy`, {
        token: token || "",
        method: "POST",
        body: JSON.stringify({}),
      }),
    onSuccess: () => refetch(),
  });

  const statusColors: Record<string, string> = {
    BRIEF: "bg-blue-500/20 text-blue-300",
    DRAFTING: "bg-purple-500/20 text-purple-300",
    DRAFT_READY: "bg-yellow-500/20 text-yellow-300",
    IN_REVIEW: "bg-orange-500/20 text-orange-300",
    APPROVED: "bg-green-500/20 text-green-300",
    SCHEDULED: "bg-indigo-500/20 text-indigo-300",
    PUBLISHED: "bg-green-600/20 text-green-200",
  };

  if (!projectId) {
    return (
      <div className="p-8">
        <p className="text-zinc-400">Select a project to view content</p>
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
          <h1 className="text-4xl font-bold text-white mb-2">Content Pipeline</h1>
          <p className="text-zinc-400">
            Generate, review, and publish SEO-optimized content
          </p>
        </div>
        <button
          onClick={() => strategy.mutate()}
          disabled={strategy.isPending}
          className="px-6 py-3 bg-gradient-to-r from-indigo-600 to-cyan-600 text-white rounded-lg hover:from-indigo-700 hover:to-cyan-700 disabled:opacity-50 transition flex items-center gap-2"
        >
          <Zap className="w-4 h-4" />
          {strategy.isPending ? "Generating..." : "Generate Strategy"}
        </button>
      </motion.div>

      <div className="grid grid-cols-1 md:grid-cols-5 gap-4 mb-8">
        {[
          { status: "BRIEF", label: "Briefs", color: "text-blue-400" },
          { status: "DRAFT_READY", label: "Ready", color: "text-yellow-400" },
          { status: "IN_REVIEW", label: "Review", color: "text-orange-400" },
          { status: "APPROVED", label: "Approved", color: "text-green-400" },
          { status: "PUBLISHED", label: "Published", color: "text-green-600" },
        ].map(({ status, label, color }) => (
          <motion.div
            key={status}
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            className="bg-zinc-800/50 border border-zinc-700 rounded-lg p-4 text-center"
          >
            <div className={`text-2xl font-bold ${color}`}>
              {articles?.filter((a: any) => a.status === status).length || 0}
            </div>
            <div className="text-xs text-zinc-400 mt-1">{label}</div>
          </motion.div>
        ))}
      </div>

      <ChartCard title="Articles">
        {articles && articles.length > 0 ? (
          <div className="space-y-3">
            {articles.slice(0, 20).map((article: any, idx: number) => (
              <motion.div
                key={article.id}
                initial={{ opacity: 0, x: -10 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: idx * 0.03 }}
                className="flex items-center justify-between p-4 bg-zinc-700/30 border border-zinc-600 rounded-lg hover:border-indigo-500/50 transition"
              >
                <div className="flex items-center gap-3 flex-1">
                  <FileText className="w-5 h-5 text-indigo-400 flex-shrink-0" />
                  <div className="flex-1 min-w-0">
                    <div className="font-medium text-white truncate">
                      {article.title}
                    </div>
                    <div className="text-xs text-zinc-400">
                      {article.keyword?.phrase || "No keyword"}
                    </div>
                  </div>
                </div>
                <span
                  className={`text-xs px-2 py-1 rounded-full flex-shrink-0 ${
                    statusColors[article.status] ||
                    "bg-zinc-700/50 text-zinc-400"
                  }`}
                >
                  {article.status.replace(/_/g, " ")}
                </span>
              </motion.div>
            ))}
          </div>
        ) : (
          <p className="text-zinc-400 text-center py-8">
            No articles yet. Click "Generate Strategy" to start creating content.
          </p>
        )}
      </ChartCard>
    </div>
  );
}
