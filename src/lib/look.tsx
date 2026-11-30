/** Small, stable visual identities for models and people. */

const MODEL_COLORS = ["#7c3aed", "#0891b2", "#db2777", "#ea580c", "#059669", "#2563eb", "#ca8a04", "#9333ea"];
const AVATAR_COLORS = ["#4f46e5", "#0e7490", "#be185d", "#b45309", "#047857", "#7c3aed", "#1d4ed8", "#a21caf"];

export function modelColor(modelId: number): string {
  return MODEL_COLORS[(modelId - 1) % MODEL_COLORS.length];
}

export function avatarColor(userId: number): string {
  return AVATAR_COLORS[(userId - 1) % AVATAR_COLORS.length];
}

export function initials(name: string): string {
  const parts = name.trim().split(/\s+/);
  const letters = parts.length > 1 ? parts[0][0] + parts[parts.length - 1][0] : name.slice(0, 2);
  return letters.toUpperCase();
}

export function Avatar({ id, name }: { id: number; name: string }) {
  return (
    <span className="avatar" style={{ background: avatarColor(id) }} aria-hidden="true">
      {initials(name)}
    </span>
  );
}

export function ModelSwatch({ id }: { id: number }) {
  return (
    <span className="inline-block size-2 shrink-0 rounded-[2px]" style={{ background: modelColor(id) }} aria-hidden="true" />
  );
}

/** "@handle", or "Pending account" for a slot whose Instagram account isn't set up yet. */
export function handleLabel(handle: string | null | undefined): string {
  return handle ? `@${handle}` : "Pending account";
}
