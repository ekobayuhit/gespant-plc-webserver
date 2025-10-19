const { StatusCodes } = require("http-status-codes");
var fs = require('fs'); //module to handle the file system
var os = require('os');

const { execSync } = require('child_process');
const { exec } = require("child_process")
const path = require("path");

// Base dir relative to this file
const parentdir = path.resolve(__dirname, "../"); // go up from src/

const gespantconf = parentdir + '/config/plc_conf/plc_conf.json'
const webserverconf = parentdir + '/config/plc_conf/webserver_conf.json'

const dir_latest_webserver = '/home/Gespant/latest_folkswebserver/'
const dir_backup_webserver = '/home/Gespant/old_folkswebserver/'

const { version } = require('../../package.json');
const gespant_webserver_version = `v${version}`;

/**
 * @brief Get the CPU Average
 * @returns the average Idle and Tick times
 */
function cpuAverage() {
  //Initialise sum of idle and time of cores and fetch CPU info
  var totalIdle = 0, totalTick = 0;
  var cpus = os.cpus();

  //Loop through CPU cores
  for (var i = 0, len = cpus.length; i < len; i++) {
    //Select CPU core
    var cpu = cpus[i];
    //Total up the time in the cores tick
    for (type in cpu.times) {
      totalTick += cpu.times[type];
    }
    //Total up the idle time of the core
    totalIdle += cpu.times.idle;
  }

  //Return the average Idle and Tick times
  return { idle: totalIdle / cpus.length, total: totalTick / cpus.length };
}

/**
 * @brief Get the Device Serial Number
 * @param {*} req 
 * @param {*} res 
 * @returns 
 */
const info_device = (req, res) => {
  var device = {
    type: "",
    sn: "",
  }
  fs.readFile(gespantconf, 'utf8', (err, data) => {
    if (err) {
      // console.log("error info_device :"+err);

      return res.status(StatusCodes.NOT_FOUND).json({
        success: false,
        message: "Error",
        error: {},
        data: {},
      });
    } else {
      // parse JSON string to JSON object
      const conf = JSON.parse(data);
      device.type = conf.device_type;
      device.sn = conf.device_sn;
      // console.log('device sn: ' + device_sn);

      return res.status(StatusCodes.OK).json({
        success: true,
        data: device,
      });
    }
  })
};

function getEmmcUsage() {
  try {
    const output = execSync('df -B1 /') // -B1 = bytes
      .toString()
      .split('\n')[1]
      .trim()
      .split(/\s+/);

    const total = parseInt(output[1], 10); // total bytes
    const used = parseInt(output[2], 10);  // used bytes
    const available = parseInt(output[3], 10); // free bytes
    const usagePercent = ((used / total) * 100).toFixed(2);

    return {
      totalGB: (total / 1024 / 1024 / 1024).toFixed(2),
      usedGB: (used / 1024 / 1024 / 1024).toFixed(2),
      availableGB: (available / 1024 / 1024 / 1024).toFixed(2),
      usagePercent
    };
  } catch (err) {
    console.error("Error getting eMMC usage:", err.message);
    return null;
  }
}

function getRamUsage() {
  const total = os.totalmem();
  const free = os.freemem();
  const used = total - free;
  const usagePercent = ((used / total) * 100).toFixed(2);

  return {
    total: (total / 1024 / 1024 / 1024).toFixed(2), // GB
    used: (used / 1024 / 1024 / 1024).toFixed(2),   // GB
    usagePercent
  };
}


/**
 * @brief Get the system parameter info such as uptime, soc temperatire and cpu load
 * @param {*} reg 
 * @param {*} res 
 * @returns 
 */
const info_system_parameter = (reg, res) => {
  var device_uptime = os.uptime();
  var device_soc_temp;
  var device_avg_cpu_load;
  //var ram_usage = 0;

  var spawn = require('child_process').spawn;
  temp = spawn('cat', ['/sys/class/thermal/thermal_zone0/temp']);
  temp.stdout.on('data', function (data) {
    device_soc_temp = data / 1000;
  })

  //Grab first CPU Measure
  var startMeasure = cpuAverage()
  //Set delay for second Measure
  const timer_getcpu = setInterval(() => {
    //Grab second Measure
    var endMeasure = cpuAverage()
    //Calculate the difference in idle and total time between the measures
    var idleDifference = endMeasure.idle - startMeasure.idle;
    var totalDifference = endMeasure.total - startMeasure.total;
    //Calculate the average percentage CPU usage
    var percentageCPU = 100 - ~~(100 * idleDifference / totalDifference);
    //Output result to console
    //console.log(percentageCPU + "% CPU Usage.");
    clearInterval(timer_getcpu);
    device_avg_cpu_load = percentageCPU;

    //ram_usage = getRamUsagePercentage();
    const ram = getRamUsage();

    const emmc_storage = getEmmcUsage();

    return res.status(StatusCodes.OK).json({
      success: true,
      data: {
        "uptime": device_uptime,
        "soc_temp": device_soc_temp,
        "avg_cpu_load": device_avg_cpu_load,
        "ram_usage": ram.usagePercent,
        "ram_total": ram.total,
        "storage_usage": emmc_storage.usagePercent,
        "storage_total": emmc_storage.totalGB,

      },
    })
  }, 1000);
}

const get_webserver_version = (reg, res) => {
  return res.status(StatusCodes.OK).json({
    success: true,
    data: gespant_webserver_version,
  })
}

const set_deviceSN = (req, res) => {
  var deviceSN = req.body.deviceSN;
  if (deviceSN == undefined) {
    return res.status(StatusCodes.NOT_FOUND).json({
      success: false,
      message: "data undefined",
      error: {},
      data: {},
    })
  }

  fs.readFile(gespantconf, 'utf8', (err, data) => {
    if (err) {
      return res.status(StatusCodes.NOT_FOUND).json({
        success: false,
        message: "Error open file",
        error: {},
        data: {},
      })
    } else {
      var conf = JSON.parse(data)
      // console.log(conf.device_sn)
      conf.device_sn = deviceSN
      // console.log(deviceSN)
      fs.writeFile(gespantconf, JSON.stringify(conf), (error) => {
        if (error) {
          console.log('An error has occurred ', error)

          return res.status(StatusCodes.OK).json({
            success: false,
            message: "Error write file",
            data: "",
          })
        }
        console.log('Data written successfully to disk')

        return res.status(StatusCodes.OK).json({
          success: true,
          data: "",
        })
      })
    }
  })
}

const check_latest_version_webserver = (reg, res) => {
  var latest_version;

  exec("cd " + dir_latest_webserver, (error, stdout, stderr) => {
    if (error) { console.log(`error: ${error.message}`); act_status = 0; }
    if (stderr) { console.log(`stderr: ${stderr}`) }
    //console.log(`stdout: ${stdout}`);
    exec("git describe --abbrev=0 --tags", (error, stdout, stderr) => {
      if (error) { console.log(`error: ${error.message}`); act_status = 0; }
      if (stderr) { console.log(`stderr: ${stderr}`) }
      //console.log(`stdout: ${stdout}`);
      latest_version = stdout
      return res.status(StatusCodes.OK).json({
        success: true,
        data: latest_version,
      })
    })
  })
}

const get_webserver_upgrade_status = (reg, res) => {
  var webserver = {
    upgrade: "",
    status: ""
  }
  fs.readFile(webserverconf, 'utf8', (err, data) => {
    if (err) {
      // console.log("error info_device :"+err);

      return res.status(StatusCodes.NOT_FOUND).json({
        success: false,
        message: "Error",
        error: {},
        data: {},
      })
    } else {
      // parse JSON string to JSON object
      const conf = JSON.parse(data);
      webserver.upgrade = conf.upgrade;
      webserver.status = conf.status;
      // console.log('device sn: ' + device_sn);

      return res.status(StatusCodes.OK).json({
        success: true,
        data: webserver,
      })
    }
  })
}

const act_webserver_upgrade = (req, res) => {
  var activation_initiated = req.body.activation_initiated;

  if (activation_initiated == 1) {
    const setValue = (webserverconf, value) =>
      fs.readFile(webserverconf)
        .then(body => JSON.parse(body))
        .then(json => {
          if (json.upgrade == 1) {
            json.status = "activation_initiated"
          }
          return res.status(StatusCodes.OK).json({
            success: true,
            data: true,
          });
        })
        .then(json => JSON.stringify(json))
        .then(body => fs.writeFile(webserverconf, body))
        .catch(error => {
          console.warn(error)
          return res.status(StatusCodes.OK).json({
            success: true,
            data: false,
          })
        })
  }
}

const download_latest_webserver = (req, res) => {
  var download_latest = req.body.download_latest;
  var latest_version;
  if (download_latest == 1) {
    console.log("download_latest_webserver");

    exec("cd " + dir_latest_webserver, (error, stdout, stderr) => {
      if (error) { console.log(`error: ${error.message}`); act_status = 0; }
      if (stderr) { console.log(`stderr: ${stderr}`); }
      console.log(`stdout: ${stdout}`)
      exec("git pull origin master", (error, stdout, stderr) => {
        if (error) { console.log(`error: ${error.message}`); act_status = 0; }
        if (stderr) { console.log(`stderr: ${stderr}`); }
        console.log(`stdout: ${stdout}`)
        exec("git describe --abbrev=0 --tags", (error, stdout, stderr) => {
          if (error) { console.log(`error: ${error.message}`); act_status = 0; }
          if (stderr) { console.log(`stderr: ${stderr}`); }
          console.log(`stdout: ${stdout}`)
          latest_version = stdout
          exec("git checkout " + latest_version, (error, stdout, stderr) => {
            if (error) { console.log(`error: ${error.message}`); act_status = 0; }
            if (stderr) { console.log(`stderr: ${stderr}`); }
            console.log(`stdout: ${stdout}`)

            const setValue = (webserverconf, value) =>
              fs.readFile(webserverconf)
                .then(body => JSON.parse(body))
                .then(json => {
                  json.upgrade = 1

                  return res.status(StatusCodes.OK).json({
                    success: true,
                    data: true,
                  })
                })
                .then(json => JSON.stringify(json))
                .then(body => fs.writeFile(webserverconf, body))
                .catch(error => {
                  console.warn(error)
                  return res.status(StatusCodes.OK).json({
                    success: true,
                    data: false,
                  })
                })
          })
        })
      })
    })
  }
}

function backup_current_webserver() {

}

/**
 * @brief Checking webserver upgrade at initialization
 * @param {*} reg 
 * @param {*} res
 * 
 * @note if upgrade is available, the flag upgrade should be '1' and the status should be 'initiated 
 */
function activate_web_server_upgrade() {
  var webserver = {
    upgrade: "",
    status: ""
  }
  fs.readFile(webserverconf, 'utf8', (err, data) => {
    if (err) {
      // console.log(err);
      return -1;
    } else {
      // parse JSON string to JSON object
      const conf = JSON.parse(data)
      webserver.upgrade = conf.upgrade
      webserver.status = conf.status
      if (webserver.upgrade == 1 && webserver.status == 'activation_initiated') {
        //ready to upgrade
        //backup old web server
        //check directory
        //copy new webserver to working directory
        //restart plc

        const setValue = (webserverconf, value) =>
          fs.readFile(webserverconf)
            .then(body => JSON.parse(body))
            .then(json => {
              // manipulate your data here
              json.status = "activation_success"
              return 0
            })
            .then(json => JSON.stringify(json))
            .then(body => fs.writeFile(webserverconf, body))
            .catch(error => {
              console.warn(error)
              return -1
            })
      }
      return 0
    }
  })
}

const softshutdown = (req, res) => {
  const shutdownCommand = 'shutdown -h now';

  exec(shutdownCommand, (error, stdout, stderr) => {
    if (error) {
      console.error(`Error: ${error.message}`);
      return res.status(500).json({ success: false, message: `Error: ${error.message}` });
    }

    if (stderr) {
      console.error(`stderr: ${stderr}`);
      return res.status(500).json({ success: false, message: `stderr: ${stderr}` });
    }

    // Return success if the command executes properly
    console.log(`stdout: ${stdout}`);
    res.status(200).json({
      success: true,
      message: 'Successfully commanded the PLC to shutdown!',
    });
  });
};

const restartplc = (req, res) => {
  const shutdownCommand = 'reboot';

  exec(shutdownCommand, (error, stdout, stderr) => {
    if (error) {
      console.error(`Error: ${error.message}`);
      return res.status(500).json({ success: false, message: `Error: ${error.message}` });
    }

    if (stderr) {
      console.error(`stderr: ${stderr}`);
      return res.status(500).json({ success: false, message: `stderr: ${stderr}` });
    }

    // Return success if the command executes properly
    console.log(`stdout: ${stdout}`);
    res.status(200).json({
      success: true,
      message: 'Successfully commanded the PLC to restart!',
    });
  });
};

module.exports = {
  info_device,
  info_system_parameter,
  get_webserver_version,
  set_deviceSN,
  softshutdown,
  restartplc,
  activate_web_server_upgrade,
  check_latest_version_webserver,
  download_latest_webserver,
  get_webserver_upgrade_status,
  act_webserver_upgrade
}
