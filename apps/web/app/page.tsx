import { ArrowRight } from "lucide-react";
import Link from "next/link";

export default function Home() {
  return (
    <div className="min-h-screen bg-gradient-to-br from-zinc-900 via-zinc-800 to-zinc-900">
      <nav className="p-6 border-b border-zinc-800">
        <div className="max-w-7xl mx-auto flex items-center justify-between">
          <div className="text-2xl font-bold bg-gradient-to-r from-indigo-400 to-cyan-400 bg-clip-text text-transparent">
            AutoSEO
          </div>
          <div className="flex gap-4">
            <Link
              href="/login"
              className="px-4 py-2 text-zinc-300 hover:text-white transition"
            >
              Sign in
            </Link>
            <Link
              href="/register"
              className="px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 transition"
            >
              Get started
            </Link>
          </div>
        </div>
      </nav>

      <div className="max-w-6xl mx-auto px-6 py-20 text-center">
        <h1 className="text-5xl md:text-7xl font-bold text-white mb-6 leading-tight">
          AI-Powered{" "}
          <span className="bg-gradient-to-r from-indigo-400 to-cyan-400 bg-clip-text text-transparent">
            SEO Automation
          </span>
        </h1>

        <p className="text-xl text-zinc-300 mb-8 max-w-2xl mx-auto">
          Crawl websites, audit SEO, discover keywords, generate content, and
          track rankings with AI agents running 24/7
        </p>

        <div className="flex gap-4 justify-center mb-16">
          <Link
            href="/register"
            className="px-8 py-4 bg-gradient-to-r from-indigo-600 to-cyan-600 text-white rounded-lg font-semibold hover:from-indigo-700 hover:to-cyan-700 transition flex items-center gap-2"
          >
            Start free <ArrowRight className="w-5 h-5" />
          </Link>
          <Link
            href="#features"
            className="px-8 py-4 border border-zinc-600 text-white rounded-lg hover:border-indigo-500 transition"
          >
            Learn more
          </Link>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 text-left">
          {[
            {
              title: "Website Crawler",
              desc: "Crawl every page, detect orphans, extract metadata",
            },
            {
              title: "SEO Audit",
              desc: "Find issues: broken links, thin content, missing tags",
            },
            {
              title: "Keyword Research",
              desc: "Discover and cluster keywords by semantic intent",
            },
            {
              title: "Content Pipeline",
              desc: "AI-generated content with EEAT optimization",
            },
            {
              title: "Rank Tracking",
              desc: "Monitor keyword rankings and SERP features",
            },
            {
              title: "Competitor Analysis",
              desc: "Analyze competitor content and identify gaps",
            },
          ].map((feature) => (
            <div
              key={feature.title}
              className="bg-zinc-800/30 border border-zinc-700 rounded-lg p-6 hover:border-indigo-500/50 transition"
            >
              <h3 className="text-lg font-semibold text-white mb-2">
                {feature.title}
              </h3>
              <p className="text-zinc-400 text-sm">{feature.desc}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
