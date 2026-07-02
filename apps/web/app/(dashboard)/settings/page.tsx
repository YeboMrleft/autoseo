"use client";

import { api } from "@/lib/api";
import { useMutation, useQuery } from "@tanstack/react-query";
import { motion } from "framer-motion";
import { Plus } from "lucide-react";
import { useEffect, useState } from "react";

export default function SettingsPage() {
  const token =
    typeof window !== "undefined" ? localStorage.getItem("accessToken") : "";
  const [orgName, setOrgName] = useState("");
  const [projectName, setProjectName] = useState("");
  const [projectDomain, setProjectDomain] = useState("");
  const [creating, setCreating] = useState(false);

  const { data: orgs } = useQuery({
    queryKey: ["organizations"],
    queryFn: () => api("/organizations", { token: token || "" }),
    enabled: !!token,
  });

  const selectedOrg = orgs?.[0];

  const { data: projects } = useQuery({
    queryKey: ["projects", selectedOrg?.id],
    queryFn: () =>
      api(`/organizations/${selectedOrg?.id}/projects`, {
        token: token || "",
      }),
    enabled: !!selectedOrg && !!token,
  });

  const createProject = useMutation({
    mutationFn: async () => {
      if (!selectedOrg) return;
      return api(
        `/organizations/${selectedOrg.id}/projects`,
        {
          token: token || "",
          method: "POST",
          body: JSON.stringify({
            name: projectName,
            domain: projectDomain,
          }),
        },
      );
    },
    onSuccess: () => {
      setProjectName("");
      setProjectDomain("");
    },
  });

  return (
    <div className="p-8 max-w-7xl">
      <motion.div
        initial={{ opacity: 0, y: -20 }}
        animate={{ opacity: 1, y: 0 }}
        className="mb-8"
      >
        <h1 className="text-4xl font-bold text-white mb-2">Settings</h1>
        <p className="text-zinc-400">Manage your organization and projects</p>
      </motion.div>

      {selectedOrg && (
        <>
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="bg-zinc-800/50 border border-zinc-700 rounded-lg p-6 mb-8"
          >
            <h2 className="text-xl font-semibold text-white mb-4">
              Organization
            </h2>
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-zinc-300 mb-2">
                  Name
                </label>
                <input
                  type="text"
                  value={selectedOrg.name}
                  disabled
                  className="w-full px-4 py-2 bg-zinc-700/50 border border-zinc-600 rounded-lg text-zinc-100 disabled:opacity-50"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-zinc-300 mb-2">
                  Slug
                </label>
                <input
                  type="text"
                  value={selectedOrg.slug}
                  disabled
                  className="w-full px-4 py-2 bg-zinc-700/50 border border-zinc-600 rounded-lg text-zinc-100 disabled:opacity-50"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-zinc-300 mb-2">
                  Members
                </label>
                <div className="text-zinc-300">
                  {selectedOrg._count?.memberships || 0} team members
                </div>
              </div>
            </div>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2 }}
            className="bg-zinc-800/50 border border-zinc-700 rounded-lg p-6 mb-8"
          >
            <h2 className="text-xl font-semibold text-white mb-4">
              Create Project
            </h2>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                createProject.mutate();
              }}
              className="space-y-4"
            >
              <div>
                <label className="block text-sm font-medium text-zinc-300 mb-2">
                  Project Name
                </label>
                <input
                  type="text"
                  value={projectName}
                  onChange={(e) => setProjectName(e.target.value)}
                  placeholder="My Website"
                  className="w-full px-4 py-2 bg-zinc-700/50 border border-zinc-600 rounded-lg text-zinc-100 placeholder-zinc-500 focus:outline-none focus:border-indigo-500"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-zinc-300 mb-2">
                  Domain
                </label>
                <input
                  type="url"
                  value={projectDomain}
                  onChange={(e) => setProjectDomain(e.target.value)}
                  placeholder="https://example.com"
                  className="w-full px-4 py-2 bg-zinc-700/50 border border-zinc-600 rounded-lg text-zinc-100 placeholder-zinc-500 focus:outline-none focus:border-indigo-500"
                />
              </div>
              <button
                type="submit"
                disabled={
                  createProject.isPending || !projectName || !projectDomain
                }
                className="w-full px-4 py-2 bg-gradient-to-r from-indigo-600 to-cyan-600 text-white rounded-lg hover:from-indigo-700 hover:to-cyan-700 disabled:opacity-50 transition flex items-center justify-center gap-2"
              >
                <Plus className="w-4 h-4" />
                {createProject.isPending ? "Creating..." : "Create Project"}
              </button>
            </form>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.4 }}
            className="bg-zinc-800/50 border border-zinc-700 rounded-lg p-6"
          >
            <h2 className="text-xl font-semibold text-white mb-4">
              Projects ({projects?.length || 0})
            </h2>
            {projects && projects.length > 0 ? (
              <div className="space-y-3">
                {projects.map((project: any) => (
                  <motion.div
                    key={project.id}
                    initial={{ opacity: 0, x: -10 }}
                    animate={{ opacity: 1, x: 0 }}
                    className="p-4 bg-zinc-700/30 border border-zinc-600 rounded-lg hover:border-indigo-500/50 transition"
                  >
                    <div className="font-medium text-white">{project.name}</div>
                    <div className="text-sm text-zinc-400">{project.domain}</div>
                    <div className="mt-2 flex gap-4 text-xs text-zinc-500">
                      <span>{project._count?.pages} pages</span>
                      <span>{project._count?.keywords} keywords</span>
                    </div>
                  </motion.div>
                ))}
              </div>
            ) : (
              <p className="text-zinc-400">No projects yet.</p>
            )}
          </motion.div>
        </>
      )}
    </div>
  );
}
