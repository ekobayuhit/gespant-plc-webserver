const os = require('os');
const http = require('http');
const { StatusCodes } = require('http-status-codes');

// Get base IPs and self IPs from eth*, br* interfaces
function getScanTargets() {
  const interfaces = os.networkInterfaces();
  const baseIPs = new Set();
  const selfIPs = new Set();

  for (const [name, addrs] of Object.entries(interfaces)) {
    if (/^eth\d+|^br\d+|^br-/.test(name)) {
      for (const addr of addrs) {
        if (addr.family === 'IPv4' && !addr.internal) {
          const segments = addr.address.split('.');
          if (segments.length === 4) {
            const base = segments.slice(0, 3).join('.') + '.';
            baseIPs.add(base);
            selfIPs.add(addr.address);
          }
        }
      }
    }
  }

  return { baseIPs: Array.from(baseIPs), selfIPs: Array.from(selfIPs) };
}

// Check if device responds with valid modbus config
function isValidDevice(ip) {
  return new Promise((resolve) => {
    const options = {
      hostname: ip,
      port: 80,
      path: '/api/modbus-config',
      method: 'GET',
      timeout: 2000,
    };

    const req = http.request(options, (res) => {
      let data = '';

      res.on('data', chunk => data += chunk);

      res.on('end', () => {
        try {
          const json = JSON.parse(data);
          if (json.baudRate && json.tcpPort && json.naming && json.baudRate) {
            // console.log(`Found device at ${ip}: ${json.naming}`);
            resolve({ ip, name: json.naming, tcpPort: json.tcpPort, baudRate: json.baudRate });
          } else {
            resolve(null);
          }
        } catch (err) {
          resolve(null);
        }
      });
    });

    req.on('error', () => resolve(null));
    req.on('timeout', () => {
      req.destroy();
      resolve(null);
    });

    req.end();
  });
}

// Concurrency limiter: runs tasks N at a time
async function runInBatches(tasks, batchSize = 50) {
  const results = [];
  for (let i = 0; i < tasks.length; i += batchSize) {
    const batch = tasks.slice(i, i + batchSize);
    const batchResults = await Promise.all(batch.map(task => task()));
    results.push(...batchResults);
  }
  return results;
}

// Main scanner
async function scanNetwork(req, res) {
  const foundDevices = [];
  const { baseIPs, selfIPs } = getScanTargets();

  if (baseIPs.length === 0) {
    return res.status(StatusCodes.INTERNAL_SERVER_ERROR).json({
      success: false,
      message: "No valid base IPs found (ethX or bridge interfaces)",
    });
  }

  const scanTasks = [];

  for (const baseIP of baseIPs) {
    for (let i = 1; i <= 254; i++) {
      const ip = baseIP + i;
      if (selfIPs.includes(ip)) continue; // skip self IPs

      scanTasks.push(async () => {
        const result = await isValidDevice(ip);
        if (result) foundDevices.push(result);
      });
    }
  }

  // Run the scans in controlled batches
  await runInBatches(scanTasks, 50); // max 50 parallel requests

  if (foundDevices.length === 0) {
    return res.status(StatusCodes.OK).json({
      success: true,
      data: "No IO Coupler found",
    });
  }

  return res.status(StatusCodes.OK).json({
    success: true,
    data: foundDevices,
  });
}

module.exports = { scanNetwork };