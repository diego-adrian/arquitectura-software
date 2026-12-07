# Evento + cola · SNS → 3 SQS con LocalStack

Un tópico SNS (`inscripcion-confirmada`) con tres colas SQS suscritas (`cola-correo`, `cola-sms`, `cola-reportes`). Publicas **una vez** en el tópico y el mensaje llega a **las tres colas**.

## 1. Levantar

```bash
docker compose up -d        # el token va en docker-compose.yml (LOCALSTACK_AUTH_TOKEN)
docker logs -f maestria-ucb   # espera "Listo: inscripcion-confirmada → ..."
```

El script `init/01-crear-recursos.sh` se ejecuta solo al arrancar y crea el tópico, las colas y las suscripciones.

## 2. Ver lo creado

`awslocal` vive dentro del contenedor `maestria-ucb`. Crea un atajo para esta terminal:

```bash
alias awsl='docker exec -i maestria-ucb awslocal'
```

```bash
awsl sns list-topics
awsl sqs list-queues
awsl sns list-subscriptions
```

## 3. Publicar en el tópico

Con `curl`, directo a la API de SNS:

```bash
curl -s http://localhost:4566 \
  -d Action=Publish \
  -d TopicArn=arn:aws:sns:us-east-1:000000000000:inscripcion-confirmada \
  --data-urlencode 'Message={"estudiante":"Diego","materia":"SIS-112"}'
```

O con `awsl`:

```bash
awsl sns publish \
  --topic-arn arn:aws:sns:us-east-1:000000000000:inscripcion-confirmada \
  --message '{"estudiante":"Diego","materia":"SIS-112"}'
```

## 4. Ver que llegó a las tres colas

Cuántos mensajes hay en cada cola:

```bash
for c in cola-correo cola-sms cola-reportes; do
  echo -n "$c: "
  awsl sqs get-queue-attributes --queue-url http://localhost:4566/000000000000/$c \
    --attribute-names ApproximateNumberOfMessages --query Attributes.ApproximateNumberOfMessages --output text
done
```

Leer el mensaje de una cola (llega envuelto en el sobre de SNS; el tuyo está en `Message`):

```bash
awsl sqs receive-message --queue-url http://localhost:4566/000000000000/cola-correo
```

Documentación completa (HTML + PDF) en [`docs/`](docs/).

## Apagar

```bash
docker compose down
```
