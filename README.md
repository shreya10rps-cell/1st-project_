# ProctorLens — Local Run & Test Guide

Quick steps to run the full stack locally and run tests.

Prerequisites
- Docker (for MongoDB)
- Python 3.11, Node.js, npm

Start MongoDB (PowerShell)
```powershell
# if container exists, start it; otherwise create and run
if ((docker ps -a --filter "name=proctor_mongo" --format "{{.Names}}") -match "proctor_mongo") { docker start proctor_mongo } else { docker run -d --name proctor_mongo -p 27017:27017 mongo:7 }
```

Backend (PowerShell)
```powershell
cd backend
.venv\Scripts\Activate.ps1
$env:MONGO_URL="mongodb://localhost:27017"
$env:DB_NAME="proctorlens"
$env:JWT_SECRET="replace_with_secure_value"
$env:CORS_ORIGINS="http://localhost:3001"
$env:REACT_APP_BACKEND_URL="http://localhost:8000"
uvicorn server:app --reload --host 0.0.0.0 --port 8000
```

Frontend (new terminal)
```powershell
cd frontend
$env:PORT=3001
npm install --legacy-peer-deps   # first run only
npm start
```

Run tests (backend)
```powershell
cd backend
.venv\Scripts\Activate.ps1
python -m pytest tests/ -v
```

Notes
- If port 27017 is already used, run `netstat -ano | findstr :27017` to find the PID and free the port.
- Replace `JWT_SECRET` with a secure random value for production.
# Here are your Instructions
