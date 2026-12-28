#!/usr/bin/env bash
# Publica infra/copias.yaml: copia diaria de la base, probada, y avisos de uso por correo. Se corre en CloudShell.
# Muestra los cambios y espera un «si» antes de aplicarlos. Se detiene si algo con datos se borra o se reemplaza.
# Volver atrás: aws cloudformation delete-stack --stack-name forher-copias --region us-east-2 (las copias guardadas se conservan).
set -euo pipefail
export AWS_PAGER='' AWS_REGION=us-east-2 AWS_DEFAULT_REGION=us-east-2
P=forher-copias; F="$(dirname "$0")/copias.yaml"; C="cambio-$(date +%s)"; cf() { aws cloudformation "$@"; }

ESTADO=$(cf describe-stacks --stack-name $P --query 'Stacks[0].StackStatus' --output text 2>/dev/null || echo NUEVA)
case $ESTADO in
  NUEVA|REVIEW_IN_PROGRESS) TIPO=CREATE; FIN=stack-create-complete ;;
  *_IN_PROGRESS|ROLLBACK_COMPLETE|*FAILED) echo "ALTO: está en $ESTADO. No se cambió nada"; exit 1 ;;
  *) TIPO=UPDATE; FIN=stack-update-complete ;;
esac
if [ $TIPO = CREATE ]; then
  read -rp 'Correo que recibirá los avisos: ' CORREO </dev/tty
  [[ $CORREO =~ ^[^@[:space:]]+@[^@[:space:]]+\.[a-zA-Z]{2,}$ ]] || { echo 'ALTO: ese correo no es válido. No se cambió nada'; exit 1; }
  PARAM="ParameterKey=Correo,ParameterValue=$CORREO"
else PARAM='ParameterKey=Correo,UsePreviousValue=true'; fi

cf create-change-set --stack-name $P --change-set-name "$C" --change-set-type $TIPO --template-body "file://$F" --parameters "$PARAM" --capabilities CAPABILITY_IAM >/dev/null
cf wait change-set-create-complete --stack-name $P --change-set-name "$C" || { cf describe-change-set --stack-name $P --change-set-name "$C" --query StatusReason --output text; exit 1; }
ver() { cf describe-change-set --stack-name $P --change-set-name "$C" --query "$1" --output "$2"; }
echo; echo 'CAMBIOS (Add = nuevo, Modify = cambia, Remove = se borra)'
ver 'Changes[].ResourceChange.[Action,Replacement,ResourceType,LogicalResourceId]' text
MALO=$(ver "Changes[?ResourceChange.ResourceType=='AWS::S3::Bucket' && (ResourceChange.Action=='Remove' || ResourceChange.Replacement=='True' || ResourceChange.Replacement=='Conditional')].ResourceChange.LogicalResourceId" text)
[ -z "$MALO" ] || { echo "ALTO: se borraría o reemplazaría la carpeta de copias. No se cambió nada"; exit 1; }
read -rp 'Escribe si para aplicarlos: ' OK </dev/tty
[[ $OK =~ ^[sS][iIíÍ]$ ]] || { echo 'No se aplicó nada'; exit 0; }

cf execute-change-set --stack-name $P --change-set-name "$C"
echo 'Aplicando, unos 2 minutos...'
cf wait $FIN --stack-name $P || { echo 'ALTO: no se pudo aplicar y se deshizo'; cf describe-stack-events --stack-name $P --query "StackEvents[?contains(ResourceStatus,'FAILED')].[LogicalResourceId,ResourceStatusReason]" --output text | tail -5; exit 1; }

echo 'Haciendo la primera copia, unos 3 minutos...'
ID=$(aws codebuild start-build --project-name forher-copia-diaria --query build.id --output text)
for _ in $(seq 60); do
  R=$(aws codebuild batch-get-builds --ids "$ID" --query 'builds[0].buildStatus' --output text)
  [ "$R" = IN_PROGRESS ] || break; sleep 10
done
aws logs get-log-events --log-group-name /forher/copias --log-stream-name "${ID#*:}" --limit 60 --query 'events[].message' --output text | tr '\t' '\n' | grep -E '^(COPIA|USO|La copia|Amplify no)|rror' | tail -8 || true
echo "RESULTADO=$R"
echo 'MEDIDAS DE AMPLIFY:'; aws cloudwatch list-metrics --namespace AWS/AmplifyGen3 --query "Metrics[?MetricName=='WebRequests'||MetricName=='AuthFailureCount'||MetricName=='DatabaseStorageBytes'].[MetricName,join(',',Dimensions[].Value)]" --output text | sort -u | head -12
