import Link from "next/link";
import { ROUTES } from "./content";

// Every link here must point at a section that is on the page. "Safety" and
// "10 Languages" come back with the sections from #15.
const LINKS = [
  { href: "#how", label: "How it works" },
  { href: "#engine", label: "Sarvam engine" },
  { href: "#agnipariksha", label: "Agnipariksha" },
];

export default function Navbar() {
  return (
    <header className="pm-nav">
      <Link href="/" className="pm-logo" aria-label="PRAMAAN home">
        <span lang="hi" aria-hidden="true">प्रमाण</span>
        <span>PRAMAAN</span>
      </Link>
      <nav aria-label="Sections">
        {LINKS.map((link) => (
          <a key={link.href} href={link.href}>
            {link.label}
          </a>
        ))}
      </nav>
      <Link className="pm-btn pm-btn-primary pm-btn-small" href={ROUTES.organiser}>
        Enter PRAMAAN <span aria-hidden="true">→</span>
      </Link>
    </header>
  );
}
