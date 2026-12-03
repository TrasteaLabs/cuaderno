#!/bin/sh
# Mantiene viva la depuración inalámbrica del móvil de pruebas mientras se prueba desde el PC (D81).
#
# Uso (Git Bash, en segundo plano, antes de la primera prueba en el móvil de cada sesión):
#   sh scripts/adb-keepalive.sh [minutos]        # por defecto 240
#
# Cada 30 s le hace un "ping" al móvil; si ha desaparecido de `adb devices`, lo vuelve a
# conectar por mDNS. Solo usa adb: no toca ajustes del móvil ni de la app.
# Copiado de WeatherApp (tools/adb_keepalive.sh).

export MSYS_NO_PATHCONV=1
MINUTES="${1:-240}"
PING=30

phone() {
  adb devices | awk '/_adb-tls-connect/ && $2=="device" {print $1; exit}'
}

reconnect() {
  for addr in $(adb mdns services | awk '/_adb-tls-connect/ {print $NF}'); do
    adb connect "$addr" >/dev/null 2>&1
  done
}

end=$(( $(date +%s) + MINUTES * 60 ))
while [ "$(date +%s)" -lt "$end" ]; do
  D=$(phone)
  if [ -z "$D" ]; then
    echo "$(date +%H:%M:%S) sin móvil, reconectando"
    reconnect
    D=$(phone)
  fi
  [ -n "$D" ] && adb -s "$D" shell true >/dev/null 2>&1
  sleep "$PING"
done
