"use client";

import {
  BarChart3,
  FileText,
  Home,
  KeyRound,
  LogOut,
  Moon,
  Search,
  Settings,
  Sun,
} from "lucide-react";
import Link from "next/link";
import { useTheme } from "next-themes";
import { useRouter } from "next/navigation";

export function Sidebar() {
  const router = useRouter();
  const { theme, setTheme } = useTheme();

  const logout = () => {
    localStorage.removeItem("accessToken");
    localStorage.removeItem("refreshToken");
    router.push("/login");
  };

  return (
    <div className="fixed left-0 top-0 h-screen w-64 bg-zinc-900 border-r border-zinc-800 p-6 flex flex-col">
      <Link href="/dashboard" className="mb-8">
        <div className="text-2xl font-bold bg-gradient-to-r from-indigo-400 to-cyan-400 bg-clip-text text-transparent">
          AutoSEO
        </div>
      </Link>

      <nav className="flex-1 space-y-2">
        {[
          { icon: Home, label: "Dashboard", href: "/dashboard" },
          { icon: Search, label: "Crawl", href: "/crawl" },
          { icon: BarChart3, label: "Audit", href: "/audit" },
          { icon: KeyRound, label: "Keywords", href: "/keywords" },
          { icon: FileText, label: "Content", href: "/content" },
          { icon: Settings, label: "Settings", href: "/settings" },
        ].map(({ icon: Icon, label, href }) => (
          <Link
            key={href}
            href={href}
            className="flex items-center gap-3 px-4 py-3 rounded-lg text-zinc-300 hover:bg-zinc-800/50 hover:text-white transition group"
          >
            <Icon className="w-5 h-5 group-hover:text-indigo-400" />
            {label}
          </Link>
        ))}
      </nav>

      <div className="space-y-4 border-t border-zinc-800 pt-4">
        <button
          onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
          className="flex items-center gap-3 w-full px-4 py-3 rounded-lg text-zinc-300 hover:bg-zinc-800/50 transition"
        >
          {theme === "dark" ? (
            <Sun className="w-5 h-5" />
          ) : (
            <Moon className="w-5 h-5" />
          )}
          Theme
        </button>

        <button
          onClick={logout}
          className="flex items-center gap-3 w-full px-4 py-3 rounded-lg text-zinc-300 hover:bg-red-500/10 hover:text-red-400 transition"
        >
          <LogOut className="w-5 h-5" />
          Logout
        </button>
      </div>
    </div>
  );
}
