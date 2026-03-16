import type { StorageProvider, StoredFile } from '@/types'

// Re-export the local implementation as the active provider.
// To swap to S3/R2: replace this import and the provider creation below.
export { LocalStorageProvider } from './local'

import { LocalStorageProvider } from './local'

let _provider: StorageProvider | null = null

export function getStorageProvider(): StorageProvider {
  if (!_provider) {
    _provider = new LocalStorageProvider(process.env.UPLOAD_DIR ?? './uploads')
  }
  return _provider
}

export type { StorageProvider, StoredFile }
