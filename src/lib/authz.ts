import type { Role } from "./types";

export function canEdit(role: Role): boolean {
  return role === "owner" || role === "editor";
}

export function canManage(role: Role): boolean {
  return role === "owner";
}

export function assertCanSync(role: Role) {
  if (!canEdit(role)) {
    throw new Error("Viewers cannot push document state updates.");
  }
}
