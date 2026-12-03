import { from } from './localDB';

export const REMOTE_ENABLED = true;

export function remoteFrom(table: string) {
  return from(table);
}
