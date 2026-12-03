import { healthApi } from './api';

class SyncManager {
  private syncInterval: number | null = null;

  async startAutoSync(_intervalMs = 30000): Promise<void> {
    // All operations are persisted directly on the Express SQLite server
  }

  stopAutoSync(): void {
    if (this.syncInterval) {
      window.clearInterval(this.syncInterval);
      this.syncInterval = null;
    }
  }

  async syncAll(): Promise<void> {
    try {
      await healthApi.get();
    } catch {
      // ignore health check errors
    }
  }

  async saveOffline(_table: string, _operation: 'insert' | 'update' | 'delete', _data: unknown): Promise<void> {
    // No-op: client talks directly to Express SQLite backend
  }

  async loadFromCache(_table: string): Promise<unknown[]> {
    return [];
  }

  async cacheServerData(_table: string, _data: unknown[]): Promise<void> {
    // No-op
  }
}

export const syncManager = new SyncManager();
