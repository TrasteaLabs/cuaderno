import type { CapacitorConfig } from '@capacitor/cli'

// En desarrollo, CAP_DEV_SERVER=1 carga la app desde Vite (vía `adb reverse tcp:5174 tcp:5174`).
// Nunca se usa en la APK que se entrega.
const devServer = process.env.CAP_DEV_SERVER === '1'

const config: CapacitorConfig = {
  appId: 'com.trastealabs.cuaderno',
  appName: 'Cuaderno',
  webDir: 'dist',
  ...(devServer ? { server: { url: 'http://localhost:5174', cleartext: true } } : {}),
  android: {
    backgroundColor: '#f3f5f4',
  },
  plugins: {
    SystemBars: {
      insetsHandling: 'css',
      initialViewportFitValueHint: 'cover',
      style: 'DEFAULT',
    },
  },
}

export default config
