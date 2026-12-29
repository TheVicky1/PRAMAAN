/** Hanging lanyard strap and metal clasp attached to the top of an ID card. */
export function BadgeLanyard({
  primaryColor,
  accentColor,
}: {
  primaryColor: string;
  accentColor: string;
}) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 120 74"
      className="relative z-10 mx-auto -mb-2.5 block h-[4.5rem] w-[7.5rem] shrink-0 drop-shadow-xs"
    >
      {/* Two angled fabric ribbon sides */}
      <polygon points="34,0 50,0 60,44 48,44" fill={primaryColor} stroke="#1b1642" strokeWidth="2.5" strokeLinejoin="round" />
      <polygon points="70,0 86,0 72,44 60,44" fill={primaryColor} stroke="#1b1642" strokeWidth="2.5" strokeLinejoin="round" />
      {/* Woven accent stripe on ribbon */}
      <line x1="42" y1="0" x2="54" y2="44" stroke={accentColor} strokeWidth="3" />
      <line x1="78" y1="0" x2="66" y2="44" stroke={accentColor} strokeWidth="3" />
      {/* Metal crimp & swivel ring */}
      <rect x="46" y="40" width="28" height="10" rx="3" fill="#d9deea" stroke="#1b1642" strokeWidth="2.5" />
      <circle cx="60" cy="54" r="5" fill="#fff8e9" stroke="#1b1642" strokeWidth="2.5" />
      {/* Badge clip gripping the card slot */}
      <rect x="52" y="57" width="16" height="15" rx="4" fill="#d9deea" stroke="#1b1642" strokeWidth="2.5" />
      <line x1="56" y1="64" x2="64" y2="64" stroke="#1b1642" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

