#!/usr/bin/env bash
# Crea la credencial de envío de For Her y la guarda como secreto del entorno, sin mostrarla.
# Permiso único: enviar correos de forherpanama.com con el remitente citas@. No lee ni cambia nada más.
# Uso (CloudShell):  bash scripts/credencial-correo.sh [preview|production]
set -euo pipefail
ENTORNO="${1:-preview}"; REGION=us-east-2; DOMINIO=forherpanama.com; USUARIO=forher-correos
CUENTA=$(aws sts get-caller-identity --query Account --output text)
aws iam get-user --user-name $USUARIO >/dev/null 2>&1 || aws iam create-user --user-name $USUARIO --tags Key=proyecto,Value=forherpanama >/dev/null
aws iam put-user-policy --user-name $USUARIO --policy-name solo-enviar-citas --policy-document "{\"Version\":\"2012-10-17\",\"Statement\":[{\"Effect\":\"Allow\",\"Action\":\"ses:SendRawEmail\",\"Resource\":\"arn:aws:ses:$REGION:$CUENTA:identity/*\",\"Condition\":{\"StringEquals\":{\"ses:FromAddress\":\"citas@$DOMINIO\"}}}]}"
N=$(aws iam list-access-keys --user-name $USUARIO --query 'length(AccessKeyMetadata)' --output text)
# Una clave por entorno (IAM permite dos): así se puede retirar la de uno sin afectar al otro
if aws amplifygen3 var list --env "$ENTORNO" 2>/dev/null | grep -q CORREO_SMTP_CLAVE; then echo "$ENTORNO ya tiene su clave: no se crea otra."; exit 1; fi
if [ "$N" -ge 2 ]; then echo "$USUARIO ya tiene dos claves: no se crea otra."; exit 1; fi
read -r LLAVE SECRETO < <(aws iam create-access-key --user-name $USUARIO --query 'AccessKey.[AccessKeyId,SecretAccessKey]' --output text)
CLAVE=$(SECRETO="$SECRETO" REGION=$REGION python3 -c '
import os,hmac,hashlib,base64
f=lambda k,m: hmac.new(k,m.encode(),hashlib.sha256).digest()
s=("AWS4"+os.environ["SECRETO"]).encode()
for m in ("11111111",os.environ["REGION"],"ses","aws4_request","SendRawEmail"): s=f(s,m)
print(base64.b64encode(bytes([4])+s).decode())')
guardar() { printf %s "$2" | aws amplifygen3 var set "$1" --secret "${@:3}" --env "$ENTORNO" >/dev/null; }
guardar CORREO_SMTP_USUARIO "$LLAVE" --scope BACKEND; guardar CORREO_SMTP_CLAVE "$CLAVE" --scope BACKEND
guardar CITAS_SMTP_USUARIO "$LLAVE"; guardar CITAS_SMTP_CLAVE "$CLAVE"
aws amplifygen3 var set CITAS_SMTP_HOST email-smtp.$REGION.amazonaws.com --env "$ENTORNO" >/dev/null
aws amplifygen3 var set CITAS_DE "For Her Panamá <citas@$DOMINIO>" --env "$ENTORNO" >/dev/null
aws amplifygen3 var set CITAS_RESPONDER "info@$DOMINIO" --env "$ENTORNO" >/dev/null
echo "Credencial lista en $ENTORNO"
