"use client";

import { ChartCard } from "@/components/chart-card";
import { IssueBadge } from "@/components/issue-badge";
import { api } from "@/lib/api";
import { useQuery } from "@tanstack/react-query";
import { motion } from "framer-motion";
import { AlertTriangle, CheckCircle2 } from "lucide-react";
import { useSearchParams } from "next/navigation";

export default function AuditPage() {
  const searchParams = useSearchParams();
  const projectId = searchParams.get("project") || "";
  const token =
    typeof window !== "undefined" ? localStorage.getItem("accessToken") : "";

  const { data: audit } = useQuery({
    queryKey: ["audit", projectId],
    queryFn: () => api(`/projects/${projectId}/audit`, { token: token || "" }),
    enabled: !!projectId && !!token,
  });

  const { data: issues } = useQuery({
    queryKey: ["issues", projectId],
    queryFn: () =>
      api(`/projects/${projectId}/audit/issues`, { token: token || "" }),
    enabled: !!projectId && !!token,
  });

  if (!projectId) {
    return (
      <div className="p-8">
        <p className="text-zinc-400">Select a project to view audit results</p>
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
        <h1 className="text-4xl font-bold text-white mb-2">SEO Audit</h1>
        <p className="text-zinc-400">
          Comprehensive technical SEO analysis and recommendations
        </p>
      </motion.div>

      {audit && (
        <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-8">
          {[
            { label: "Overall Score", value: audit.overall, color: "text-indigo-400" },
            {
              label: "Technical SEO",
              value: audit.technical,
              color: "text-cyan-400",
            },
            { label: "Content", value: audit.content, color: "text-green-400" },
            {
              label: "Performance",
              value: audit.performance,
              color: "text-yellow-400",
            },
          ].map(({ label, value, color }) => (
            <motion.div
              key={label}
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              className="bg-zinc-800/50 border border-zinc-700 rounded-lg p-6 text-center"
            >
              <div className={`text-4xl font-bold ${color} mb-2`}>{value}</div>
              <div className="text-sm text-zinc-400">{label}</div>
            </motion.div>
          ))}
        </div>
      )}

      {audit?.recommendations && (
        <ChartCard title="Recommendations">
          <div className="space-y-3">
            {audit.recommendations.map((rec: string, idx: number) => (
              <motion.div
                key={idx}
                initial={{ opacity: 0, x: -10 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: idx * 0.05 }}
                className="flex items-start gap-3 p-4 bg-zinc-700/30 border border-zinc-600 rounded-lg"
              >
                <CheckCircle2 className="w-5 h-5 text-green-400 mt-0.5 flex-shrink-0" />
                <span className="text-zinc-200">{rec}</span>
              </motion.div>
            ))}
          </div>
        </ChartCard>
      )}

      {issues && issues.length > 0 && (
        <ChartCard title="Issues Found" action={`${issues.length} issues`}>
          <div className="space-y-3">
            {issues.slice(0, 10).map((issue: any) => (
              <motion.div
                key={issue.id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                className="p-4 bg-zinc-700/30 border border-zinc-600 rounded-lg"
              >
                <div className="flex items-start justify-between mb-2">
                  <IssueBadge severity={issue.severity} message={issue.type} />
                  {issue.severity === "CRITICAL" && (
                    <AlertTriangle className="w-4 h-4 text-red-400" />
                  )}
                </div>
                <p className="text-zinc-200 text-sm">{issue.message}</p>
              </motion.div>
            ))}
          </div>
        </ChartCard>
      )}
    </div>
  );
}
