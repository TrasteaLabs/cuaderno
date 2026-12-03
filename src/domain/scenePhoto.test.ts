import { describe, expect, it } from 'vitest'
import { latestScenePhoto, type ScenePhotoCandidate } from './scenePhoto'

/** Una foto de sus recuerdos (encargo 001, H5): por defecto, JPEG sin fecha EXIF y sin quitar. */
const photo = (fileId: string, at: string, more: Partial<ScenePhotoCandidate> = {}): ScenePhotoCandidate => ({
  fileId,
  mime: 'image/jpeg',
  takenAt: null,
  createdAt: at,
  deletedAt: null,
  ...more,
})

describe('latestScenePhoto (la foto de la escena)', () => {
  it('sin fotos, null', () => {
    expect(latestScenePhoto([])).toBeNull()
  })

  it('la más reciente, por la fecha de la foto si la hay y si no por cuándo se guardó', () => {
    const list = [
      photo('vieja', '2026-11-01T10:00:00Z'),
      // Guardada hoy, pero hecha hace un mes: cuenta su fecha de foto.
      photo('importada', '2026-11-07T10:00:00Z', { takenAt: '2026-10-05T10:00:00Z' }),
      photo('nueva', '2026-11-05T10:00:00Z'),
    ]
    expect(latestScenePhoto(list)).toBe('nueva')
  })

  it('PNG y WebP también valen', () => {
    expect(latestScenePhoto([photo('a', '2026-11-01T10:00:00Z'), photo('b', '2026-11-02T10:00:00Z', { mime: 'image/png' })])).toBe('b')
    expect(latestScenePhoto([photo('a', '2026-11-01T10:00:00Z'), photo('w', '2026-11-03T10:00:00Z', { mime: 'image/webp' })])).toBe('w')
  })

  for (const [name, more] of [
    ['un vídeo', { mime: 'video/mp4' }],
    ['un audio', { mime: 'audio/mp4' }],
    ['una HEIC', { mime: 'image/heic' }],
    ['una HEIF', { mime: 'image/heif' }],
    ['una foto quitada', { deletedAt: '2026-11-07T12:00:00Z' }],
  ] as const) {
    it(`si la última es ${name}, sale la anterior válida`, () => {
      const list = [photo('anterior', '2026-11-01T10:00:00Z'), photo('ultima', '2026-11-07T10:00:00Z', more)]
      expect(latestScenePhoto(list)).toBe('anterior')
    })
  }

  it('si ninguna vale, null', () => {
    expect(latestScenePhoto([photo('v', '2026-11-01T10:00:00Z', { mime: 'video/mp4' }), photo('q', '2026-11-02T10:00:00Z', { deletedAt: '2026-11-03T10:00:00Z' })])).toBeNull()
  })

  it('con fechas iguales, el orden es estable: gana la primera de la lista', () => {
    const a = photo('a', '2026-11-05T10:00:00Z')
    const b = photo('b', '2026-11-05T10:00:00Z')
    expect(latestScenePhoto([a, b])).toBe('a')
    expect(latestScenePhoto([b, a])).toBe('b')
    // Llamarla otra vez con lo mismo da lo mismo.
    expect(latestScenePhoto([a, b])).toBe(latestScenePhoto([a, b]))
  })
})
