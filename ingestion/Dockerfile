FROM python:3.12-slim
WORKDIR /app

COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

COPY . .

# Default command: run ingestion script
CMD ["python", "scripts/pdf_ingest.py"]
