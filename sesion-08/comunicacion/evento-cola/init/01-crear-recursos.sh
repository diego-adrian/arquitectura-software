#!/bin/bash
# Crea un tópico SNS y 3 colas SQS suscritas a él (patrón fan-out).
set -euo pipefail

TOPICO_ARN=$(awslocal sns create-topic --name inscripcion-confirmada --query TopicArn --output text)
echo "SNS  $TOPICO_ARN"

for COLA in cola-correo cola-sms cola-reportes; do
  URL=$(awslocal sqs create-queue --queue-name "$COLA" --query QueueUrl --output text)
  ARN=$(awslocal sqs get-queue-attributes --queue-url "$URL" \
        --attribute-names QueueArn --query Attributes.QueueArn --output text)
  awslocal sns subscribe --topic-arn "$TOPICO_ARN" --protocol sqs \
        --notification-endpoint "$ARN" > /dev/null
  echo "SQS  $COLA  ← suscrita"
done

echo "Listo: inscripcion-confirmada → cola-correo, cola-sms, cola-reportes"
