#!/usr/bin/env bash
# OPCIONAL · Recordatorios sin que nadie tenga la app abierta: Amazon EventBridge llama a /api/avisos/barrer
# a las 7 a. m., 12 m. y 6 p. m. de Panamá. No cada 5 minutos: la base no llegaría a dormirse y se acabarían las 100 horas gratuitas del mes (la app se pausa).
# Si la app no responde, reintenta 2 veces como máximo (el valor de fábrica es 185): así una falla no gasta horas de base de datos.
# Crea: 1 regla, 1 conexión, 1 destino y 1 rol de IAM que solo puede llamar a ese destino.
# Uso: bash scripts/avisos-programados.sh preview|production https://direccion-del-sitio
# Quitar todo: bash scripts/avisos-programados.sh --quitar preview|production
set -euo pipefail
R=us-east-2; CTA=$(aws sts get-caller-identity --query Account --output text)
if [ "${1:-}" = --quitar ]; then N="forher-avisos-${2:?entorno}"
  aws events remove-targets --region $R --rule "$N" --ids api >/dev/null; aws events delete-rule --region $R --name "$N"
  aws events delete-api-destination --region $R --name "$N" >/dev/null; aws events delete-connection --region $R --name "$N" >/dev/null
  aws iam delete-role-policy --role-name "$N" --policy-name llamar; aws iam delete-role --role-name "$N"; echo "Quitado"; exit 0; fi
E="${1:?entorno}"; SITIO="${2:?dirección}"; N="forher-avisos-$E"
CLA=$(openssl rand -hex 32); printf %s "$CLA" | aws amplifygen3 var set AVISOS_CLAVE --secret --env "$E" >/dev/null
CON=$(aws events create-connection --region $R --name "$N" --authorization-type API_KEY --auth-parameters "{\"ApiKeyAuthParameters\":{\"ApiKeyName\":\"x-avisos-clave\",\"ApiKeyValue\":\"$CLA\"}}" --query ConnectionArn --output text)
DES=$(aws events create-api-destination --region $R --name "$N" --connection-arn "$CON" --http-method POST --invocation-endpoint "$SITIO/api/avisos/barrer" --invocation-rate-limit-per-second 1 --query ApiDestinationArn --output text)
ROL=$(aws iam create-role --role-name "$N" --assume-role-policy-document "{\"Version\":\"2012-10-17\",\"Statement\":[{\"Effect\":\"Allow\",\"Principal\":{\"Service\":\"events.amazonaws.com\"},\"Action\":\"sts:AssumeRole\",\"Condition\":{\"StringEquals\":{\"aws:SourceAccount\":\"$CTA\"}}}]}" --query Role.Arn --output text)
aws iam put-role-policy --role-name "$N" --policy-name llamar --policy-document "{\"Version\":\"2012-10-17\",\"Statement\":[{\"Effect\":\"Allow\",\"Action\":\"events:InvokeApiDestination\",\"Resource\":\"$DES\"}]}"
sleep 10
aws events put-rule --region $R --name "$N" --schedule-expression "cron(0 12,17,23 * * ? *)" >/dev/null
aws events put-targets --region $R --rule "$N" --targets "[{\"Id\":\"api\",\"Arn\":\"$DES\",\"RoleArn\":\"$ROL\",\"RetryPolicy\":{\"MaximumRetryAttempts\":2,\"MaximumEventAgeInSeconds\":900}}]" >/dev/null
echo "Programado en $E. Vuelve a desplegar $E para que el servidor tome la clave nueva."
