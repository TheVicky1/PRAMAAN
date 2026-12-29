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
