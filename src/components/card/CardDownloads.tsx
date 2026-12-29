"use client";

import { useState, type RefObject } from "react";
import { PRIMARY, SECONDARY } from "@/components/organiser/ui";
import { Notice } from "@/components/participate/ui";
import { fileName, pdfPage, saveFile, takePicture, toFile } from "./export";

export function CardDownloads({ card, names, quiet = false }: {
  card: RefObject<HTMLDivElement | null>;
  /** For the file name: the event and the person. */
  names: string[];
  /** Where something else is the main thing to do. */
  quiet?: boolean;
}) {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [failed, setFailed] = useState(false);

  const download = async (kind: "png" | "pdf") => {
    if (!card.current || busy) return;
    setBusy(true);
    setFailed(false);
    setMessage("");
    try {
      const { canvas, logoMissing } = await takePicture(card.current);
      if (kind === "png") {
        saveFile(await toFile(canvas, "image/png", fileName(names, "png")));
      } else {
        const jpeg = await toFile(canvas, "image/jpeg", "card.jpg");
        const page = pdfPage(new Uint8Array(await jpeg.arrayBuffer()), canvas.width, canvas.height);
        saveFile(new File([page as BlobPart], fileName(names, "pdf"), { type: "application/pdf" }));
      }
      setMessage(logoMissing ? "Card saved without the logo, because the website it comes from doesn't allow copying." : "Card saved to your downloads.");
    } catch {
      setFailed(true);
    }
    setBusy(false);
  };

  return (
    <div>
      <div className="flex flex-wrap gap-3">
        <button type="button" disabled={busy} onClick={() => download("pdf")} className={quiet ? SECONDARY : PRIMARY}>Download PDF to print</button>
        <button type="button" disabled={busy} onClick={() => download("png")} className={SECONDARY}>Download picture</button>
      </div>
      <p role="status" className="mt-2 text-lg leading-snug">{busy ? "Making your file" : message}</p>
      {failed && <Notice>The file could not be made. Try again, or take a screenshot of the card.</Notice>}
    </div>
  );
}
