import Link from "next/link";
import { ROUTES } from "./content";

const LINKS = [
  { href: "#how", label: "How it works" },
  { href: "#engine", label: "Sarvam engine" },
  { href: "#agnipariksha", label: "Agnipariksha" },
  { href: "#safety", label: "Safety" },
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
