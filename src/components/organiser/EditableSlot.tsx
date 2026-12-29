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
  removable = true,
  className = "",
  children,
}: {
  id: string;
  label: string;
  item?: BadgeElementLayout;
  editable?: BadgeEditorActions;
  /** Current text value shown in the inline input when editing. */
  editableText?: string;
  /** False for the parts every badge must show. They get no delete button. */
  removable?: boolean;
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
      onPointerCancel={onPointerUp}
      onDoubleClick={(event) => {
        event.stopPropagation();
        startEdit();
      }}
      style={transform ? { transform } : undefined}
      title={`Drag to move ${label}. Double-click to edit.`}
      className={`group/slot relative select-none rounded-md transition-shadow ${
        editing ? "cursor-text" : "touch-none cursor-grab active:cursor-grabbing"
      } ${
        selected
          ? "z-20 outline-2 outline-offset-2 outline-cobalt"
          : "hover:z-10 hover:outline-2 hover:outline-dashed hover:outline-offset-2 hover:outline-cobalt/75"
      } ${className}`}
    >
      {/* Floating Figma/Canva-style mini toolbar on hover or selection */}
      <div
        data-editor-control="true"
        className={`absolute -top-7 left-0 z-30 flex items-center gap-1 rounded-md border border-ink bg-ink px-1.5 py-0.5 text-xs font-medium text-white shadow-sm transition-opacity ${
          selected || editing ? "opacity-100" : "pointer-events-none opacity-0 group-hover/slot:pointer-events-auto group-hover/slot:opacity-100"
        }`}
      >
        <span className="max-w-[7rem] truncate px-0.5 text-[11px] opacity-85">{label}</span>
        {editableText !== undefined && !editing && (
          <button
            type="button"
            aria-label={`Edit ${label}`}
            onClick={(event) => {
              event.stopPropagation();
              startEdit();
            }}
            className="rounded px-1 py-0.5 hover:bg-white/20"
          >
            Edit
          </button>
        )}
        {removable && (
          <button
            type="button"
            aria-label={`Delete ${label}`}
            onClick={(event) => {
              event.stopPropagation();
              editable.onDelete(id);
            }}
            className="rounded px-1 py-0.5 text-rani hover:bg-geru hover:text-white"
          >
            ×
          </button>
        )}
      </div>

      {editing ? (
        <input
          data-editor-control="true"
          type="text"
          autoFocus
          aria-label={`Edit ${label} text`}
          value={draft}
          maxLength={120}
          onChange={(event) => setDraft(event.target.value)}
          onBlur={commitEdit}
          onKeyDown={(event) => {
            if (event.key === "Enter") {
              event.preventDefault();
              commitEdit();
            } else if (event.key === "Escape") {
              event.preventDefault();
              setEditing(false);
            }
          }}
          className="w-full min-w-[8rem] rounded border-2 border-cobalt bg-white px-2 py-0.5 text-base font-medium text-ink outline-none"
        />
      ) : (
        children
      )}
    </div>
  );
}
