// App State
let devices = [];
let currentFilter = 'all';
let autoRefreshTimer = null;

// DOM Elements
const deviceList = document.getElementById('device-list');
const deviceCount = document.getElementById('device-count');
const hostIpsContainer = document.getElementById('host-ips');
const connectForm = document.getElementById('connect-form');
const ipInput = document.getElementById('ip-input');
const portInput = document.getElementById('port-input');
const btnConnect = document.getElementById('btn-connect');
const btnRefresh = document.getElementById('btn-refresh');
const btnClearLogs = document.getElementById('btn-clear-logs');
const terminalLogs = document.getElementById('terminal-logs');
const toastContainer = document.getElementById('toast-container');
const filterChips = document.querySelectorAll('.filter-chip');

// Scrcpy configuration elements
const cfgMaxSize = document.getElementById('cfg-max-size');
const cfgBitrate = document.getElementById('cfg-bitrate');
const cfgFps = document.getElementById('cfg-fps');
const cfgNoAudio = document.getElementById('cfg-no-audio');
const cfgStayAwake = document.getElementById('cfg-stay-awake');
const cfgShowTouches = document.getElementById('cfg-show-touches');
const cfgTurnOff = document.getElementById('cfg-turn-off');

// Initialize
document.addEventListener('DOMContentLoaded', () => {
  fetchDevices();
  
  // Setup auto-refresh every 5 seconds
  autoRefreshTimer = setInterval(fetchDevices, 5000);

  // Setup Event Listeners
  btnRefresh.addEventListener('click', () => {
    log('Refreshing device list manually...', 'system');
    fetchDevices();
  });

  btnClearLogs.addEventListener('click', () => {
    terminalLogs.innerHTML = '';
    log('Logs cleared.', 'system');
  });

  connectForm.addEventListener('submit', handleConnect);

  // Filter selection
  filterChips.forEach(chip => {
    chip.addEventListener('click', (e) => {
      filterChips.forEach(c => c.classList.remove('active'));
      chip.classList.add('active');
      currentFilter = chip.dataset.filter;
      renderDevices();
    });
  });
});

// Log to Virtual Terminal
function log(message, type = 'info') {
  const line = document.createElement('div');
  line.className = `log-line ${type}`;
  
  const timestamp = new Date().toLocaleTimeString([], { hour12: false });
  line.textContent = `[${timestamp}] ${message}`;
  
  terminalLogs.appendChild(line);
  terminalLogs.scrollTop = terminalLogs.scrollHeight;
}

// Show Toast Notification
function showToast(message, type = 'info') {
  const toast = document.createElement('div');
  toast.className = `toast ${type}`;
  
  const msgSpan = document.createElement('span');
  msgSpan.textContent = message;
  
  const closeBtn = document.createElement('button');
  closeBtn.className = 'toast-close';
  closeBtn.innerHTML = '&times;';
  closeBtn.addEventListener('click', () => toast.remove());
  
  toast.appendChild(msgSpan);
  toast.appendChild(closeBtn);
  toastContainer.appendChild(toast);
  
  // Auto-remove after 4 seconds
  setTimeout(() => {
    if (toast.parentNode) {
      toast.remove();
    }
  }, 4000);
}

// Get Host IPs and Device List from Server
async function fetchDevices() {
  try {
    const response = await fetch('/api/devices');
    const data = await response.json();
    
    if (data.success) {
      devices = data.devices;
      renderDevices();
      renderHostIPs(data.localIPs);
    } else {
      console.error('Failed to get devices:', data.error);
    }
  } catch (error) {
    console.error('Network error fetching devices:', error);
  }
}

// Render local network IP addresses
function renderHostIPs(ips) {
  if (!ips || ips.length === 0) {
    hostIpsContainer.innerHTML = '<span class="ip-badge">offline</span>';
    return;
  }
  
  hostIpsContainer.innerHTML = ips
    .map(ip => `<div class="ip-badge"><span>${ip.name}:</span>${ip.address}</div>`)
    .join('');
}

// Filter and Render Devices
function renderDevices() {
  const filtered = devices.filter(device => {
    if (currentFilter === 'all') return true;
    return device.connectionType === currentFilter;
  });

  deviceCount.textContent = filtered.length;

  if (filtered.length === 0) {
    deviceList.innerHTML = `
      <div class="no-devices">
        <div class="empty-icon">🔌</div>
        <p>No connected devices found.</p>
        <p class="subtext">Connect a device via USB or enter an IP address to get started.</p>
      </div>
    `;
    return;
  }

  deviceList.innerHTML = '';
  filtered.forEach(device => {
    const card = document.createElement('div');
    card.className = 'device-card';
    
    const badgeClass = device.status === 'device' 
      ? (device.connectionType === 'usb' ? 'badge-usb' : 'badge-wireless')
      : 'badge-unauthorized';

    const isConnected = device.status === 'device';
    const connectionText = device.connectionType === 'usb' ? 'USB' : 'Wireless';
    const statusLabel = isConnected ? connectionText : device.status;

    // Check if we can enable wireless or disconnect
    let actionButtons = '';
    if (isConnected) {
      actionButtons += `
        <button class="btn btn-primary btn-scrcpy" data-serial="${device.serial}" data-model="${device.model}">
          Launch scrcpy
        </button>
      `;
      
      if (device.connectionType === 'usb') {
        actionButtons += `
          <button class="btn btn-secondary btn-tcpip" data-serial="${device.serial}">
            Enable Wireless
          </button>
        `;
      }
    }
    
    if (device.connectionType === 'wireless') {
      actionButtons += `
        <button class="btn btn-secondary btn-disconnect" data-serial="${device.serial}">
          Disconnect
        </button>
      `;
    }

    card.innerHTML = `
      <div class="device-info">
        <div class="device-avatar">${device.connectionType === 'usb' ? '🔌' : '📶'}</div>
        <div class="device-details">
          <span class="device-name">${device.model}</span>
          <span class="device-serial">${device.serial}</span>
          <div class="device-meta">
            <span class="badge ${badgeClass}">${statusLabel}</span>
          </div>
        </div>
      </div>
      <div class="device-actions">
        ${actionButtons}
      </div>
    `;

    // Add event listeners to the action buttons in the card
    const scrcpyBtn = card.querySelector('.btn-scrcpy');
    if (scrcpyBtn) {
      scrcpyBtn.addEventListener('click', () => launchScrcpy(device.serial, device.model));
    }

    const tcpipBtn = card.querySelector('.btn-tcpip');
    if (tcpipBtn) {
      tcpipBtn.addEventListener('click', () => enableWireless(device.serial));
    }

    const disconnectBtn = card.querySelector('.btn-disconnect');
    if (disconnectBtn) {
      disconnectBtn.addEventListener('click', () => disconnectDevice(device.serial));
    }

    deviceList.appendChild(card);
  });
}

// Connect a Wireless Device
async function handleConnect(e) {
  e.preventDefault();
  
  const ip = ipInput.value.trim();
  const port = portInput.value.trim();
  
  if (!ip) return;
  
  btnConnect.disabled = true;
  btnConnect.textContent = 'Connecting...';
  log(`Connecting to wireless device at ${ip}:${port}...`, 'system');

  try {
    const response = await fetch('/api/connect', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ip, port })
    });
    const data = await response.json();
    
    if (data.success) {
      log(`Connected to wireless device: ${ip}:${port}`, 'success');
      showToast(`Connected to wireless device at ${ip}:${port}`, 'success');
      ipInput.value = ''; // clear input
      fetchDevices();
    } else {
      log(`Failed to connect to wireless device: ${data.error}`, 'error');
      showToast(`Connection failed: ${data.error}`, 'error');
    }
  } catch (error) {
    log(`Network error connecting to wireless device: ${error.message}`, 'error');
    showToast(`Network error: ${error.message}`, 'error');
  } finally {
    btnConnect.disabled = false;
    btnConnect.textContent = 'Connect Device';
  }
}

// Disconnect a wireless device
async function disconnectDevice(serial) {
  log(`Disconnecting wireless device ${serial}...`, 'system');
  try {
    const response = await fetch('/api/disconnect', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ serial })
    });
    const data = await response.json();
    
    if (data.success) {
      log(`Disconnected device ${serial}`, 'success');
      showToast(`Disconnected device: ${serial}`, 'success');
      fetchDevices();
    } else {
      log(`Failed to disconnect device: ${data.error}`, 'error');
      showToast(`Disconnect failed: ${data.error}`, 'error');
    }
  } catch (error) {
    log(`Network error disconnecting device: ${error.message}`, 'error');
  }
}

// Enable Wireless on a USB device
async function enableWireless(serial) {
  log(`Enabling TCP/IP mode on USB device ${serial}...`, 'system');
  showToast('Enabling wireless connection on device...', 'info');
  
  try {
    const response = await fetch('/api/tcpip', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ serial, port: 5555 })
    });
    const data = await response.json();
    
    if (data.success) {
      log(data.message, 'success');
      log('Instruction: Find device IP (Settings -> About Phone -> Status) and enter it above to connect wirelessly.', 'system');
      showToast('TCP/IP mode active. You can now connect wirelessly!', 'success');
    } else {
      log(`Failed to enable wireless mode: ${data.error}`, 'error');
      showToast(`Failed: ${data.error}`, 'error');
    }
  } catch (error) {
    log(`Network error enabling wireless mode: ${error.message}`, 'error');
  }
}

// Launch scrcpy for a device
async function launchScrcpy(serial, model) {
  log(`Requesting scrcpy launch for ${model} (${serial})...`, 'system');
  
  // Get currently selected options
  const options = {
    maxSize: cfgMaxSize.value,
    bitRate: cfgBitrate.value,
    maxFps: cfgFps.value,
    noAudio: cfgNoAudio.checked,
    stayAwake: cfgStayAwake.checked,
    showTouches: cfgShowTouches.checked,
    turnScreenOff: cfgTurnOff.checked
  };

  try {
    const response = await fetch('/api/scrcpy', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ serial, model, options })
    });
    const data = await response.json();
    
    if (data.success) {
      log(`scrcpy background session requested. check your desktop!`, 'success');
      showToast(`Launching mirroring window for ${model}...`, 'success');
    } else {
      log(`Failed to launch scrcpy: ${data.error}`, 'error');
      showToast(`Launch failed: ${data.error}`, 'error');
    }
  } catch (error) {
    log(`Network error launching scrcpy: ${error.message}`, 'error');
    showToast(`Network error: ${error.message}`, 'error');
  }
}
