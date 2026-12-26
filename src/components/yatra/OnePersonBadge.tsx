interface Props {
  name: string;
  /** The other spellings the owner said are really theirs. */
  alsoWritten: string[];
}

/** What a PRAMAAN card could show once the owner has settled their spellings. */
export function OnePersonBadge({ name, alsoWritten }: Props) {
  return (
    <figure>
      <div className="max-w-md border-4 border-ink bg-white">
        <p className="bg-ink px-5 py-2 text-lg font-bold text-signal">One person</p>
        <div className="px-5 py-5">
          <p className="text-3xl leading-tight font-bold break-words">{name}</p>
          {alsoWritten.length > 0 ? (
            <>
              <p className="mt-4 text-ink-soft">Also written as</p>
              <ul className="mt-1 space-y-1 text-xl font-semibold">
                {alsoWritten.map((spelling) => (
                  <li key={spelling} className="break-words">{spelling}</li>
                ))}
              </ul>
            </>
          ) : (
            <p className="mt-4 text-ink-soft">This is the only spelling I use.</p>
          )}
        </div>
      </div>
      <figcaption className="mt-2 text-ink-soft">A preview only. This is not an ID card or legal proof.</figcaption>
    </figure>
  );
}
