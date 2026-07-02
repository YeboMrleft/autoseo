"use client";

import { ChartCard } from "@/components/chart-card";
import { api } from "@/lib/api";
import { useQuery } from "@tanstack/react-query";
import { motion } from "framer-motion";
import { Download, FileText } from "lucide-react";
import { useSearchParams } from "next/navigation";

export default function ReportsPage() {
  const searchParams = useSearchParams();
  const projectId = searchParams.get("project") || "";
  const token =
    typeof window !== "undefined" ? localStorage.getItem("accessToken") : "";

  const { data: report } = useQuery({
    queryKey: ["report", projectId],
    queryFn: () => api(`/projects/${projectId}/reports`, { token: token || "" }),
    enabled: !!projectId && !!token,
  });

  const downloadCSV = async () => {
    try {
      const csv = await api(`/projects/${projectId}/reports/export/csv`, {
        token: token || "",
      });
      const element = document.createElement("a");
      element.setAttribute(
        "href",
        "data:text/csv;charset=utf-8," + encodeURIComponent(csv.content),
      );
      element.setAttribute("download", csv.filename);
      element.style.display = "none";
      document.body.appendChild(element);
      element.click();
      document.body.removeChild(element);
    } catch (error) {
      console.error("Failed to download CSV:", error);
    }
  };

  if (!projectId) {
    return (
      <div className="p-8">
        <p className="text-zinc-400">Select a project to view reports</p>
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
          <h1 className="text-4xl font-bold text-white mb-2">Reports</h1>
          <p className="text-zinc-400">Download SEO reports and data exports</p>
        </div>
        <button
          onClick={downloadCSV}
          className="px-6 py-3 bg-gradient-to-r from-indigo-600 to-cyan-600 text-white rounded-lg hover:from-indigo-700 hover:to-cyan-700 transition flex items-center gap-2"
        >
          <Download className="w-4 h-4" />
          Export CSV
        </button>
      </motion.div>

      {report && (
        <>
          <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-8">
            {[
              {
                label: "Overall Score",
                value: report.sections.seoScore.overall,
                color: "text-indigo-400",
              },
              {
                label: "Technical",
                value: report.sections.seoScore.technical,
                color: "text-cyan-400",
              },
              {
                label: "Content",
                value: report.sections.seoScore.content,
                color: "text-green-400",
              },
              {
                label: "Performance",
                value: report.sections.seoScore.performance,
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

          <ChartCard title="Key Metrics">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <div>
                <div className="text-2xl font-bold text-white">
                  {report.sections.keywords.tracked}
                </div>
                <div className="text-sm text-zinc-400 mt-1">Tracked Keywords</div>
              </div>
              <div>
                <div className="text-2xl font-bold text-white">
                  {report.sections.keywords.top10}
                </div>
                <div className="text-sm text-zinc-400 mt-1">Top 10 Rankings</div>
              </div>
              <div>
                <div className="text-2xl font-bold text-white">
                  {report.sections.keywords.estimatedTraffic.toLocaleString()}
                </div>
                <div className="text-sm text-zinc-400 mt-1">Est. Monthly Traffic</div>
              </div>
            </div>
          </ChartCard>

          <ChartCard title="Recommendations">
            <div className="space-y-2">
              {report.sections.recommendations.map((rec: string, idx: number) => (
                <motion.div
                  key={idx}
                  initial={{ opacity: 0, x: -10 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: idx * 0.05 }}
                  className="flex items-start gap-3 p-3 bg-zinc-700/30 border border-zinc-600 rounded-lg"
                >
                  <FileText className="w-4 h-4 text-indigo-400 mt-0.5 flex-shrink-0" />
                  <span className="text-zinc-200 text-sm">{rec}</span>
                </motion.div>
              ))}
            </div>
          </ChartCard>
        </>
      )}
    </div>
  );
}
