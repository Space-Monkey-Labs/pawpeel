FROM python:3.11-slim

WORKDIR /app

# Copy requirements first to leverage Docker cache
COPY backend/requirements.txt .

RUN pip install --no-cache-dir -r requirements.txt

# Copy the rest of the application
COPY backend/ .

# Run the app directly, avoiding shell string literal port parsing errors
CMD ["python", "backend/main.py"]
