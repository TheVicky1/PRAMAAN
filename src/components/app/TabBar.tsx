import Link from "next/link";

export interface Tab {
  href: string;
  label: string;
  icon: keyof typeof ICONS;
  on: boolean;
}

const ICONS = {
  home: "M4 11.5 12 4.5l8 7M6.5 10v9.5h11V10",
  badge: "M6.5 7.5h11a1 1 0 0 1 1 1v11a1 1 0 0 1-1 1h-11a1 1 0 0 1-1-1v-11a1 1 0 0 1 1-1ZM9 3.5l3 4 3-4M9.5 17h5M12 14.2a1.9 1.9 0 1 0 0-3.8 1.9 1.9 0 0 0 0 3.8Z",
  post: "M5 5.5h14v10h-7l-4 4v-4H5zM9 9h6M9 12h4",
  mine: "M8.5 4.5h10v13M5.5 7.5h10v13h-10zM8.5 17h4M10.5 14a1.7 1.7 0 1 0 0-3.4 1.7 1.7 0 0 0 0 3.4Z",
  organise: "M4.5 6.5h15v13h-15zM4.5 10.5h15M8.5 4v4M15.5 4v4M9 15l2 2 4-4",
} as const;

/** The menu on a phone, where the thumb already is. */
export function TabBar({ tabs }: { tabs: Tab[] }) {
  return (
    <nav aria-label="Menu" data-tabs className="fixed inset-x-0 bottom-0 z-30 border-t-[2.5px] border-ink bg-white pb-[env(safe-area-inset-bottom)] font-brand text-ink md:hidden print:hidden">
      <ul className="grid h-16 grid-cols-5">
        {tabs.map(({ href, label, icon, on }) => (
          <li key={label} className="min-w-0">
            <Link href={href} aria-current={on ? "page" : undefined} className="group flex h-full flex-col items-center justify-center gap-0.5 text-sm font-medium focus-visible:-outline-offset-3 focus-visible:outline-3 focus-visible:outline-cobalt aria-[current=page]:font-bold">
              <span className="rounded-full px-4 py-0.5 group-aria-[current=page]:bg-signal">
                <svg aria-hidden="true" viewBox="0 0 24 24" className="size-6"><path d={ICONS[icon]} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>
              </span>
              {label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
