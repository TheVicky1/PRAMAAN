import { BadgePreview } from "./BadgePreview";
import { BADGE_DESIGNS, type BadgeLook } from "./badge-designs";

const sameLook = (a: BadgeLook, b: BadgeLook) =>
  a.badgeStyle === b.badgeStyle && a.primaryColor === b.primaryColor && a.accentColor === b.accentColor;

function ColorField({ label, value, onChange }: { label: string; value: string; onChange: (color: string) => void }) {
  return (
    <label className="flex items-center gap-2.5 text-lg">
      <input type="color" value={value} onChange={(event) => onChange(event.target.value)} className="h-10 w-14 cursor-pointer rounded-md border-2 border-ink bg-white p-1 focus-visible:outline-3 focus-visible:outline-offset-3 focus-visible:outline-cobalt" />
      {label}
    </label>
  );
}

export function DesignPicker({ look, onChange }: { look: BadgeLook; onChange: (look: BadgeLook) => void }) {
  return (
    <fieldset>
      <legend className="text-lg font-semibold">Design</legend>
      <div className="mt-2 grid grid-cols-[repeat(auto-fill,minmax(7.75rem,1fr))] gap-x-3 gap-y-4 lg:grid-cols-4">
        {BADGE_DESIGNS.map(({ id, name, sample, ...design }) => (
          <label key={id} className="group cursor-pointer">
            <input type="radio" name="design" value={id} checked={sameLook(design, look)} onChange={() => onChange(design)} className="peer sr-only" />
            <span
              aria-hidden="true"
              className="relative block h-44 overflow-hidden rounded-xl border-2 border-line bg-mist group-hover:border-ink peer-checked:border-ink peer-checked:ring-3 peer-checked:ring-ink peer-focus-visible:outline-3 peer-focus-visible:outline-offset-5 peer-focus-visible:outline-cobalt"
            >
              {/* The real badge, shrunk, so what is picked is what is printed. */}
              <span className="absolute left-1/2 top-3 block w-[22rem] origin-top -translate-x-1/2 scale-[.285]">
                <BadgePreview event={{ name: "Tech Fest", logoUrl: null, themeConfig: { ...design, fields: ["college", "role"] } }} issuerName="Sangam Club" sampleLanguage={sample} />
              </span>
            </span>
            <span className="mt-1.5 block leading-snug peer-checked:font-semibold">{name}</span>
          </label>
        ))}
      </div>
      <div className="mt-5 flex flex-wrap gap-x-7 gap-y-3">
        <ColorField label="Main colour" value={look.primaryColor} onChange={(primaryColor) => onChange({ ...look, primaryColor })} />
        <ColorField label="Second colour" value={look.accentColor} onChange={(accentColor) => onChange({ ...look, accentColor })} />
      </div>
    </fieldset>
  );
}
