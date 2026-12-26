"use client";

import type { ReactNode } from "react";

/** A file picker that looks like a button. On phones it also offers the camera. */
export function LetterUpload({ children, onTap, onChosen }: {
  children: ReactNode;
  onTap: () => void;
  onChosen: (file: File) => void;
}) {
  return (
    <label className="hand-drawn block cursor-pointer bg-white px-5 py-2.5 text-center text-lg font-semibold hover:bg-cream has-focus-visible:outline-3 has-focus-visible:outline-offset-3 has-focus-visible:outline-cobalt">
      {children}
      <input
        type="file"
        accept="image/*,application/pdf"
        className="sr-only"
        onClick={onTap}
        onChange={(event) => {
          const file = event.target.files?.[0];
          // Cleared so the same file can be chosen again after a problem.
          event.target.value = "";
          if (file) onChosen(file);
        }}
      />
    </label>
  );
}
