const http = require('http');
const fs = require('fs');
const path = require('path');
const { exec, spawn } = require('child_process');
const os = require('os');

const PORT = 3000;
const PUBLIC_DIR = path.join(__dirname, 'public');

// Locate adb and scrcpy paths dynamically (Windows vs macOS/Linux)
const isWin = process.platform === 'win32';
const ADB_PATH = isWin ? 'adb' : (fs.existsSync('/opt/homebrew/bin/adb') ? '/opt/homebrew/bin/adb' : 'adb');
const SCRCPY_PATH = isWin ? 'scrcpy' : (fs.existsSync('/opt/homebrew/bin/scrcpy') ? '/opt/homebrew/bin/scrcpy' : 'scrcpy');

// Helper to run shell commands safely
function runCmd(command) {
  return new Promise((resolve) => {
    exec(command, (error, stdout, stderr) => {
      resolve({
        success: !error,
        stdout: stdout.trim(),
        stderr: stderr.trim(),
        code: error ? error.code : 0
      });
    });
  });
}

// Helper to parse JSON body
function parseJsonBody(req) {
  return new Promise((resolve, reject) => {
    let body = '';
    req.on('data', chunk => { body += chunk; });
    req.on('end', () => {
      try {
        resolve(body ? JSON.parse(body) : {});
      } catch (e) {
        reject(e);
      }
    });
  });
}

// Get host local IP addresses
function getLocalIPs() {
  const interfaces = os.networkInterfaces();
  const addresses = [];
  for (const name of Object.keys(interfaces)) {
    for (const iface of interfaces[name]) {
      if (iface.family === 'IPv4' && !iface.internal) {
        addresses.push({ name, address: iface.address });
      }
    }
  }
  return addresses;
}

// Main request handler
const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host}`);
  const method = req.method;

  // Set JSON content-type header for API endpoints
  const sendJSON = (data, statusCode = 200) => {
    res.writeHead(statusCode, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify(data));
  };

  // Set static file content-type mapping
  const mimeTypes = {
    '.html': 'text/html',
    '.css': 'text/css',
    '.js': 'text/javascript',
    '.json': 'application/json',
    '.png': 'image/png',
    '.jpg': 'image/jpeg',
    '.ico': 'image/x-icon'
  };

  try {
    // API ROUTER
    if (url.pathname === '/api/devices' && method === 'GET') {
      // List connected devices with detail
      const result = await runCmd(`${ADB_PATH} devices -l`);
      if (!result.success) {
        return sendJSON({ success: false, error: result.stderr || 'ADB error' }, 500);
      }

      const lines = result.stdout.split('\n');
      const devices = [];

      // Parse lines: skip first line ("List of devices attached") and blank lines
      for (let i = 1; i < lines.length; i++) {
        const line = lines[i].trim();
        if (!line || line.startsWith('*')) continue; // Skip adb daemon output like * daemon started successfully *

        const parts = line.split(/\s+/);
        if (parts.length < 2) continue;

        const serial = parts[0];
        const status = parts[1];

        // Parse key-value metadata like product:xxx model:yyy device:zzz
        const metadata = {};
        for (let j = 2; j < parts.length; j++) {
          const [key, val] = parts[j].split(':');
          if (key && val) {
            metadata[key] = val;
          }
        }

        // Check if connection is wireless (contains IP address/port pattern)
        const isWireless = serial.includes('.') && serial.includes(':');

        // Human readable clean name
        let model = metadata.model || 'Unknown Device';
        if (model !== 'Unknown Device') {
          // Replace underscores with spaces and capitalize
          model = model.replace(/_/g, ' ');
        }

        devices.push({
          serial,
          status,
          model,
          product: metadata.product || 'unknown',
          device: metadata.device || 'unknown',
          transportId: metadata.transport_id || '',
          connectionType: isWireless ? 'wireless' : 'usb'
        });
      }

      return sendJSON({
        success: true,
        devices,
        localIPs: getLocalIPs()
      });
    }

    if (url.pathname === '/api/connect' && method === 'POST') {
      const body = await parseJsonBody(req);
      const { ip, port = '5555' } = body;
      if (!ip) {
        return sendJSON({ success: false, error: 'IP Address is required' }, 400);
      }

      const target = `${ip}:${port}`;
      const result = await runCmd(`${ADB_PATH} connect ${target}`);
      if (result.stdout.includes('connected to')) {
        return sendJSON({ success: true, message: result.stdout });
      } else {
        return sendJSON({ success: false, error: result.stdout || result.stderr || 'Failed to connect' });
      }
    }

    if (url.pathname === '/api/disconnect' && method === 'POST') {
      const body = await parseJsonBody(req);
      const { serial } = body;
      if (!serial) {
        return sendJSON({ success: false, error: 'Device serial is required' }, 400);
      }

      const result = await runCmd(`${ADB_PATH} disconnect ${serial}`);
      return sendJSON({ success: true, message: result.stdout || result.stderr });
    }

    if (url.pathname === '/api/tcpip' && method === 'POST') {
      // Enable TCP/IP mode on a device (usually via USB connection first)
      const body = await parseJsonBody(req);
      const { serial, port = 5555 } = body;
      if (!serial) {
        return sendJSON({ success: false, error: 'Device serial is required' }, 400);
      }

      const result = await runCmd(`${ADB_PATH} -s ${serial} tcpip ${port}`);
      if (result.success) {
        return sendJSON({ success: true, message: `TCP/IP port ${port} enabled on device. You can now disconnect USB and connect using the IP address.` });
      } else {
        return sendJSON({ success: false, error: result.stderr || 'Failed to enable TCP/IP' });
      }
    }

    if (url.pathname === '/api/scrcpy' && method === 'POST') {
      const body = await parseJsonBody(req);
      const { serial, model, options = {} } = body;
      if (!serial) {
        return sendJSON({ success: false, error: 'Device serial is required' }, 400);
      }

      const args = ['-s', serial];

      // Window Title
      const title = model ? `scrcpy - ${model}` : `scrcpy - ${serial}`;
      args.push('--window-title', title);

      // Max size (resolution)
      if (options.maxSize && options.maxSize !== 'auto') {
        args.push('-m', options.maxSize);
      }

      // Bit rate
      if (options.bitRate && options.bitRate !== 'auto') {
        args.push('-b', options.bitRate);
      }

      // Max FPS
      if (options.maxFps && options.maxFps !== 'auto') {
        args.push('--max-fps', options.maxFps);
      }

      // Keep awake
      if (options.stayAwake) {
        args.push('-w');
      }

      // Show touches
      if (options.showTouches) {
        args.push('-t');
      }

      // Turn screen off
      if (options.turnScreenOff) {
        args.push('-S');
      }

      // Audio configuration
      if (options.noAudio) {
        args.push('--no-audio');
      }

      // Spawn scrcpy as a detached background process
      const child = spawn(SCRCPY_PATH, args, {
        detached: true,
        stdio: 'ignore'
      });

      child.unref();

      return sendJSON({
        success: true,
        message: `Launching scrcpy for ${serial} in background...`
      });
    }

    // STATIC FILE SERVING
    let filePath = path.join(PUBLIC_DIR, url.pathname === '/' ? 'index.html' : url.pathname);
    
    // Safety check: ensure file path stays within PUBLIC_DIR
    if (!filePath.startsWith(PUBLIC_DIR)) {
      res.writeHead(403);
      return res.end('Access Denied');
    }

    const ext = path.extname(filePath);
    const contentType = mimeTypes[ext] || 'text/plain';

    fs.readFile(filePath, (err, content) => {
      if (err) {
        if (err.code === 'ENOENT') {
          res.writeHead(404);
          res.end('File Not Found');
        } else {
          res.writeHead(500);
          res.end(`Server Error: ${err.code}`);
        }
      } else {
        res.writeHead(200, { 'Content-Type': contentType });
        res.end(content, 'utf-8');
      }
    });

  } catch (error) {
    console.error('Request error:', error);
    sendJSON({ success: false, error: 'Internal Server Error' }, 500);
  }
});

server.listen(PORT, () => {
  console.log(`Server running at http://localhost:${PORT}`);
});
