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
    editable.onSelect(id);
    event.currentTarget.setPointerCapture(event.pointerId);
    dragRef.current = {
      startX: event.clientX,
      startY: event.clientY,
      origX: x,
      origY: y,
      moved: false,
    };
  };

  const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag) return;
    const dx = event.clientX - drag.startX;
    const dy = event.clientY - drag.startY;
    if (Math.abs(dx) > 2 || Math.abs(dy) > 2) drag.moved = true;
    if (!drag.moved) return;
    editable.onMove(id, clamp(drag.origX + dx, -180, 180), clamp(drag.origY + dy, -240, 240));
  };

  const onPointerUp = (event: PointerEvent<HTMLDivElement>) => {
    if (!dragRef.current) return;
    dragRef.current = null;
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
  };

  return (
    <div
      data-badge-item={id}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
