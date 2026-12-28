#!/bin/sh
# Production entrypoint: apply migrations, optionally load the demo vault, serve.
set -e
python manage.py migrate --noinput
if [ "$SEED_DEMO" = "true" ]; then
  if [ -n "$VAULT_DEMO_PASSWORD" ]; then
    python manage.py seed_demo --username "${VAULT_DEMO_USERNAME:-demo}" --password "$VAULT_DEMO_PASSWORD"
  else
    python manage.py seed_demo
  fi
fi
exec gunicorn vaultify.wsgi:application --bind "0.0.0.0:${PORT:-8000}" --workers "${WEB_CONCURRENCY:-2}" --access-logfile -
