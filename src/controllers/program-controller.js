const { StatusCodes } = require("http-status-codes");

var fs = require('fs') //module to handle the file system
const path = require('path')
const { exec } = require("child_process");
const util = require("util");
const execAsync = util.promisify(exec);
const { execSync } = require("child_process");

/* configuration */
var master_pass = "Gespant123"

/**
 * Reference : https://content.helpme-codesys.com/en/CODESYS%20Control/_rtsl_extension_start_stop_switch.html
 * File runstop.switch must exist in the '/var/run/codesysextension/runstop.switch'
 * After that we can write RUN or STOP in the file '/var/opt/codesysextension/runstop.switch'
 */
var runswitchplc = '/var/opt/codesysextension/runstop.switch'

/* Service Codesys Runtime */
var svc_codesys = 'codesyscontrol.service'
/* Service Demo Codesys Restart */
var svc_demo_codesys = 'gespant_restart_codesys.service'
/* Service OpenPLC Runtime */
var svc_openplc = 'openplc.service'
/* Service Node-Red */
var svc_nodered = 'gespant_nodered.service'

var cmd_shutdown_device = 'shutdown -h now'

function cmd_shutdown(){
	// console.log("command shutdown")
	exec(cmd_shutdown_device, (error, stdout, stderr) => {
		if (error) { console.log(`error: ${error.message}`); act_status = 0; }
		if (stderr) { console.log(`stderr: ${stderr}`)}
		// console.log(`stdout: ${stdout}`);
	})
}

const get_codesys_svc_state = () => {
    const serviceName = svc_codesys;

    try {
        const cmd = `systemctl show -p ActiveState ${serviceName}`;
        const output = execSync(cmd, { encoding: "utf8" });

        // Parse systemctl output into key-value pairs
        const status = {};
        output.split("\n").filter(Boolean).forEach(line => {
            const [key, value] = line.split("=");
            if (key && value) status[key] = value;
        });

		// console.log("Codesys ActiveState =", status.ActiveState);
		// Return true if service is active
        return status.ActiveState === "active";

    } catch (error) {
		console.error("Error getting Codesys service state:", error.message);
        return false;
    }
};

const get_program_status = async (req, res) => {
    const programId = req.body.id;

    // Map program IDs to systemctl service names
    const serviceMap = {
        "codesys_get_status": svc_codesys,
        "codesysdemo_get_status": svc_demo_codesys,
        "openplc_get_status": svc_openplc,
        "nodered_get_status": svc_nodered,
    };

    const serviceName = serviceMap[programId];

    if (!serviceName) {
        return res.status(StatusCodes.BAD_REQUEST).json({
            success: false,
            message: `Unknown program ID: ${programId}`,
        });
    }

    try {
        const cmd = `systemctl show -p ActiveState,SubState,ActiveEnterTimestamp,InactiveEnterTimestamp ${serviceName}`;
        const { stdout, stderr } = await execAsync(cmd);

        if (stderr) {
            console.warn(`Warning checking status for ${serviceName}: ${stderr}`);
        }

        // Parse systemctl output into key-value pairs
        const status = {};
        stdout.split("\n").filter(Boolean).forEach(line => {
            const [key, value] = line.split("=");
            if (key && value) status[key] = value;
        });

        // Determine "since" timestamp depending on active state
        let since = "unknown";
        if (status.ActiveState === "active") {
            since = status.ActiveEnterTimestamp || "unknown";
        } else if (status.ActiveState === "inactive") {
            since = status.InactiveEnterTimestamp || "unknown";
        }

        return res.status(StatusCodes.OK).json({
            success: true,
            data: {
                activeState: status.ActiveState || "unknown",
                subState: status.SubState || "unknown",
                since: since,
            },
        });
    } catch (error) {
        console.error(`Error getting status for ${serviceName}:`, error.message);
        return res.status(StatusCodes.INTERNAL_SERVER_ERROR).json({
            success: false,
            message: `Failed to get status for ${programId}`,
        });
    }
};

const act_program = async (req, res) => {
    const programId = req.body.id;
    const val = Number(req.body.value);
    let act_status = 1;
    let message = "";

    const serviceMap = {
        "codesysprg_act": svc_codesys,
        "democodesysprg_act": svc_demo_codesys,
        "openplcsprg_act": svc_openplc,
        "noderedprg_act": svc_nodered,
    };

    const serviceName = serviceMap[programId];
    if (!serviceName) {
        return res.status(StatusCodes.BAD_REQUEST).json({
            success: false,
            message: `Unknown program ID: ${programId}`,
        });
    }

    // Wrap exec in a Promise so we can await
    const execCommand = (cmd) => {
        return new Promise((resolve, reject) => {
            exec(cmd, (error, stdout, stderr) => {
                if (error) {
                    console.error(`error: ${error.message}`);
                    act_status = 0;
                    return reject(error);
                }
                if (stderr) {
                    console.warn(`stderr: ${stderr}`);
                }
                resolve(stdout.trim());
            });
        });
    };

    try {
        if (val === 0) {
			message  = await execCommand(`systemctl stop ${serviceName}`);
			message += "\n" + await execCommand(`systemctl disable ${serviceName}`);

			if (programId === "codesysprg_act") {
				message += "\n" + await execCommand(`systemctl stop ${svc_demo_codesys}`);
				message += "\n" + await execCommand(`systemctl disable ${svc_demo_codesys}`);
			}
		} else if (val === 1) {
            message = await execCommand(`systemctl enable ${serviceName}`);
			message += "\n" + await execCommand(`systemctl restart ${serviceName}`);

            if (programId === "democodesysprg_act") {
                message += "\n" + await execCommand(`systemctl enable ${svc_codesys}`);
				message += "\n" + await execCommand(`systemctl restart ${svc_codesys}`);
            }
        } else {
            return res.status(StatusCodes.BAD_REQUEST).json({
                success: false,
                message: `Invalid value: ${val}`,
            });
        }

        return res.status(StatusCodes.OK).json({
            success: true,
            data: act_status,
            message: message || `Success ${serviceName}`,
        });
    } catch (err) {
        console.error("Unexpected error in act_program:", err);
        return res.status(StatusCodes.INTERNAL_SERVER_ERROR).json({
            success: false,
            message: `Failed to execute program action: ${err.message}`,
        });
    }
};

const confirm_pass = (req, res) => {
    var usr_pass = req.body.usr_pass;
	var access_right;

	if(usr_pass == master_pass){
		access_right = 1
	}else{
		access_right = 0
	}
	return res.status(StatusCodes.OK).json({
        success: true,
        data: access_right,
    })
}

function StopSwitch_CodesysPLCPRG(val){
	// Force val to be boolean only
    const stop_switch = val === true || val === 1 || val === "1";

	const directoryPath = '/var/run/codesysextension';
    const filePath = path.join(directoryPath, 'runstop.switch');
	// console.log(filePath)

	try {
		// Create directory
        fs.mkdirSync(directoryPath, { recursive: true });

		// Ensure file exists
        if (!fs.existsSync(filePath)) {
            fs.writeFileSync(filePath, '');
        }
	} catch (error) {
		console.error('Error creating directory or file:', error)
		return;
	}	
	
	//Start-Stop Codesys Runtime
	if(stop_switch){
		// console.log("Stop switch Codesys")
		fs.writeFile(runswitchplc , 'STOP', (err) => { if (err) throw err; })
	}else{
		// console.log("Run switch Codesys")
		fs.writeFile(runswitchplc , 'RUN', (err) => { if (err) throw err; })	
	}
}

module.exports = {
    get_program_status,
    act_program,
	confirm_pass,
	cmd_shutdown,
	StopSwitch_CodesysPLCPRG,
	get_codesys_svc_state,
}