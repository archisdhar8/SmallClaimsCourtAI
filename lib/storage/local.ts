import fs from 'fs/promises'
import path from 'path'
import { v4 as uuidv4 } from 'uuid'
import mime from 'mime-types'
import type { StorageProvider, StoredFile } from '@/types'

export class LocalStorageProvider implements StorageProvider {
  private uploadDir: string

  constructor(uploadDir: string) {
    this.uploadDir = path.resolve(uploadDir)
  }

  async save(
    file: Buffer,
    originalName: string,
    mimeType: string,
    subdir: string
  ): Promise<StoredFile> {
    const ext = mime.extension(mimeType) || path.extname(originalName).slice(1) || 'bin'
    const filename = `${uuidv4()}.${ext}`
    const relativePath = path.join(subdir, filename)
    const absolutePath = path.join(this.uploadDir, relativePath)

    // Ensure directory exists
    await fs.mkdir(path.dirname(absolutePath), { recursive: true })
    await fs.writeFile(absolutePath, file)

    return {
      filename,
      originalName,
      filePath: relativePath,
      mimeType,
      fileSize: file.length,
      url: `/api/files/${relativePath.replace(/\\/g, '/')}`,
    }
  }

  async delete(filePath: string): Promise<void> {
    const absolutePath = path.join(this.uploadDir, filePath)
    try {
      await fs.unlink(absolutePath)
    } catch (err) {
      // Ignore file-not-found errors — idempotent delete
      if ((err as NodeJS.ErrnoException).code !== 'ENOENT') {
        throw err
      }
    }
  }

  getUrl(filePath: string): string {
    return `/api/files/${filePath.replace(/\\/g, '/')}`
  }
}
