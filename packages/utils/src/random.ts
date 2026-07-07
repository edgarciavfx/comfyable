import { randomUUID } from "node:crypto";

export function randomClientId(): string {
  return randomUUID();
}
