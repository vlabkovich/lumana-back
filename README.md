# Lumana Test Task

## Task

You'll build 2 NestJS microservices (A & B), dockerized via Docker Compose, with:

- Connections to MongoDB and Redis (official drivers)
- API docs via Swagger
- Inter-service messaging (any transporter)

### Feature Highlights

#### Service A

- Fetch large data from a public API, save to file (JSON/Excel).
- Bonus: Do this entirely via code (no manual download).
- Upload & parse file, insert into Mongo robustly.
- Bonus: Full in-code implementation for parsing and insertion.
- Search API with indexing & efficient pagination.
- Publish all API actions/events to RedisTimeSeries.

#### Service B

- Subscribe to events from A, store logs.
- Expose APIs to query logs by filters (e.g. date, type).
- Generate a PDF report with charts from time series data including labels and meaningful layout.

### Code Expectations

- Clean, reusable, strongly typed code.
- Shared libs for DB connections, etc.

## Implementation

- Service A uses Pixabay as the public API.
- MongoDB is accessed through the official `mongodb` driver.
- Redis is accessed through `ioredis`.
- Redis Pub/Sub is used for events between services.
- Redis Stack provides RedisTimeSeries.
- Service B stores events in MongoDB and generates the PDF report with PDFKit.
- `libs/shared` contains common database, Redis, DTO, event, filter, and logging code.
- Large JSON files are parsed as streams and written to MongoDB in batches.
- MongoDB indexes are created for IDs, tags, type, and views.

## Requirements

- Node.js 22+
- npm 10+
- Docker Desktop with Docker Compose v2
- A Pixabay API key

## Environment

Create `.env` in the project root:

```env
NODE_ENV=development
PIXABAY_API_KEY=your_pixabay_api_key
PIXABAY_BASE_URL=https://pixabay.com/api/
MONGO_URI=mongodb://mongo:27017/lumana
REDIS_HOST=redis
REDIS_PORT=6379
SERVICE_A_HTTP_PORT=3001
SERVICE_B_HTTP_PORT=3002
EVENTS_CHANNEL=service-a-events
```

## Run with Docker

From the project root:

```bash
npm install
npm run build

docker compose config
docker compose build --no-cache
docker compose up -d
docker compose ps
```

Logs:

```bash
docker compose logs -f service-a
docker compose logs -f service-b
```

Swagger:

- Service A: http://localhost:3001/docs
- Service B: http://localhost:3002/docs

Stop containers and keep data:

```bash
docker compose down
```

Remove containers and database volumes:

```bash
docker compose down -v
```

## Run without Docker

MongoDB and Redis Stack must be available locally. Another option is to run only infrastructure in Docker:

```bash
docker compose up -d mongo redis
```

For host processes, use host addresses instead of Docker service names:

```bash
export MONGO_URI=mongodb://127.0.0.1:27017/lumana
export REDIS_HOST=127.0.0.1
export REDIS_PORT=6379
```

Install and build from the root:

```bash
npm install
npm run build
```

Run the services in separate terminals:

```bash
npm run start:a
npm run start:b
```

Development mode:

```bash
npm run dev:a
npm run dev:b
```

## API Examples

### Service A: fetch Pixabay data

```bash
curl -X POST http://localhost:3001/pixabay/fetch \
  -H "Content-Type: application/json" \
  -d '{"query":"nature","totalResults":10,"format":"json"}'
```

The response contains the generated file path and the number of fetched records.

### Service A: upload and ingest

Copy the generated file from the container if needed:

```bash
docker compose exec service-a sh -c "find /app/data -type f -print"
docker compose cp service-a:/app/data/<file-name>.json ./data.json
```

Upload it:

```bash
curl -X POST http://localhost:3001/ingestion/upload \
  -F "file=@./data.json"
```

Expected response fields:

```json
{
  "inserted": 10,
  "skipped": 0,
  "errors": 0,
  "durationMs": 123
}
```

Excel files are supported as well:

```bash
curl -X POST http://localhost:3001/ingestion/upload \
  -F "file=@./data.xlsx"
```

### Service A: search

```bash
curl "http://localhost:3001/images/search?q=nature&page=1&limit=20"
curl "http://localhost:3001/images/search?type=photo&sortBy=views&sortOrder=desc&page=1&limit=20"
```

Supported filters:

- `q`
- `type`
- `sortBy`: `views`, `downloads`, `likes`
- `sortOrder`: `asc`, `desc`
- `page`
- `limit` from 1 to 100

### Service B: logs

```bash
curl "http://localhost:3002/logs?type=images.fetched"
curl "http://localhost:3002/logs?from=2026-01-01T00:00:00.000Z&to=2030-01-01T00:00:00.000Z"
curl "http://localhost:3002/logs?page=1&limit=20"
```

### Service B: PDF report

```bash
curl -f -o activity-report.pdf \
  http://localhost:3002/reports/activity.pdf
```

The report contains event totals, an hourly chart, labels, the selected period, and a simple layout.
