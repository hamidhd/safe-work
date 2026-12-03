export interface PendingOperation {
  id: string;
  table: string;
  operation: 'insert' | 'update' | 'delete';
  data: any;
  timestamp: number;
  synced: boolean;
}

class OfflineStorage {
  async init(): Promise<void> {}
  async addPendingOperation(_operation: Omit<PendingOperation, 'id' | 'timestamp' | 'synced'>): Promise<void> {}
  async getPendingOperations(): Promise<PendingOperation[]> { return []; }
  async markOperationSynced(_id: string): Promise<void> {}
  async cacheData(_table: string, _data: any[]): Promise<void> {}
  async getCachedData(_table: string): Promise<any[]> { return []; }
  async addCachedItem(_table: string, _item: any): Promise<void> {}
  async removeCachedItem(_table: string, _id: string): Promise<void> {}
}

export const offlineStorage = new OfflineStorage();
