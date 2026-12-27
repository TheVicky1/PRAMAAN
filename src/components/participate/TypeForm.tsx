"use client";

import { useState, type FormEvent } from "react";
import { fieldLabel } from "@/components/organiser/badge-designs";
import { PRIMARY, TextField } from "@/components/organiser/ui";
import { htmlLang } from "@/lib/languages";
import { LANGUAGE_BY_CODE } from "@/types/pramaan";
import type { CardDraft, Edits } from "./flow";
import { LINK, Notice } from "./ui";

export function TypeForm({ card, details, onSave, onClose }: {
  card: CardDraft;
  details: string[];
  onSave: (edits: Edits) => void;
  onClose: () => void;
}) {
  const [fullNameEn, setFullNameEn] = useState(card.fullNameEn);
  const [fullNameNative, setFullNameNative] = useState(card.fullNameNative);
  const [fields, setFields] = useState(card.fields);
  const [needsLatin, setNeedsLatin] = useState(false);
  const language = LANGUAGE_BY_CODE[card.languageCode];

  const save = (event: FormEvent) => {
    event.preventDefault();
    if (!/\p{Script=Latin}/u.test(fullNameEn)) return setNeedsLatin(true);
    onSave({ fullNameEn, fullNameNative, fields });
  };

  return (
    <form onSubmit={save} className="space-y-5">
      <TextField id="name-en" label="Name in English letters" required maxLength={120} autoComplete="name" value={fullNameEn} onChange={(event) => setFullNameEn(event.target.value)} />
      <TextField id="name-native" label={`Name in ${language.englishName}`} lang={htmlLang(card.languageCode)} maxLength={120} autoComplete="off" value={fullNameNative} onChange={(event) => setFullNameNative(event.target.value)} />
      {details.map((field, index) => (
        <TextField key={field} id={`detail-${index}`} label={fieldLabel(field)} maxLength={120} autoComplete="off" value={fields[field] ?? ""} onChange={(event) => setFields({ ...fields, [field]: event.target.value })} />
      ))}
      <p className="text-ink-soft">The organiser will see what you typed and check it.</p>
      {needsLatin && <Notice>The first box needs English letters, for example Kartik Rao.</Notice>}
      <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
        <button type="submit" className={PRIMARY}>Use these details</button>
        <button type="button" onClick={onClose} className={LINK}>Cancel</button>
      </div>
    </form>
  );
}
