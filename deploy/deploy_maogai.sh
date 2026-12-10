#!/usr/bin/env bash
set -euo pipefail

APP_DIR="/opt/maogai-study-hub"
SERVICE_NAME="maogai-study-hub"
PORT="8001"

echo "==> Installing system dependencies..."
if command -v apt-get >/dev/null 2>&1; then
  apt-get update -y
  apt-get install -y python3 python3-venv python3-pip
elif command -v yum >/dev/null 2>&1; then
  yum install -y python3 python3-pip
fi

mkdir -p "$APP_DIR"
cd "$APP_DIR"

echo "==> Setting up Python virtual environment..."
python3 -m venv .venv
source .venv/bin/activate
pip install --upgrade pip
pip install -r server/requirements.txt

echo "==> Writing systemd service (Port ${PORT}, coexists with xigai on 8000)..."
cat >/etc/systemd/system/${SERVICE_NAME}.service <<EOF
[Unit]
Description=Maogai 2023 Study Hub (FastAPI + SQLite + SPA)
After=network.target

[Service]
Type=simple
WorkingDirectory=${APP_DIR}/server
ExecStart=${APP_DIR}/.venv/bin/uvicorn main:app --host 0.0.0.0 --port ${PORT}
Restart=always
RestartSec=3

[Install]
WantedBy=multi-user.target
EOF

systemctl daemon-reload
systemctl enable "${SERVICE_NAME}"
systemctl restart "${SERVICE_NAME}"
sleep 2
systemctl status "${SERVICE_NAME}" --no-pager

echo "==> Verifying local health..."
curl -fsS "http://127.0.0.1:${PORT}/api/health"
echo ""
echo "DEPLOY COMPLETE! Access at http://<YOUR_SERVER_IP>:${PORT}"
