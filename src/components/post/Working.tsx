const BARS = [0.5, 0.85, 1, 0.7, 0.45];

/** Takes the place of the microphone while Sarvam works on what was said. */
export function Working({ says }: { says: string }) {
  return (
    <div className="flex flex-col items-center gap-5 text-center sm:items-start sm:text-left">
      <span aria-hidden="true" className="flex size-44 items-center justify-center gap-2.5 rounded-full bg-ink text-signal">
        {BARS.map((height, bar) => (
          <span key={bar} className="w-3 origin-center animate-sound rounded-full bg-current motion-reduce:animate-none" style={{ height: `${height * 5}rem`, animationDelay: `${bar * -170}ms` }} />
        ))}
      </span>
      <div>
        <p className="font-display text-3xl leading-tight sm:text-4xl">{says}</p>
        <p className="mt-2 text-lg leading-snug">This can take a few seconds.</p>
      </div>
    </div>
  );
}
