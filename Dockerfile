FROM python:3.12-slim

ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1
WORKDIR /app

COPY backend/requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt "psycopg[binary]>=3.1"

COPY backend/ .
RUN DEBUG=False SECRET_KEY=build-only python manage.py collectstatic --noinput

# Hosts such as Render set $PORT; default to 8000 elsewhere.
EXPOSE 8000
CMD ["sh", "start.sh"]
