
#!/bin/bash
set -e

ROOT="$(cd "$(dirname "$0")" && pwd)"
BACKEND="$ROOT/backend"
FRONTEND="$ROOT/frontend"
VENV="$BACKEND/.venv"

# Create environment files if missing
[ -f "$BACKEND/.env" ] || cp "$BACKEND/.env.example" "$BACKEND/.env"
[ -f "$FRONTEND/.env" ] || cp "$FRONTEND/.env.example" "$FRONTEND/.env"

# Configure frontend API URL
grep -q '^VITE_API_URL=' "$FRONTEND/.env" || \
echo "VITE_API_URL=http://127.0.0.1:8000/api" >> "$FRONTEND/.env"

# Python environment and dependencies
[ -d "$VENV" ] || python3 -m venv "$VENV"
"$VENV/bin/pip" install -r "$BACKEND/requirements.txt" -q

# Frontend dependencies
[ -d "$FRONTEND/node_modules" ] || (cd "$FRONTEND" && npm install)

# Database migrations
(cd "$BACKEND" && "$VENV/bin/python" -m alembic upgrade head)

# Check ports without killing unrelated processes
for PORT in 8000 5173; do
    if lsof -ti tcp:"$PORT" >/dev/null 2>&1; then
        echo "ERROR: Port $PORT is already in use."
        exit 1
    fi
done

# Start services
cd "$BACKEND"
"$VENV/bin/uvicorn" app.main:app --host 127.0.0.1 --port 8000 --reload &
BACKEND_PID=$!

cd "$FRONTEND"
npm run dev -- --port 5173 &
FRONTEND_PID=$!

cleanup() {
    echo "Stopping NeuroScan AI..."
    kill "$BACKEND_PID" "$FRONTEND_PID" 2>/dev/null || true
    wait 2>/dev/null || true
}

trap cleanup EXIT
trap 'exit 130' INT
trap 'exit 143' TERM

echo "NeuroScan AI Started!"
echo "Backend:  http://127.0.0.1:8000"
echo "API Docs: http://127.0.0.1:8000/docs"
echo "Frontend: http://localhost:5173"

wait "$BACKEND_PID" "$FRONTEND_PID"
