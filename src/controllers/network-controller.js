const { StatusCodes } = require("http-status-codes")
const fs = require('fs')
const readline = require('readline')
var os = require('os')
const path = require("path")

const { exec } = require('child_process')
const network = require("node-network-manager")

// Base dir relative to this file
const parentdir = path.resolve(__dirname, "../"); // go up from src/

const command_eth_restore_default = 'cat ' + parentdir + '/config/interfaces.default > /etc/network/interfaces'

// Helper function to convert CIDR to subnet mask
const cidrToSubnetMask = (cidr) => {
    const mask = (0xffffffff << (32 - cidr)) >>> 0;
    return [
        (mask >>> 24) & 0xff,
        (mask >>> 16) & 0xff,
        (mask >>> 8) & 0xff,
        mask & 0xff,
    ].join('.');
};

// Function to validate an IP address
function validateIPaddress(ipaddress) {
    const regex = /^(25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)\.(25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)\.(25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)\.(25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)$/;
    return regex.test(ipaddress);
}

// Function to validate a subnet mask
function validateSubnetMask(subnetmask) {
    const regex = /^(25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)\.(25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)\.(25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)\.(25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)$/;
    return regex.test(subnetmask);
}

const wifi_get_status = (req, res) => {
    var wifi_status
    network
  		.getWifiStatus()
  		.then((data) => {
			wifi_status = data
            return res.status(StatusCodes.OK).json({
                success: true,
                data: wifi_status,
            })
		})
  		.catch((error) => {
            // console.log(error)
            return res.status(StatusCodes.OK).json({
                success: false,
                data: error,
            })
        })
}

const wifi_scan = (req, res) => {
    var wifi_list = {}
    network
        .getWifiList(true)
        .then((data) => {
            //console.log(data)
            wifi_list = data

            return res.status(StatusCodes.OK).json({
                success: true,
                data: wifi_list,
            })
        })
  	    .catch((error) => {
            // console.log(error)
            return res.status(StatusCodes.OK).json({
                success: false,
                data: {},
            }) 
        })   
}

const wifi_connect = (req, res) => {
    var serverResponse = {} 
	var ssid = req.body.SSID, pass = req.body.PASS
	console.log("Req connect to "+ssid+" with password "+pass)
  	if(ssid && pass){
		network
  			.wifiConnect(ssid, pass)
  			.then((data) => {
				//console.log(data)
				serverResponse['value'] = data
                serverResponse['success'] = true
                
                return res.status(StatusCodes.OK).json({
                    success:  serverResponse['success'],
                    data: serverResponse['value'],
                })
            })
            .catch((error) => {
                //console.log("error wifi connect")
                serverResponse['value'] = error
                serverResponse['success'] = false
                // console.log(error)

                return res.status(StatusCodes.OK).json({
                    success:  serverResponse['success'],
                    data: serverResponse['value'],
                })
            })
	}   
}

const wifi_disconnect = (req, res) => {
    var serverResponse = {} 
	var profile_wifi = {}
	network
        .getConnectionProfilesList(false)
        .then((data) => {
    		profile_wifi = data.find((item) => item.TYPE === "wifi")
            if(profile_wifi){
                //console.log(profile_wifi)
                //console.log("uuid = " + profile_wifi.UUID)
                network
                    .connectionDown(profile_wifi.UUID)
                    .then((data) => {
                        //console.log(data)
                        serverResponse['value'] = data
                        serverResponse['success'] = true

                        return res.status(StatusCodes.OK).json({
                            success: serverResponse['success'],
                            data: serverResponse['value'],
                        })
                    })
                    .catch((error) => {
                        serverResponse['error'] = error
                        serverResponse['success'] = false
                        // console.log(error)

                        return res.status(StatusCodes.OK).json({
                            success:  serverResponse['success'],
                            data: serverResponse['value'],
                        })
                    })
            }
  	    })
  	    .catch((error) => {
            // console.log(error)
            return res.status(StatusCodes.OK).json({
                success: false,
                data: {},
            }) 
        })
}

const wifi_enable = (req, res) => {
	network
  		.wifiEnable()
  		.then(() => {
			// console.log("Successfully enabled WiFi")
            return res.status(StatusCodes.OK).json({
                success:  true,
                data: true,
            })
		})
  		.catch((error) => {
            console.log(error)
            return res.status(StatusCodes.OK).json({
                success:  true,
                data: false,
            })
        })
}

const wifi_disable = (req, res) => {
	var serverResponse = {}
    serverResponse['success'] = false
	network
  		.wifiDisable()
  		.then(() => {
			// console.log("Successfully disabled WiFi")
			return res.status(StatusCodes.OK).json({
                success:  true,
                data: true,
            })
		})
  		.catch((error) => {
            // console.log(error)
            return res.status(StatusCodes.OK).json({
                success:  true,
                data: false,
            })
        })
}

const wifi_get_ip = (req, res) => {
    var serverResponse = {}
	network
  		.getConnectionProfilesList(false)
  		.then((data) => {
			const wifi = data.find((item) => item.TYPE === "wifi")
			if(wifi){
				//console.log(wifi)
                network
                    .getDeviceInfoIPDetail(wifi.DEVICE)
                    .then((data) => {
                        // console.log(data)
                        serverResponse['success'] = true
                        serverResponse['value'] = data

                        return res.status(StatusCodes.OK).json({
                            success:  serverResponse['success'],
                            data: serverResponse['value'],
                        })
                    })
                    .catch((error) => {
                        // console.log(error)
                        serverResponse['success'] = false
                        serverResponse['value'] = error

                        return res.status(StatusCodes.OK).json({
                            success:  serverResponse['success'],
                            data: serverResponse['value'],
                        })
                })
                
			}	
  		})
  	.catch((error) => {
        // console.log(error)
        return res.status(StatusCodes.OK).json({
            success:  false,
            data: {},
        })
    })
}

const eth_set_ip = (req, res) => {
    var target_IP = req.body.ip, target_subnet = req.body.subnet
    var target_eth, old_ip, old_subnet
    var find_eth_ip = find_eth_subnet = false
    var serverResponse = {}
    var i = 0

    var eth_ip = eth_subnet = 0
	if(req.body.eth == 'ethernet 1'){
        target_eth = 'eth0'
    }else if(req.body.eth == 'ethernet 2'){
        target_eth = 'eth1'
    }
    serverResponse['success'] = false
   
    const fileStream = fs.createReadStream('/etc/network/interfaces')
    fileStream.on('error', function(err) {
        // console.log("error read /etc/network/interfaces  :"+err)
        return res.status(StatusCodes.NOT_FOUND).json({
            success: false,
            message: "Error fileStream /etc/network/interfaces",
            error: {},
            data: {},
        })
    })

    const rl = readline.createInterface({
        input: fileStream,
        crlfDelay: 10
    })

    rl.on('line', (line) => {
        if(find_eth_subnet){
            var text = line.split('netmask ')
            eth_subnet = text[1]
            find_eth_subnet = false
        }
        else if(find_eth_ip){
            var text = line.split('address ')
            eth_ip = text[1]
            find_eth_ip = false
            find_eth_subnet = true
        }
        // console.log(`Line: ${line}`)
        //find the keyword and set the flag
        if(line == 'iface ' +target_eth+ ' inet static'){
            find_eth_ip = true
        }
    })

    rl.on('close', () => {
        old_ip = eth_ip
        old_subnet = eth_subnet
        var old_ip_subnet = "iface "+ target_eth+ " inet static\n address "+ old_ip +"\n netmask "+ old_subnet 
        var new_ip_subnet = "iface "+ target_eth+ " inet static\n address "+ target_IP +"\n netmask "+ target_subnet 
        fs.readFile('/etc/network/interfaces', 'utf8', function (err, netdata) {
            if (err) {
                console.log("Error reading /etc/network/interfaces:", err);
                return res.status(StatusCodes.INTERNAL_SERVER_ERROR).json({
                    success: false,
                    message: 'Error writing to /etc/network/interfaces',
                })
            }
            // console.log("Target " + target_eth + " old ip = " + old_ip + " new ip = " + target_IP)
            // console.log("Target " + target_eth + " old subnet  = " + old_subnet + " new subnet = " + target_subnet)
            // console.log(old_ip_subnet)
            // console.log(new_ip_subnet)
            var formatted = netdata.replace(old_ip_subnet, new_ip_subnet)
            // Convert DOS line endings (\r\n) to Unix line endings (\n)
            var unixData = formatted.replace(/\r\n/g, '\n');
            // console.log(formatted)
            fs.writeFile('/etc/network/interfaces', unixData, 'utf8', function (err) {
                if (err){
                    console.log("Error writing to /etc/network/interfaces:", err)
                    return res.status(StatusCodes.INTERNAL_SERVER_ERROR).json({
                        success: false,
                        message: 'Error writing to /etc/network/interfaces',
                    })
                }else{
                    serverResponse['success'] = true
                }
                var cmd_down = 'ifdown '+target_eth
                var cmd_up = 'ifup '+target_eth
                //restart network service 
                // console.log(cmd_down)
                exec(cmd_down, (error, stdout, stderr) => {
                    if (error) {
                        console.log(`error: ${error.message}`)
                    }
                    if (stderr) {
                        console.log(`stderr: ${stderr}`)
                    }
                    //console.log(`stdout: ${stdout}`)
                })
                // console.log(cmd_up)
                exec(cmd_up, (error, stdout, stderr) => {
                    if (error) {
                        console.log(`error: ${error.message}`)
                    }
                    if (stderr) {
                        console.log(`stderr: ${stderr}`)
                    }
                    //console.log(`stdout: ${stdout}`)
                })
                return res.status(StatusCodes.OK).json({
                    success:  serverResponse['success'],
                    data: {},
                })
            })
        })
    })
}

const eth_get_ip = (req, res) => {
    exec('ip addr show', (error, stdout, stderr) => {
        if (error) {
            console.error('Error executing ip addr:', error);
            return res.status(StatusCodes.INTERNAL_SERVER_ERROR).json({
                success: false,
                message: 'Failed to retrieve Ethernet IP address',
            });
        }

        if (stderr) {
            console.error('Stderr from ip addr:', stderr);
        }

        const target_eth = ['eth0', 'eth1', 'eth2'];
        const eth = {
            ip: {},
            subnet: {},
        };

        const lines = stdout.split('\n');
        let currentInterface = null;

        lines.forEach((line) => {
            line = line.trim(); // Remove leading/trailing spaces

            // Detect interface names (e.g., eth0, eth1)
            const ifaceMatch = line.match(/^\d+: (eth[01]):/);
            if (ifaceMatch) {
                currentInterface = ifaceMatch[1];
            }

            // Extract IPv4 addresses for the current interface
            if (currentInterface && target_eth.includes(currentInterface)) {
                if (line.startsWith('inet ')) {
                    const parts = line.split(' ');
                    const ipCidr = parts[1]; // Example: 192.168.1.101/24
                    const [ip, cidr] = ipCidr.split('/');

                    // Convert CIDR to subnet mask
                    const subnet = cidrToSubnetMask(parseInt(cidr, 10));

                    eth.ip[currentInterface] = ip;
                    eth.subnet[currentInterface] = subnet;
                    // console.log(eth)
                    currentInterface = null; // Reset for next interface
                }
            }
        });

        return res.status(StatusCodes.OK).json({
            success: true,
            data: eth,
        });
    });
};

const eth_get_macaddr = (req, res) => {
    var eth = {
        mac_addr : {},
    }
    exec('cat /sys/class/net/eth0/address', (error, stdout, stderr) => {
        if (error) {
            // console.log(`error: ${error.message}`)
        }
        if (stderr) {
            // console.log(`stderr: ${stderr}`)
        }
        eth.mac_addr[0] = stdout
        // console.log(`mac addr eth0: ${eth.mac_addr[0]}`)
        
        exec('cat /sys/class/net/eth1/address', (error, stdout, stderr) => {
            if (error) {
                // console.log(`error: ${error.message}`)
            }
            if (stderr) {
                // console.log(`stderr: ${stderr}`)
            }
            eth.mac_addr[1] = stdout.toString()
            // console.log(`mac addr eth1: ${eth.mac_addr[1]}`)
            
            exec('cat /sys/class/net/eth1/address', (error, stdout, stderr) => {
                if (error) {
                    // console.log(`error: ${error.message}`)
                }
                if (stderr) {
                    // console.log(`stderr: ${stderr}`)
                }
                eth.mac_addr[2] = stdout.toString()
                // console.log(`mac addr eth1: ${eth.mac_addr[1]}`)
                
                return res.status(StatusCodes.OK).json({
                    success:  true,
                    data: eth,
                })
            })
        })
    })
}

function eth_restore_default(){
    exec(command_eth_restore_default, (error, stdout, stderr) => {
        if (error) {
            // console.log(`error: ${error.message}`)
        }
        if (stderr) {
            // console.log(`stderr: ${stderr}`)
        }
        fs.readFile('/etc/network/interfaces', 'utf8', function (err, netdata) {
            if (err) {
                console.log("Error reading /etc/network/interfaces:", err);
                return;
            }
            // Convert DOS line endings (\r\n) to Unix line endings (\n)
            var unixData = netdata.replace(/\r\n/g, '\n');
            fs.writeFile('/etc/network/interfaces', unixData, 'utf8', function (err) {
                if (err){
                    console.log("Error writing to /etc/network/interfaces:", err)
                }
            })
        })
        eth_disable_bridge()
        //restart network service 
        exec('systemctl restart networking.service', (error, stdout, stderr) => {
            if (error) {
                // console.log(`error: ${error.message}`)
            }
            if (stderr) {
                // console.log(`stderr: ${stderr}`)
            }
            //console.log(`stdout: ${stdout}`)
        })
    })
}

// Function to check the status of the br0 bridge and return relevant information
const checkBridgeStatus = () => {
    return new Promise((resolve, reject) => {
        // Run the 'brctl show' command to check for bridge status
        exec('brctl show', (error, stdout, stderr) => {
            if (error) {
                return reject(`Error checking bridge status: ${error.message}`);
            }
            if (stderr) {
                return reject(`stderr: ${stderr}`);
            }

            // Check if the br0 bridge exists
            if (stdout.includes('br0')) {
                // Extract bridge information
                exec('ip addr show br0', (error, ipOutput, stderr) => {
                    if (error) {
                        return reject(`Error fetching IP address: ${error.message}`);
                    }
                    if (stderr) {
                        return reject(`stderr: ${stderr}`);
                    }

                    // Extract IP address and subnet from the output
                    const ipMatch = ipOutput.match(/inet\s+(\d+\.\d+\.\d+\.\d+\/\d+)/);
                    const ipAddress = ipMatch ? ipMatch[1] : 'No IP assigned';

                    // Get the subnet in CIDR format (e.g., /24)
                    const subnetCIDR = ipMatch ? ipMatch[1].split('/')[1] : null;
                    const subnetMask = subnetCIDR ? cidrToSubnetMask(subnetCIDR) : 'No subnet available';

                    // Get the MAC address of the bridge
                    const macMatch = ipOutput.match(/ether\s+([0-9a-fA-F:]+)/);
                    const macAddress = macMatch ? macMatch[1] : 'No MAC address available';

                    // Check the bridge status (whether it's UP or DOWN)
                    const bridgeStatus = ipOutput.includes('br0') && ipOutput.includes('UP') ? 'UP' : 'DOWN';

                    // Return the bridge information
                    return resolve({
                        bridgeExists: true,
                        bridgeName: 'br0',
                        ipAddress: ipAddress,
                        subnet: subnetMask,
                        macAddress: macAddress,
                        status: bridgeStatus
                    });
                });
            } else {
                return resolve({ bridgeExists: false, bridgeName: 'br0' });
            }
        });
    });
};

// Define a GET route to check the bridge status
const eth_get_bridge_status = (req, res) => {
    console.log("eth_get_bridge_status")
    checkBridgeStatus()
        .then(status => {
            console.log("checkBridgeStatus")
            if (status.bridgeExists) {
                res.status(200).json({
                    success: true,
                    bridge: status,  // Bridge status information
                });
            } else {
                res.status(200).json({
                    success: false,
                    message: 'br0 bridge not found',
                });
            }
        })
        .catch(error => {
            console.log("checkBridgeStatus error 500")
            res.status(404).json({ success: false, message: error.message });
        });
};

const eth_enable_bridge = (req, res) => {
    const target_IP = req.body.ip;
    const target_subnet = req.body.subnet;

    // Validate IP and subnet mask
    if (!validateIPaddress(target_IP)) {
        console.log("Invalid Bridge IP address!")
        return res.status(400).json({ success: false, message: "Invalid Bridge IP address!" });
    }

    if (!validateSubnetMask(target_subnet)) {
        console.log("Invalid Bridge subnet mask!")
        return res.status(400).json({ success: false, message: "Invalid Bridge subnet mask!" });
    }

    // Convert subnet mask to CIDR (assuming common subnet masks)
    let cidr;
    if (target_subnet === "255.255.255.0") {
        cidr = "/24";
    } else if (target_subnet === "255.255.0.0") {
        cidr = "/16";
    } else if (target_subnet === "255.0.0.0") {
        cidr = "/8";
    } else {
        return res.status(400).json({ success: false, message: "Unsupported subnet mask!" });
    }

    // Construct the full IP with CIDR notation
    const full_ip = target_IP + cidr;

    // Extract the first octet of the IP for the gateway (e.g., 192.168.1 -> 192.168.1.1)
    const ipParts = target_IP.split(".");
    const gateway = `${ipParts[0]}.${ipParts[1]}.${ipParts[2]}.1`;

    // Construct the shell command for enabling the bridge with the provided IP and subnet mask
    const command = `bash ${parentdir}/bash/bridge_eth.sh enable_bridging br0 eth0 eth1 ${full_ip} ${gateway}`;
    // console.log("command = ", command)
    exec(command, (error, stdout, stderr) => {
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
            message: `Bridge configured successfully with IP: ${full_ip} and Subnet: ${target_subnet}`,
        });
    });
};

const eth_disable_bridge = (req, res) => {
    // Command to check the status of the bridge
    exec('brctl show', (error, stdout, stderr) => {
        if (error) {
            console.error(`Error: ${error.message}`);
            return res.status(500).json({ success: false, message: `Error: ${error.message}` });
        }

        if (stderr) {
            console.error(`stderr: ${stderr}`);
            return res.status(500).json({ success: false, message: `stderr: ${stderr}` });
        }

        // Check if 'br0' exists in the output of 'brctl show'
        if (stdout.includes('br0')) {
            console.log("Bridge 'br0' found, proceeding to disable it");

            // Construct the shell command for disabling the bridge
            const disableCommand = `bash ${parentdir}/bash/bridge_eth.sh disable_bridging br0 eth0 eth1`;

            // console.log("command = ", disableCommand)
            exec(disableCommand, (disableError, disableStdout, disableStderr) => {
                if (disableError) {
                    console.error(`Error: ${disableError.message}`);
                    // return res.status(500).json({ success: false, message: `Error: ${disableError.message}` });
                }

                if (disableStderr) {
                    console.error(`stderr: ${disableStderr}`);
                    // return res.status(500).json({ success: false, message: `stderr: ${disableStderr}` });
                }

                // Return success if the command executes properly
                console.log(`stdout: ${disableStdout}`);
                res.status(200).json({
                    success: true,
                    message: `Successfully disabled the bridge 'br0'`,
                });
            });
        } else {
            // If bridge 'br0' doesn't exist or isn't up
            console.log("Bridge 'br0' not found, cannot disable.");
            res.status(400).json({
                success: false,
                message: "Bridge 'br0' is not available or active. Cannot disable.",
            });
        }
    });
};

module.exports = {
    wifi_get_status,
    wifi_enable,
    wifi_disable,
    wifi_scan,
    wifi_connect,
    wifi_disconnect,
    wifi_get_ip,
    eth_set_ip,
    eth_get_ip,
    eth_get_macaddr,
    eth_restore_default,
    eth_get_bridge_status,
    eth_enable_bridge,
    eth_disable_bridge,
}