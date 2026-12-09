FROM node:22-alpine AS web
WORKDIR /app/web
COPY web/package*.json ./
RUN npm install --no-audit --no-fund
COPY web/ ./
RUN npm run build

FROM python:3.12-slim
WORKDIR /app
COPY requirements.txt ./
RUN pip install --no-cache-dir -r requirements.txt
COPY api/ ./api/
COPY --from=web /app/web/dist ./web/dist
ENV PORT=8080
EXPOSE 8080
CMD ["sh", "-c", "uvicorn api.ai:app --host 0.0.0.0 --port ${PORT}"]
