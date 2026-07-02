"use client";

import { KpiCard } from "@/components/kpi-card";
import { api } from "@/lib/api";
import { useQuery } from "@tanstack/react-query";
import { motion } from "framer-motion";
import {
  BarChart3,
  CheckCircle,
  FileText,
  KeyRound,
  AlertCircle,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

interface Organization {
  id: string;
  name: string;
  slug: string;
  _count: { projects: number; memberships: number };
}

export default function DashboardPage() {
  const router = useRouter();
  const [token, setToken] = useState<string | null>(null);

  useEffect(() => {
    const accessToken = localStorage.getItem("accessToken");
    if (!accessToken) {
      router.push("/login");
    } else {
      setToken(accessToken);
    }
  }, [router]);

  const { data: orgs = [] } = useQuery<Organization[]>({
    queryKey: ["organizations"],
    queryFn: () =>
      api("/organizations", { token: token || "" }),
    enabled: !!token,
  });

  if (!token) return null;

  const firstOrg = orgs[0];

  return (
    <div className="p-8 max-w-7xl">
      <motion.div
        initial={{ opacity: 0, y: -20 }}
        animate={{ opacity: 1, y: 0 }}
        className="mb-8"
      >
        <h1 className="text-4xl font-bold text-white mb-2">Dashboard</h1>
        <p className="text-zinc-400">Welcome to AutoSEO • Intelligent SEO Automation</p>
      </motion.div>

      {orgs.length === 0 ? (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          className="bg-zinc-800/30 border border-dashed border-zinc-700 rounded-lg p-12 text-center"
        >
          <p className="text-zinc-300 mb-4">No organizations yet</p>
          <Link
            href="/settings"
            className="inline-block px-6 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 transition"
          >
            Create Organization
          </Link>
        </motion.div>
      ) : (
        <>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
            <KpiCard
              label="Projects"
              value={firstOrg._count.projects}
              icon={<BarChart3 className="w-5 h-5" />}
              trend="up"
            />
            <KpiCard
              label="Team Members"
              value={firstOrg._count.memberships}
              icon={<CheckCircle className="w-5 h-5" />}
            />
            <KpiCard
              label="Keywords Tracked"
              value="0"
              icon={<KeyRound className="w-5 h-5" />}
            />
            <KpiCard
              label="Articles Generated"
              value="0"
              icon={<FileText className="w-5 h-5" />}
            />
          </div>

          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2 }}
            className="bg-zinc-800/50 border border-zinc-700 rounded-lg p-6"
          >
            <h2 className="text-xl font-semibold text-white mb-4 flex items-center gap-2">
              <AlertCircle className="w-5 h-5 text-yellow-500" />
              Recent Activity
            </h2>

            <div className="space-y-3">
              {firstOrg._count.projects === 0 ? (
                <p className="text-zinc-400 text-sm">
                  No projects yet.{" "}
                  <Link href="/settings" className="text-indigo-400 hover:underline">
                    Create your first project
                  </Link>
                </p>
              ) : (
                <p className="text-zinc-400 text-sm">
                  Ready to crawl your first website? Go to{" "}
                  <Link href="/crawl" className="text-indigo-400 hover:underline">
                    Crawl
                  </Link>
                </p>
              )}
            </div>
          </motion.div>
        </>
      )}
    </div>
  );
}
