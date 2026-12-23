FROM python:3.12-slim

WORKDIR /app
COPY requirements.txt models.json fetch_models.py ./
RUN pip install --no-cache-dir -r requirements.txt
# The sandbox can reach hardly any host later, so the models are part of the image.
RUN python fetch_models.py /models
COPY cutter.py app.py ./
# The sandbox gets four cores but sees all of the machine it runs on.
ENV MODELS=/models CORES=4 OMP_NUM_THREADS=4 PYTHONUNBUFFERED=1
EXPOSE 8000
ENTRYPOINT ["python", "-m", "uvicorn", "app:app", "--app-dir", "/app", "--host", "0.0.0.0", "--port", "8000"]
