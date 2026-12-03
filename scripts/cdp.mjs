// Ejecuta JavaScript en el WebView de Cuaderno dev en el móvil de pruebas (APK de depuración, skill `pruebas-en-movil`).
// Uso: node scripts/cdp.mjs "expresión"   (requiere adb forward tcp:9222 localabstract:webview_devtools_remote_<pid>)
const expr = process.argv[2]
const targets = await (await fetch('http://127.0.0.1:9222/json')).json()
const page = targets.find((t) => t.type === 'page')
if (!page) throw new Error('No hay ningún WebView')
const ws = new WebSocket(page.webSocketDebuggerUrl)
await new Promise((r) => ws.addEventListener('open', r))
ws.send(JSON.stringify({ id: 1, method: 'Runtime.evaluate', params: { expression: expr, awaitPromise: true, returnByValue: true } }))
const msg = await new Promise((r) => ws.addEventListener('message', (e) => r(JSON.parse(e.data))))
ws.close()
const res = msg.result
if (res?.exceptionDetails) {
  console.error('ERROR', JSON.stringify(res.exceptionDetails.exception?.description ?? res.exceptionDetails).slice(0, 2000))
  process.exit(1)
}
console.log(typeof res?.result?.value === 'string' ? res.result.value : JSON.stringify(res?.result?.value, null, 1))
