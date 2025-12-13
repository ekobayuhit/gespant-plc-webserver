const express = require("express")
const morgan = require("morgan")
const cors = require('cors')
const helmet = require('helmet');
const https = require('https');
const { generateKeyPairSync } = require('crypto');
const fs = require('fs');
const fsExtra = require('fs-extra');
const path = require('path');
const { execSync } = require('child_process');
const { exec } = require('child_process');

const GPIOController = require("./controllers/gpio-controller")
const SystemController = require("./controllers/systeminfo-controller")
const ProgramController = require("./controllers/program-controller")
const NetworkController = require("./controllers/network-controller")

const { ServerConfig } = require("./config")
const apiRoutes = require("./routes")

const app = express()

let prev_codesys_state = -1

var flag_shutdown = false
var flag_reset_network = false
var hold_reset_btn_second = 5
var wait_before_next_reset = hold_reset_btn_second
var counter_rst = 0
var counter_wait = 0

app.use(cors({
  origin: '*'
}))
// app.use(morgan("folks_webserver"))
app.use(express.json())
app.use(express.urlencoded({ extended: true }))
app.use("/api", apiRoutes)
app.use(express.static(__dirname + "/client/")) //add the directory where HTML and CSS files are
app.use(helmet())// Middleware to add security headers

// Generate a private key and self-signed certificate
function generateSelfSignedCertificate() {
  const keyPath = './private-key.pem';
  const certPath = './certificate.pem';

  // Check if keys already exist to avoid regeneration
  if (!fs.existsSync(keyPath) || !fs.existsSync(certPath)) {
    console.log('Generating private key and self-signed certificate...');
    execSync(
      `openssl req -x509 -newkey rsa:2048 -keyout ${keyPath} -out ${certPath} -days 365 -nodes -subj "/CN=localhost"`
    );
    console.log('Keys and certificate generated.');
  } else {
    // console.log('Keys and certificate already exist.');
  }

  return { keyPath, certPath };
}

// const { keyPath, certPath } = generateSelfSignedCertificate();

// // Load private key and certificate
// const privateKey = fs.readFileSync(path.resolve(__dirname, './private-key.pem'), 'utf8');
// const certificate = fs.readFileSync(path.resolve(__dirname, './certificate.pem'), 'utf8');

// // HTTPS server options
// const httpsOptions = {
//   key: privateKey,
//   cert: certificate,
// };

function check_can0_and_init() {
    exec("ip link show can0", (error, stdout, stderr) => {
        // CAN interface doesn't exist at all → run init script
        if (error || !stdout.includes("can0")) {
            console.warn("can0 not found. Initializing USB CAN interface...");
            const scriptPath = path.join(__dirname, "systemservices/init_usb_can.sh");
            exec(`sudo ${scriptPath}`, (err, out, errOut) => {
                if (err) {
                    console.error("Failed to initialize USB CAN:", err.message);
                    return;
                }
                console.log("USB CAN initialization script executed.");
            });
            return;
        }

        // CAN interface exists → check if DOWN
        if (stdout.includes("state DOWN")) {
            console.warn("can0 is DOWN. Bringing it UP...");
            exec("sudo ip link set can0 up", (err) => {
                if (err) {
                    console.error("Failed to bring can0 up:", err.message);
                    return;
                }
                console.log("can0 is now UP.");
            });
            return;
        }
        console.log("can0 is available and UP.");
    });
}


setInterval(() => {
  // console.log("shutdown pin = " + GPIOController.chk_init_shutdown())
  if ((GPIOController.chk_init_shutdown() == true) && (flag_shutdown == false)) {
     flag_shutdown = true
    //  console.log("detect power outage")
     ProgramController.cmd_shutdown()
  }
  //Checking resetcfg
  // console.log("Reset pin = " + GPIOController.chk_resetCfg())
  if((GPIOController.chk_resetCfg() == true) && (counter_rst < 5) && (!flag_reset_network)){
    counter_rst = counter_rst + 1 
    GPIOController.led_info("reset_network");
    if(counter_rst >= hold_reset_btn_second){//if holding rstcfg button for n seconds
      // console.log("Reset network to default")
      NetworkController.eth_restore_default()
      counter_rst = 0
      flag_reset_network = true
      GPIOController.led_info("off");
    }
  }else if((GPIOController.chk_resetCfg() == false) && (!flag_reset_network)){
    counter_rst = 0
    GPIOController.led_info("off");
  }else if(flag_reset_network){
    counter_wait = counter_wait + 1
    if(counter_wait >= wait_before_next_reset){
      counter_wait = 0
      flag_reset_network = false
    }
  }

  // Get the current state from the GPIOController
  let runswitch = GPIOController.chk_act_plcprg()
  // console.log("runswitch:", JSON.stringify(runswitch));
  if (runswitch !== prev_codesys_state) {
    // Get the current Codesys service status
    const codesys_svc_status = ProgramController.get_codesys_svc_state();
    // console.log("Read Codesys service status =", codesys_svc_status);
    // If Codesys service is active (status = 1), act on the new state
    if (codesys_svc_status === true) {
        ProgramController.StopSwitch_CodesysPLCPRG(runswitch);
    }
    // Update previous state
    prev_codesys_state = runswitch;
  }
}, 1000)

setImmediate(function init() {
  GPIOController.init_gpio();
  check_can0_and_init();
  // SystemController.activate_web_server_upgrade();

  // Array of target Ethernet interfaces
  const targetInterfaces = ['eth0', 'eth1', 'eth2'];

  // Function to check if the bridge network br0 is available (up)
  function isBridgeUp(callback) {
    exec('ip link show br0', (error, stdout, stderr) => {
      if (error) {
        console.log(`Error checking br0: ${error.message}`);
        return callback(false); // Assume the bridge is not up if there's an error
      }
      if (stderr) {
        console.log(`Stderr checking br0: ${stderr}`);
        return callback(false); // Assume the bridge is not up on stderr
      }
      // Check if the bridge interface 'br0' is UP
      const isUp = stdout.includes('state UP');
      callback(isUp);
    });
  }

  // Check if the bridge network br0 is available
  isBridgeUp((isUp) => {
    if (isUp) {
      console.log('Bridge network br0 is already up. Skipping bringing up Ethernet interfaces.');
      return; // Skip bringing up the interfaces if the bridge is already up
    }

    // If the bridge is not up, bring up the target Ethernet interfaces
    targetInterfaces.forEach(target_eth => {
      exec(`ip link set ${target_eth} up`, (error, stdout, stderr) => {
        if (error) {
          console.log(`Error on ${target_eth}: ${error.message}`);
          return;
        }
        if (stderr) {
          console.log(`Stderr on ${target_eth}: ${stderr}`);
          return;
        }
        console.log(`Successfully brought up ${target_eth}`);
      });
    });
  });
});

/**********************************************************************************************/
/**
 * Troubleshoot Logs
 *  - Install Zip
 */
const ZIP_PASSWORD = 'dbg-gespant123';
/**
 * Helper: capture output of shell command to file
 */
function captureCommandToFile(command, filename, logDir) {
  try {
    const output = execSync(command, { encoding: 'utf8' });
    fsExtra.writeFileSync(path.join(logDir, filename), output);
  } catch (err) {
    fsExtra.writeFileSync(
      path.join(logDir, filename),
      `Error executing ${command}:\n${err.message}`
    );
  }
}

app.get('/export-troubleshoot', async (req, res) => {
  const timestamp = new Date().toISOString().replace(/[:.]/g, '-').replace('T', '_').split('Z')[0];
  const filename = `troubleshoot-${timestamp}.zip`;

  const TEMP_DIR = `/tmp/troubleshoot_${timestamp}`;
  const LOG_DIR = path.join(TEMP_DIR, 'logs');
  const EXPORT_PATH = path.join(TEMP_DIR, filename);

  try {
    await fsExtra.ensureDir(LOG_DIR);

    // System logs
    const syslogPaths = ['/var/log/syslog', '/var/log/messages'];
    const kernelLog = '/var/log/kern.log';

    for (const logPath of syslogPaths) {
      if (fsExtra.existsSync(logPath)) {
        await fsExtra.copy(logPath, path.join(LOG_DIR, path.basename(logPath)));
        break;
      }
    }

    if (fsExtra.existsSync(kernelLog)) {
      await fsExtra.copy(kernelLog, path.join(LOG_DIR, 'kern.log'));
    }

    // System metrics
    captureCommandToFile('uptime', 'uptime.txt', LOG_DIR);
    captureCommandToFile('free -h', 'memory.txt', LOG_DIR);
    captureCommandToFile('top -b -n 1', 'cpu_top.txt', LOG_DIR);
    captureCommandToFile('df -h', 'disk_usage.txt', LOG_DIR);
    captureCommandToFile('mount', 'mounts.txt', LOG_DIR);
    captureCommandToFile('ip a', 'ip_address.txt', LOG_DIR);
    captureCommandToFile('ip r', 'routing.txt', LOG_DIR);
    captureCommandToFile('ifconfig -a', 'ifconfig.txt', LOG_DIR);
    captureCommandToFile('cat /proc/cpuinfo', 'cpuinfo.txt', LOG_DIR);
    captureCommandToFile('cat /proc/meminfo', 'meminfo.txt', LOG_DIR);
    captureCommandToFile('dmesg', 'dmesg.txt', LOG_DIR);

    // Boot and service logs
    try {
      execSync('which journalctl');
      captureCommandToFile('journalctl --boot', 'boot_sequence.txt', LOG_DIR);
      captureCommandToFile('journalctl --priority=3 --boot', 'service_errors.txt', LOG_DIR);
    } catch {
      fsExtra.writeFileSync(
        path.join(LOG_DIR, 'boot_sequence.txt'),
        'journalctl not available — boot logs not captured.\n'
      );
    }

    // systemd-analyze
    try {
      execSync('which systemd-analyze');
      captureCommandToFile('systemd-analyze blame', 'systemd_blame.txt', LOG_DIR);
      captureCommandToFile('systemd-analyze critical-chain', 'systemd_critical_chain.txt', LOG_DIR);
    } catch {
      fsExtra.writeFileSync(
        path.join(LOG_DIR, 'systemd_blame.txt'),
        'systemd-analyze not available — blame not captured.\n'
      );
    }

    // Hardware info
    captureCommandToFile('ip link', 'interfaces.txt', LOG_DIR);
    captureCommandToFile('iw dev', 'wifi_iw_dev.txt', LOG_DIR);
    captureCommandToFile('iwconfig', 'wifi_iwconfig.txt', LOG_DIR);
    captureCommandToFile('lsusb', 'usb_devices.txt', LOG_DIR);
    captureCommandToFile('lspci', 'pci_devices.txt', LOG_DIR);
    captureCommandToFile('dmesg | grep -i eth', 'dmesg_eth.txt', LOG_DIR);
    captureCommandToFile('dmesg | grep -i usb', 'dmesg_usb.txt', LOG_DIR);

    // Compress logs into password-protected ZIP
    const zipCmd = `cd ${TEMP_DIR} && zip -r -P "${ZIP_PASSWORD}" ${filename} logs`;
    execSync(zipCmd);

    // Send zip for download
    res.download(EXPORT_PATH, filename, async (err) => {
      await fsExtra.remove(TEMP_DIR);
      if (err) console.error('Download error:', err);
    });

  } catch (error) {
    res.status(500).send('Error generating troubleshoot package:\n' + error.message);
  }
});

app.listen(ServerConfig.PORT, () => {
  console.log(`Successfully started the Gespant webserver on PORT : ${ServerConfig.PORT}`)
})

// Create and start the HTTPS server
// const port = 443; // Default HTTPS port
// https.createServer(httpsOptions, app).listen(port, () => {
//   console.log(`Webserver running on port ${port}`);
// });
