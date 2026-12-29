import { useState } from "react";
import { COMMON_FIELDS, MAX_DETAILS, addDetail, fieldLabel, whyNotAdded } from "./badge-designs";
import { SECONDARY, TextField } from "./ui";

export function DetailPicker({ details, onChange }: { details: string[]; onChange: (details: string[]) => void }) {
  const [custom, setCustom] = useState("");
  const [refused, setRefused] = useState<string | null>(null);
  const full = details.length >= MAX_DETAILS;
  const options = [...COMMON_FIELDS, ...details.filter((detail) => !COMMON_FIELDS.some((common) => common === detail))];

  function addCustom() {
    if (full || !custom.trim()) return;
    setRefused(whyNotAdded(details, custom));
    onChange(addDetail(details, custom));
    setCustom("");
  }

  return (
    <fieldset>
      <legend className="text-lg font-semibold">What to show for each person</legend>
      <p className="text-ink-soft" role="status">
        {full ? `That is the most that fits. Turn one off to choose another.` : (refused ?? `Their name is always shown. Choose up to ${MAX_DETAILS} more.`)}
      </p>
      <div className="mt-2.5 flex flex-wrap gap-2">
        {options.map((field) => {
          const on = details.includes(field);
          return (
            <label key={field} className="max-w-full cursor-pointer rounded-lg border-2 border-ink/30 bg-white px-3.5 py-1.5 text-lg wrap-anywhere hover:border-ink has-checked:border-ink has-checked:bg-ink has-checked:text-white has-disabled:cursor-not-allowed has-disabled:opacity-50 has-focus-visible:outline-3 has-focus-visible:outline-offset-3 has-focus-visible:outline-cobalt">
              <input
                type="checkbox"
                checked={on}
                disabled={!on && full}
                onChange={() => onChange(on ? details.filter((detail) => detail !== field) : addDetail(details, field))}
                className="sr-only"
              />
              {fieldLabel(field)}
            </label>
          );
        })}
      </div>
      {!full && (
        <div className="mt-4 flex flex-wrap items-end gap-3">
          <div className="min-w-0 grow basis-52">
            <TextField
              id="custom-detail"
              label="Add your own"
              placeholder="Hostel, blood group, table number"
              maxLength={40}
              value={custom}
              onChange={(event) => setCustom(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter" && !event.nativeEvent.isComposing) addCustom();
              }}
            />
          </div>
          <button type="button" onClick={addCustom} className={SECONDARY}>Add</button>
        </div>
      )}
    </fieldset>
  );
}
