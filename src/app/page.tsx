import Link from "next/link";

export default function HomePage() {
  return (
    <main className="min-h-screen flex flex-col items-center justify-center px-6 py-16 text-center">
      <span className="text-xs uppercase tracking-widest text-amber-400 mb-3">
        Sarvam AI Year-End Hackathon
      </span>
      <h1 className="text-4xl sm:text-5xl font-bold tracking-tight mb-4">
        PRAMAAN
      </h1>
      <p className="max-w-xl text-zinc-400 mb-8">
        ID cards and badges you create by talking — that get Indian names right.
      </p>
      <div className="flex flex-wrap gap-4 justify-center">
        <Link
          href="/app/organiser"
          className="px-6 py-3 rounded-lg bg-amber-400 text-zinc-950 font-semibold hover:bg-amber-300 transition"
        >
          Enter PRAMAAN
        </Link>
        <Link
          href="/agnipariksha"
          className="px-6 py-3 rounded-lg border border-zinc-700 text-zinc-200 hover:bg-zinc-900 transition"
        >
          Agnipariksha Scoreboard
        </Link>
      </div>
    </main>
  );
}
