const express = require("express")
const morgan = require("morgan")
const cors = require('cors')
const helmet = require('helmet');
const https = require('https');
const { generateKeyPairSync } = require('crypto');
const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');
const exec = require('child_process').exec;

const GPIOController = require("./controllers/gpio-controller")
const SystemController = require("./controllers/systeminfo-controller")
const ProgramController = require("./controllers/program-controller")
const NetworkController = require("./controllers/network-controller")

const { ServerConfig } = require("./config")
const apiRoutes = require("./routes")

const app = express()

var prev_codesys_state = 1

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
    if(counter_rst >= hold_reset_btn_second){//if holding rstcfg button for n seconds
      console.log("Reset network to default")
      NetworkController.eth_restore_default()
      counter_rst = 0
      flag_reset_network = true
    }
  }else if((GPIOController.chk_resetCfg() == false) && (!flag_reset_network)){
    counter_rst = 0
  }else if(flag_reset_network){
    counter_wait = counter_wait + 1
    if(counter_wait >= wait_before_next_reset){
      counter_wait = 0
      flag_reset_network = false
    }
  }

  // Get the current state from the GPIOController
  let runswitch = GPIOController.chk_act_plcprg()
  // Log the previous and current states
  // console.log("runswitch:", JSON.stringify(runswitch));
  // console.log("prev_codesys_state:", JSON.stringify(prev_codesys_state));
  // Check if the state has changed
  if (runswitch != prev_codesys_state) {
    // Get the current Codesys service status
    let codesys_svc_status = ProgramController.get_codesys_svc_state()
    // console.log("Codesys service status = " + codesys_svc_status)

    // If Codesys service is active (status = 1), act on the new state
    if (codesys_svc_status == 1) {
      // console.log("Act_CodesysPLCPRG")
      ProgramController.Act_CodesysPLCPRG(runswitch)
    }
    // Update prev_codesys_state to the current state
    prev_codesys_state = runswitch
  }
}, 1000)

setImmediate(function init() {
  GPIOController.init_gpio();
  ProgramController.Act_CodesysPLCPRG(prev_codesys_state); // Force Codesys in RUN state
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


let isScanning = false;
app.get("/scan-progress", (req, res) => {
  res.setHeader("Content-Type", "text/event-stream");
  res.setHeader("Cache-Control", "no-cache");
  res.setHeader("Connection", "keep-alive");

  function sendProgress(percent) {
    res.write(`data: ${percent}\n\n`);
  }

  isScanning = true;

  enqueueModbusOperation(async () => {
    try {
      await scanDevices(sendProgress);
      res.write(`data: done\n\n`);
    } catch (err) {
      res.write(`data: error:${err.message}\n\n`);
    } finally {
      isScanning = false;
      res.end();
    }
  }, 'very-high');
});


app.listen(ServerConfig.PORT, () => {
  console.log(`Successfully started the Gespant webserver on PORT : ${ServerConfig.PORT}`)
})

// Create and start the HTTPS server
// const port = 443; // Default HTTPS port
// https.createServer(httpsOptions, app).listen(port, () => {
//   console.log(`Webserver running on port ${port}`);
// });
