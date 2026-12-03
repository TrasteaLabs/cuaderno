import type { DoodleKind } from '../../domain/albumTemplates'

/**
 * Dibujitos de trazo fino para las páginas del álbum (D34): acompañan sin cargar. Un trazo sin
 * relleno, en el color que les toca.
 */
const PATHS: Record<DoodleKind, string> = {
  leaf: 'M10 41C18 31 26 21 38 8M18 31c-6-2-9-6-9-10 5 0 8 3 9 10zM24 24c6 1 9 5 10 9-5 1-9-2-10-9zM29 17c-5-3-6-7-5-10 4 1 6 5 5 10zM33 12c5 0 8 2 9 5-4 1-7 0-9-5z',
  heart: 'M24 39C14 32 7 26 7 18a8 8 0 0 1 17-3 8 8 0 0 1 17 3c0 8-7 14-17 21z',
  sparkles: 'M17 7v15M9.5 14.5h15M34 25v11M28.5 30.5h11M37 7v6M34 10h6',
  sun: 'M24 17a7 7 0 1 0 0 14 7 7 0 1 0 0-14zM24 6v5M24 37v5M6 24h5M37 24h5M11.3 11.3l3.5 3.5M33.2 33.2l3.5 3.5M11.3 36.7l3.5-3.5M33.2 14.8l3.5-3.5',
  moon: 'M30 8a16 16 0 1 0 10 26A13 13 0 1 1 30 8z',
  star: 'M24 7l4.9 10.5 11.1 1.2-8.4 7.5 2.4 11-10-5.8-10 5.8 2.4-11-8.4-7.5 11.1-1.2z',
  cloud: 'M14 35h22a7 7 0 0 0 0-14 10 10 0 0 0-19-2 7.5 7.5 0 0 0-3 16z',
  flower: 'M24 17a3 3 0 1 0 0 6 3 3 0 1 0 0-6zM24 9.5a4 4 0 1 0 0 7.5M30.5 15a4 4 0 1 0-4.3 6.2M28.6 26.5a4 4 0 1 0-4.6-3.6M19.4 26.5a4 4 0 1 0 4.6-3.6M17.5 15a4 4 0 1 0 4.3 6.2M24 26v16M24 35c4-4 8-4 10-3-2 4-6 5-10 3z',
  bunny: 'M24 13a6 6 0 1 0 0 12 6 6 0 1 0 0-12zM21 14c-2-6-2-10 0-10s3 4 2 10M27 14c0-6 1-10 3-10s1 4-1 10M18 40c-4-7-1-15 6-15s10 8 6 15zM31 37a2.5 2.5 0 1 0 4 2',
  rainbow: 'M8 35a16 16 0 0 1 32 0M13 35a11 11 0 0 1 22 0M18 35a6 6 0 0 1 12 0',
  balloon: 'M24 6c-5 0-9 5-9 11s5 11 9 11 9-5 9-11-4-11-9-11zM22 30l2-2 2 2zM24 30c-3 4 3 7 0 12',
  shell: 'M24 39L10 23a14 14 0 0 1 28 0zM24 39l-7-25M24 39V10M24 39l7-25',
  snowflake: 'M24 6v36M8.4 15l31.2 18M8.4 33l31.2-18M20 9l4 4 4-4M20 39l4-4 4 4',
  plane: 'M6 24l36-14-12 30-6-12zM24 28l18-18M6 34c4 2 8 3 12 2',
}

export function Doodle({ kind, className, style }: { kind: DoodleKind; className?: string; style?: React.CSSProperties }) {
  return (
    <svg viewBox="0 0 48 48" className={className} style={style} fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d={PATHS[kind]} />
    </svg>
  )
}
