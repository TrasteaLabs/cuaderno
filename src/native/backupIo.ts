import { Capacitor } from '@capacitor/core'
import { Directory, Filesystem } from '@capacitor/filesystem'
import { bytesToBase64 } from '../store/files'

/**
 * Dónde se escribe la copia mientras se genera: un archivo temporal de la app (Android) que
 * luego se comparte, o un Blob que se descarga (navegador). Se escribe por trozos.
 */
export interface BackupTarget {
  sink: (bytes: Uint8Array) => Promise<void>
  /** Abre «Compartir» (Drive, Quick Share, WhatsApp…) o descarga el archivo. */
  deliver: () => Promise<void>
}

export function backupFileName(childName: string, now = new Date()): string {
  const p = (n: number) => String(n).padStart(2, '0')
  const slug = childName.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'cuaderno'
  return `cuaderno-${slug}-${now.getFullYear()}-${p(now.getMonth() + 1)}-${p(now.getDate())}.cuaderno`
}

export async function createBackupTarget(fileName: string): Promise<BackupTarget> {
  if (!Capacitor.isNativePlatform()) {
    const parts: Uint8Array[] = []
    return {
      sink: async (b) => void parts.push(b.slice()),
      deliver: async () => {
        const url = URL.createObjectURL(new Blob(parts as BlobPart[], { type: 'application/octet-stream' }))
        const a = Object.assign(document.createElement('a'), { href: url, download: fileName })
        a.click()
        setTimeout(() => URL.revokeObjectURL(url), 30_000)
      },
    }
  }
  const path = `exports/${fileName}`
  // Se borran exportaciones anteriores: no tiene sentido acumular copias dentro de la propia app.
  await Filesystem.rmdir({ path: 'exports', directory: Directory.Cache, recursive: true }).catch(() => undefined)
  let first = true
  return {
    sink: async (bytes) => {
      const data = bytesToBase64(bytes)
      if (first) {
        await Filesystem.writeFile({ path, data, directory: Directory.Cache, recursive: true })
        first = false
      } else {
        await Filesystem.appendFile({ path, data, directory: Directory.Cache })
      }
    },
    deliver: async () => {
      const { uri } = await Filesystem.getUri({ path, directory: Directory.Cache })
      const { Share } = await import('@capacitor/share')
      await Share.share({ title: 'Copia del cuaderno', files: [uri], dialogTitle: 'Guardar la copia en…' })
    },
  }
}
