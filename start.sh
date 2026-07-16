#!/bin/bash

# Start the Node.js server in the background
node server.js &
SERVER_PID=$!

# Sleep briefly to ensure the server is listening
sleep 1.2

# Cleanup function to kill the Node.js server
cleanup() {
  echo ""
  echo "Stopping local server (PID: $SERVER_PID)..."
  kill $SERVER_PID 2>/dev/null
  exit 0
}

# Trap Ctrl+C (SIGINT) and SIGTERM (DO NOT TRAP EXIT)
trap cleanup SIGINT SIGTERM

echo "=================================================="
echo " scrcpy-gui local server started on port 3000!"
echo " Press Ctrl+C in this terminal to stop the server."
echo "=================================================="

# Try launching Chrome in App Mode (independent borderless window)
CHROME_PATH="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
if [ -f "$CHROME_PATH" ]; then
  echo "Launching Chrome in standalone App Mode..."
  # Launch Chrome in background so it doesn't block
  "$CHROME_PATH" --app=http://localhost:3000 &
else
  echo "Chrome not found at standard path. Opening default browser..."
  open http://localhost:3000
fi

# Wait for the Node server to keep the script and port active
wait $SERVER_PID
