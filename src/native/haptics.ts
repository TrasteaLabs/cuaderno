import { Capacitor } from '@capacitor/core'

/** Vibración breve de confirmación. Sin efecto en el navegador. */
export function haptic(kind: 'light' | 'medium' = 'light') {
  if (!Capacitor.isNativePlatform()) return
  void import('@capacitor/haptics').then(({ Haptics, ImpactStyle }) =>
    Haptics.impact({ style: kind === 'light' ? ImpactStyle.Light : ImpactStyle.Medium }).catch(() => undefined),
  )
}
