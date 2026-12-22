#!/usr/bin/env bash
# Genera las claves de push (VAPID) de un entorno y las guarda sin mostrarlas. No crea recursos de AWS ni tiene costo.
# Uso: bash scripts/avisos-claves.sh preview|production
set -euo pipefail
E="${1:?preview o production}"
if aws amplifygen3 var list --env "$E" 2>/dev/null | grep -q AVISOS_PRIVADA; then echo "$E ya tiene claves de avisos"; exit 0; fi
read -r PUB PRI CLA < <(node -e '
const c=require("node:crypto"),b=(x)=>Buffer.from(x,"base64url")
const {privateKey}=c.generateKeyPairSync("ec",{namedCurve:"prime256v1"}),j=privateKey.export({format:"jwk"})
console.log(Buffer.concat([Buffer.from([4]),b(j.x),b(j.y)]).toString("base64url"),j.d,c.randomBytes(32).toString("base64url"))')
aws amplifygen3 var set AVISOS_PUBLICA "$PUB" --env "$E" >/dev/null
printf %s "$PRI" | aws amplifygen3 var set AVISOS_PRIVADA --secret --env "$E" >/dev/null
printf %s "$CLA" | aws amplifygen3 var set AVISOS_CLAVE --secret --env "$E" >/dev/null
echo "Claves de avisos listas en $E"
