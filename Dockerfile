FROM python:3.12-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PIP_NO_CACHE_DIR=1

WORKDIR /app
COPY backend/requirements.txt /app/backend/requirements.txt
RUN pip install -r /app/backend/requirements.txt

COPY backend /app/backend
COPY frontend /app/frontend
WORKDIR /app/backend

CMD ["sh", "-c", "python wait_for_db.py && flask --app run.py db upgrade && flask --app run.py seed --no-admin && exec gunicorn --bind 0.0.0.0:${PORT:-8080} --workers 1 --threads 4 run:app"]
