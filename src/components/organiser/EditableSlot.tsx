"use client";

import { useRef, useState, type PointerEvent, type ReactNode } from "react";
import type { BadgeElementLayout } from "@/types/pramaan";

const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, Math.round(value)));

export interface BadgeEditorActions {
  selectedId: string | null;
  onSelect: (id: string | null) => void;
  onMove: (id: string, x: number, y: number) => void;
  onEditText: (id: string, text: string) => void;
  onDelete: (id: string) => void;
}

export function EditableSlot({
  id,
  label,
  item,
  editable,
  editableText,
  className = "",
  children,
}: {
  id: string;
  label: string;
  item?: BadgeElementLayout;
  editable?: BadgeEditorActions;
  /** Current text value shown in the inline input when editing. */
  editableText?: string;
  className?: string;
  children: ReactNode;
}) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState("");
  const dragRef = useRef<{ startX: number; startY: number; origX: number; origY: number; moved: boolean } | null>(null);

  if (item?.hidden) return null;

  const x = item?.x ?? 0;
  const y = item?.y ?? 0;
  const transform = x || y ? `translate(${x}px, ${y}px)` : undefined;

  if (!editable) {
    return (
      <div className={className} style={transform ? { transform } : undefined}>
        {children}
      </div>
    );
  }

  const selected = editable.selectedId === id;

  const startEdit = () => {
    if (editableText === undefined) return;
    setDraft(editableText);
    setEditing(true);
    editable.onSelect(id);
  };

  const commitEdit = () => {
    setEditing(false);
    const trimmed = draft.trim();
    if (trimmed) editable.onEditText(id, trimmed);
  };

  const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (editing || event.button !== 0) return;
    if ((event.target as HTMLElement).closest("[data-editor-control]")) return;
    event.stopPropagation();
