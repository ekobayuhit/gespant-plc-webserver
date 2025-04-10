const { StatusCodes } = require("http-status-codes");

var fs = require('fs') //module to handle the file system
const path = require('path')

/* configuration */
var master_pass = "Gespant123"

const { exec } = require("child_process")
const { execSync } = require("child_process")

/**
 * Reference : https://content.helpme-codesys.com/en/CODESYS%20Control/_rtsl_extension_start_stop_switch.html
 * File runstop.switch must exist in the '/var/run/codesysextension/runstop.switch'
 * After that we can write RUN or STOP in the file '/var/opt/codesysextension/runstop.switch'
 */
var runswitchplc = '/var/opt/codesysextension/runstop.switch'
var restart_svc_event_codesys = 'systemctl restart gespant_events_codesys.service'
/* Service Codesys Runtime */
var getStatus_svc_codesys = 'systemctl status codesyscontrol.service'
var enable_svc_codesys = 'systemctl enable codesyscontrol.service'
var disable_svc_codesys = 'systemctl disable codesyscontrol.service'
// var start_svc_codesys = '/etc/init.d/codesyscontrol start'
// var stop_svc_codesys = '/etc/init.d/codesyscontrol stop'
var start_svc_codesys = 'systemctl start codesyscontrol.service'
var stop_svc_codesys = 'systemctl stop codesyscontrol.service'
var restart_svc_codesys = 'systemctl restart codesyscontrol.service'
/* Service Demo Codesys Restart */
var getStatus_svc_demo_codesys = 'systemctl status gespant_restart_codesys.service'
var enable_svc_demo_codesys = 'systemctl enable gespant_restart_codesys.service'
var disable_svc_demo_codesys = 'systemctl disable gespant_restart_codesys.service'
var start_svc_demo_codesys = 'systemctl start gespant_restart_codesys.service'
var stop_svc_demo_codesys = 'systemctl stop gespant_restart_codesys.service'
/* Service OpenPLC Runtime */
var getStatus_svc_openplc = 'systemctl status openplc.service'
var enable_svc_openplc = 'systemctl enable openplc.service'
var disable_svc_openplc = 'systemctl disable openplc.service'
var start_svc_openplc = 'systemctl start openplc.service'
var stop_svc_openplc = 'systemctl stop openplc.service'
/* Service Node-Red */
var getStatus_svc_nodered = 'systemctl status gespant_nodered.service';
var enable_svc_nodered = 'systemctl enable gespant_nodered.service';
var disable_svc_nodered = 'systemctl disable gespant_nodered.service';
var start_svc_nodered = 'systemctl start gespant_nodered.service';
var stop_svc_nodered = 'systemctl stop gespant_nodered.service';
/* Service Grafana */
var getStatus_svc_grafana = 'systemctl status grafana-server.service'
var enable_svc_grafana = 'systemctl enable grafana-server.service'
var disable_svc_grafana = 'systemctl disable grafana-server.service'
var start_svc_grafana = 'systemctl start grafana-server.service'
var stop_svc_grafana = 'systemctl stop grafana-server.service'

var cmd_shutdown_device = 'shutdown -h now'

function cmd_shutdown(){
	// console.log("command shutdown")
	exec(cmd_shutdown_device, (error, stdout, stderr) => {
		if (error) { console.log(`error: ${error.message}`); act_status = 0; }
		if (stderr) { console.log(`stderr: ${stderr}`)}
		// console.log(`stdout: ${stdout}`);
	})
}

function get_codesys_svc_state() {
    const specificWords = ["Active: active (running)", "Active: active (exited)"];
    const cmd = getStatus_svc_codesys;  // Ensure this variable is defined elsewhere
    let program_status = 0;

    try {
        // Execute the command synchronously
        const stdout = execSync(cmd).toString();  // Convert Buffer to string
        if (specificWords.some(word => stdout.includes(word))) {
            program_status = 1;
        }
    } catch (error) {
        console.log(`Error: ${error.message}`);
        program_status = 0;  // Default to 0 if error occurs
    }

    return program_status;
}

const get_program_status = (req, res) => {
    var program_id = req.body.id;
	const specificWord = ["Active: active (running)", "Active: active (exited)"];
	var cmd = ""
	var program_status = get_status = 0

	// console.log(program_id)
    if(program_id == "codesys_get_status"){
		cmd = getStatus_svc_codesys
		get_status = 1
    }else if(program_id == "codesysdemo_get_status"){
		cmd = getStatus_svc_demo_codesys
		get_status = 1
    }else if(program_id == "openplc_get_status"){
		cmd = getStatus_svc_openplc
		get_status = 1
    }else if(program_id == "nodered_get_status"){
		cmd = getStatus_svc_nodered
		get_status = 1
	}else if(program_id == "grafana_get_status"){
		cmd = getStatus_svc_grafana
		get_status = 1
	}	

	if(get_status){
		exec(cmd, (error, stdout, stderr) => {
			// if (error) { console.log(`error: ${error.message}`); }
			// if (stderr) { console.log(`stderr: ${stderr}`);}
			//console.log(`stdout: ${stdout}`);					
			if ( (stdout.indexOf(specificWord[0]) !== -1) || (stdout.indexOf(specificWord[1]) !== -1) ) 
			{
				//console.log(`The string contains the word "${specificWord}".`);
				program_status = 1
			}
			return res.status(StatusCodes.OK).json({
				success: true,
				data: program_status,
			});
		});
	}

};

const act_program = (req, res) =>{
    var program_id = req.body.id, val = req.body.value
	var act_status = 1

    if(program_id == "codesysprg_act"){
		if(val == 1){
			// console.log("enable and start svc codesys runtime");
			exec(enable_svc_codesys, (error, stdout, stderr) => {
				if (error) { console.log(`error: ${error.message}`); act_status = 0; }
				if (stderr) { console.log(`stderr: ${stderr}`)}
				// console.log(`stdout: ${stdout}`);
			})
			exec(start_svc_codesys, (error, stdout, stderr) => {
				if (error) { console.log(`error: ${error.message}`); act_status = 0; }
				if (stderr) { console.log(`stderr: ${stderr}`)}
				//console.log(`stdout: ${stdout}`);
			})
			exec(restart_svc_event_codesys, (error, stdout, stderr) => {
				if (error) { console.log(`error: ${error.message}`); act_status = 0; }
				if (stderr) { console.log(`stderr: ${stderr}`)}
				//console.log(`stdout: ${stdout}`);
			})
			Act_CodesysPLCPRG(1)
		}else{
			Act_CodesysPLCPRG(0)
			exec(stop_svc_codesys, (error, stdout, stderr) => {
				if (error) { console.log(`error: ${error.message}`); act_status = 0;}
				if (stderr) { console.log(`stderr: ${stderr}`)}
				//console.log(`stdout: ${stdout}`);
			})
			exec(disable_svc_codesys, (error, stdout, stderr) => {
				if (error) { console.log(`error: ${error.message}`); act_status = 0;}
				if (stderr) { console.log(`stderr: ${stderr}`)}
				//console.log(`stdout: ${stdout}`);
			})
			//disable codesys demo
			exec(stop_svc_demo_codesys, (error, stdout, stderr) => {
				if (error) { console.log(`error: ${error.message}`); act_status = 0;}
				if (stderr) { console.log(`stderr: ${stderr}`)}
				//console.log(`stdout: ${stdout}`);
			})
			exec(disable_svc_demo_codesys, (error, stdout, stderr) => {
				if (error) { console.log(`error: ${error.message}`); act_status = 0;}
				if (stderr) { console.log(`stderr: ${stderr}`)}
				//console.log(`stdout: ${stdout}`);
			})
		}
    } 
	else if(program_id == "democodesysprg_act"){
		if(val == 1){
			console.log("enable and start svc demo codesys runtime");
			//command line
			exec(enable_svc_demo_codesys, (error, stdout, stderr) => {
				if (error) { console.log(`error: ${error.message}`); act_status = 0; }
				if (stderr) { console.log(`stderr: ${stderr}`)}
				// console.log(`stdout: ${stdout}`);
			})
			exec(start_svc_demo_codesys, (error, stdout, stderr) => {
				if (error) { console.log(`error: ${error.message}`); act_status = 0; }
				if (stderr) { console.log(`stderr: ${stderr}`)}
				//console.log(`stdout: ${stdout}`);
			})
		}else{
			exec(stop_svc_demo_codesys, (error, stdout, stderr) => {
				if (error) { console.log(`error: ${error.message}`); act_status = 0;}
				if (stderr) { console.log(`stderr: ${stderr}`)}
				//console.log(`stdout: ${stdout}`);
			})
			exec(disable_svc_demo_codesys, (error, stdout, stderr) => {
				if (error) { console.log(`error: ${error.message}`); act_status = 0;}
				if (stderr) { console.log(`stderr: ${stderr}`)}
				//console.log(`stdout: ${stdout}`);
			})
		}
    }
	else if(program_id == "openplcsprg_act"){
		if(val == 1){
			// console.log("enable and start svc openplc runtime");
			//command line
			exec(enable_svc_openplc, (error, stdout, stderr) => {
				if (error) { console.log(`error: ${error.message}`); act_status = 0;}
				if (stderr) { console.log(`stderr: ${stderr}`)}
				//console.log(`stdout: ${stdout}`);
			})
			exec(start_svc_openplc, (error, stdout, stderr) => {
				if (error) { console.log(`error: ${error.message}`); act_status = 0;}
				if (stderr) { console.log(`stderr: ${stderr}`)}
				//console.log(`stdout: ${stdout}`);
			})
		}else{
			// console.log("disable openplc runtime");
			exec(stop_svc_openplc, (error, stdout, stderr) => {
				if (error) { console.log(`error: ${error.message}`); act_status = 0;}
				if (stderr) { console.log(`stderr: ${stderr}`)}
				//console.log(`stdout: ${stdout}`);
			})
			exec(disable_svc_openplc, (error, stdout, stderr) => {
				if (error) { console.log(`error: ${error.message}`); act_status = 0;}
				if (stderr) { console.log(`stderr: ${stderr}`)}
				//console.log(`stdout: ${stdout}`);
			})
		}
    }
	else if(program_id == "noderedprg_act"){
		if(val == 1){
			// console.log("enable and start svc nodered");
			//command line
			exec(enable_svc_nodered, (error, stdout, stderr) => {
				if (error) { console.log(`error: ${error.message}`); act_status = 0;}
				if (stderr) { console.log(`stderr: ${stderr}`)}
				//console.log(`stdout: ${stdout}`);
			})
			exec(start_svc_nodered, (error, stdout, stderr) => {
				if (error) { console.log(`error: ${error.message}`); act_status = 0;}
				if (stderr) { console.log(`stderr: ${stderr}`)}
				//console.log(`stdout: ${stdout}`);
			})
		}else{
			// console.log("disable nodered");
			exec(stop_svc_nodered, (error, stdout, stderr) => {
				if (error) { console.log(`error: ${error.message}`); act_status = 0;}
				if (stderr) { console.log(`stderr: ${stderr}`)}
				//console.log(`stdout: ${stdout}`);
			})
			exec(disable_svc_nodered, (error, stdout, stderr) => {
				if (error) { console.log(`error: ${error.message}`); act_status = 0;}
				if (stderr) { console.log(`stderr: ${stderr}`)}
				//console.log(`stdout: ${stdout}`);
			})
		}
    }
	else if(program_id == "grafanaprg_act"){
        if(val == 1){
			// console.log("enable and start svc grafana");
			//command line
			exec(enable_svc_grafana, (error, stdout, stderr) => {
				if (error) { console.log(`error: ${error.message}`); act_status = 0;}
				if (stderr) { console.log(`stderr: ${stderr}`)}
				//console.log(`stdout: ${stdout}`);
			})
			exec(start_svc_grafana, (error, stdout, stderr) => {
				if (error) { console.log(`error: ${error.message}`); act_status = 0;}
				if (stderr) { console.log(`stderr: ${stderr}`)}
				//console.log(`stdout: ${stdout}`);
			})
		}else{
			// console.log("disable grafana");
			exec(stop_svc_grafana, (error, stdout, stderr) => {
				if (error) { console.log(`error: ${error.message}`); act_status = 0;}
				if (stderr) { console.log(`stderr: ${stderr}`)}
				//console.log(`stdout: ${stdout}`);
			})
			exec(disable_svc_grafana, (error, stdout, stderr) => {
				if (error) { console.log(`error: ${error.message}`); act_status = 0;}
				if (stderr) { console.log(`stderr: ${stderr}`)}
				//console.log(`stdout: ${stdout}`);
			})
		}
    }

    return res.status(StatusCodes.OK).json({
        success: true,
        data: act_status,
    })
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

function Act_CodesysPLCPRG(val){
	// var en_runswitchplc = '/var/run/codesysextension/runstop.switch'
	const directoryPath = '/var/run/codesysextension' // Change to your desired path
	const filePath = path.join(directoryPath, 'runstop.switch') // File inside the directory
	// console.log(filePath)
	try {
		// Create the directory if it doesn't exist
		fs.mkdirSync(directoryPath, { recursive: true })

		// Check if en_runswitchplc is accessible
		fs.access(filePath, fs.F_OK, function (err) {
			if (err) {
				try {
					// If not accessible, create or clear the file
					fs.writeFileSync(filePath, '')
				} catch (err) {
					// Handle error if writeFileSync fails
					console.error("Error accessing or writing to en_runswitchplc:", err);
					return;
				}
			}
		})
	} catch (error) {
		console.error('Error creating directory or file:', error)
	}	
	
	//Start-Stop Codesys Runtime
	if(val == 1){
		// console.log("Run switch Codesys")
		fs.writeFile(runswitchplc , 'RUN', (err) => { if (err) throw err; })
	}else{
		// console.log("Stop switch Codesys")
		fs.writeFile(runswitchplc , 'STOP', (err) => { if (err) throw err; })
	}
}

module.exports = {
    get_program_status,
    act_program,
	confirm_pass,
	cmd_shutdown,
	Act_CodesysPLCPRG,
	get_codesys_svc_state,
}