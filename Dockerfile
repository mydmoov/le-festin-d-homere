FROM python:3.12-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1

WORKDIR /app

RUN useradd --system --uid 10001 --no-create-home app \
    && mkdir /data \
    && chown app:app /data

COPY app.py index.html app.js style.css ./

USER app

EXPOSE 8000

CMD ["python3", "app.py", "--host", "0.0.0.0", "--port", "8000", "--database", "/data/restaurants.sqlite3"]
