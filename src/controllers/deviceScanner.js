const http = require('http');
const { StatusCodes } = require('http-status-codes');

function isValidDevice(ip) {
  return new Promise((resolve) => {
    const options = {
      hostname: ip,
      port: 8080,
      path: '/api/modbus-config',
      method: 'GET',
      timeout: 2000,
    };

    const req = http.request(options, (res) => {
      let data = '';

      res.on('data', chunk => {
        data += chunk;
      });

      res.on('end', () => {
        try {
          const json = JSON.parse(data);
          if (json.baudRate && json.tcpPort && json.naming) {
            console.log(`Found device at ${ip}: ${json.naming}`);
            resolve({ ip, name: json.naming });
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

async function scanNetwork(req, res) {
  const baseIP = '192.168.1.';
  const foundDevices = [];

  // console.log("Start scanning IO Coupler...");

  const scanPromises = [];

  for (let i = 1; i <= 254; i++) {
    const ip = baseIP + i;
    scanPromises.push(
      isValidDevice(ip).then(result => {
        if (result) {
          foundDevices.push(result);
        }
      })
    );
  }

  await Promise.all(scanPromises);

  // console.log("Complete scanning.");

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