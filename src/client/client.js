/**
 Jquery code for responsive UI and 
 server communication via AJAX
 */

var wifi_ap_list = {}
var num_wifiap = 0
const ID_DEMOPLC1_PRG = "DEMOCODESYS_PRG"
const ID_PLC1_PRG = "CODESYS_PRG"
const ID_PLC2_PRG = "OPENPLC_PRG"
const ID_NODERED_PRG = "NODERED_PRG"
const ID_GRAFANA_PRG = "GRAFANA_PRG"

const ID_SET_ETH1 = "set_eth1_ip"
const ID_SET_ETH2 = "set_eth2_ip"

var wifi_status
var net = {
	eth1 : {
		ip : "",
		subnet : "",
		mac_addr : "",
	},
	eth2 : {
		ip : "",
		subnet : "",
		mac_addr : "",
	},
}

const eth3_ip = "192.168.3.2"

let isScanning = false;
let countdown = 10;
let timerCountdown = null;
let timerInterval = 1000; // 1 second

$(function main(){ //wait for the page to be fully loaded
	
	// getGPIO(gpio_updateCurrentStatus) //update the GPIO status after loading the page
	getPRGstate(ID_PLC1_PRG,prg_updateCurrentStatus)
	getPRGstate(ID_DEMOPLC1_PRG,prg_updateCurrentStatus)
	getPRGstate(ID_PLC2_PRG,prg_updateCurrentStatus)
	getPRGstate(ID_NODERED_PRG,prg_updateCurrentStatus)
	// getPRGstate(ID_GRAFANA_PRG,prg_updateCurrentStatus)
	get_device_sn()
	getWebServerVersion()
	get_WiFi_Status()
	wifi_getIP()
	get_Eth_IP()
	get_Eth_MacAddr()
	get_Eth_Bridge()

	// timerHandler_200 = setInterval(function(){
	// 	getGPIO(gpio_updateCurrentStatus)//updates the GPIO status periodically	
	// }, 200) //the update interval is set to every 200ms=0,2s
	
	timerHandler_1000 = setInterval(function(){
		getSystemParameter()
		getPRGstate(ID_PLC1_PRG,prg_updateCurrentStatus)
		getPRGstate(ID_DEMOPLC1_PRG,prg_updateCurrentStatus)
		getPRGstate(ID_PLC2_PRG,prg_updateCurrentStatus)
		getPRGstate(ID_NODERED_PRG,prg_updateCurrentStatus)
		// getPRGstate(ID_GRAFANA_PRG,prg_updateCurrentStatus)
	}, 1000)

	$(".btn_enable_br0").click(enable_eth_bridge)
	$(".btn_disable_br0").click(disable_eth_bridge)
	$(".btn_set_eth_ip").click(set_eth_ip)
	$(".btn_enable_wifi").click(wifi_enable)
	$(".btn_disable_wifi").click(wifi_disable)

	$(".scan_wifi").click(scan_WiFi_AccessPoint)
	$(".disconnect_wifi").click(disconnect_wifi)

	$(".btn_softshutdown").click(softshutdown)
	$(".btn_restartplc").click(restartplc)
	// get_latest_webserver_version()

	startCountdown();
})

function format_time(seconds){
  function pad(s){
    return (s < 10 ? '0' : '') + s
  }
  var hours = Math.floor(seconds / (60*60))
  var minutes = Math.floor(seconds % (60*60) / 60)
  var seconds = Math.floor(seconds % 60)

  return pad(hours) + ':' + pad(minutes) + ':' + pad(seconds)
}

function get_device_sn(){
	$.get("/api/v1/system/device", function (res){ //send data to the server via HTTP POST
		if(res.success == true){
			document.getElementById("device_type").innerHTML = res.data.type
			document.getElementById("device_sn").innerHTML = res.data.sn
		}
	},"json") //server response shuld be in JSON encoded format
}

function getSystemParameter(){
	$.get("/api/v1/system/system_parameter", function (res){ //send data to the server via HTTP POST
		if(res.success == true){
			//console.log(res)
			document.getElementById("system_uptime").innerHTML = format_time(res.data.uptime)
			document.getElementById("soc_temp").innerHTML = res.data.soc_temp
			document.getElementById("avg_cpu_load").innerHTML = res.data.avg_cpu_load
		}
	},"json") //server response shuld be in JSON encoded format
}

function getWebServerVersion(){
	$.get("/api/v1/system/webserver_version", function (res){ //send data to the server via HTTP POST
		if(res.success == true){
			// console.log(res)
			document.getElementById("webserver_version").innerHTML = res.data
		}
	},"json") //server response shuld be in JSON encoded format
}

function getPRGstate(id,callback){
	var msgid
	if(id == ID_PLC1_PRG){
		msgid = 'codesys_get_status' 
	}else if(id == ID_DEMOPLC1_PRG){
		msgid = 'codesysdemo_get_status'
	}else if(id == ID_PLC2_PRG){
		msgid = 'openplc_get_status'
	}else if(id == ID_NODERED_PRG){
		msgid = 'nodered_get_status'
	}else if(id == ID_GRAFANA_PRG){
		msgid = 'grafana_get_status'
	}
	//console.log(msgid)
	$.post("/api/v1/program_status", {id:msgid}, function (res, status){ //send data to the server via HTTP POST
		if(status == "success"){ //if server responds ok
			if(res.success == true){
				callback(id, res.data)
			}
		}
	},"json") //server response shuld be in JSON encoded format
}

function getGPIO(callback){
	/* Gets the current GPIO status*/
	$.get("/api/v1/gpio/read_gpio", function (res){ //send data to the server via HTTP POST
		if(res.success == true){ //if server responds ok
			callback(res.data)
		}
	},"json") //server response shuld be in JSON encoded format
}

function prg_updateCurrentStatus(id, value){
	if(id == ID_PLC1_PRG){
		if(value == 1){
			document.getElementById("codesys_prg_status").innerHTML = "Running"
		}else{
			document.getElementById("codesys_prg_status").innerHTML = "Disabled"
		}
	}else if(id == ID_DEMOPLC1_PRG){
		if(value == 1){
			document.getElementById("codesys_demo_status").innerHTML = "Running"
		}else{
			document.getElementById("codesys_demo_status").innerHTML = "Disabled"
		}
	}else if(id == ID_PLC2_PRG){
		if(value == 1){
			var link_openplc =  "http://"+window.location.host +":8080"
			document.getElementById("link_openplc").innerHTML = link_openplc
			document.getElementById("link_openplc").port = "8080"
			document.getElementById("openplc_prg_status").innerHTML = "Running"
		}else{
			document.getElementById("link_openplc").innerHTML = ""
			document.getElementById("openplc_prg_status").innerHTML = "Disabled"
		}
	}else if(id == ID_NODERED_PRG){
		if(value == 1){
			var link_node_red =  "http://"+window.location.host +":1880"
			document.getElementById("link_node_red").innerHTML = link_node_red
			document.getElementById("link_node_red").port = "1880"
			document.getElementById("nodered_prg_status").innerHTML = "Running"
		}else{
			document.getElementById("link_node_red").innerHTML = ""
			document.getElementById("nodered_prg_status").innerHTML = "Disabled"
		}
	}
	else if(id == ID_GRAFANA_PRG){
		if(value == 1){
			var link_grafana =  "http://"+window.location.host +":3000"
			document.getElementById("link_grafana").innerHTML = link_grafana
			document.getElementById("link_grafana").port = "3000"
			document.getElementById("grafana_prg_status").innerHTML = "Running"
		}else{
			document.getElementById("link_grafana").innerHTML = ""
			document.getElementById("grafana_prg_status").innerHTML = "Disabled"
		}
	}
}

function prg_en_btnHandling(id, val){
	var msg = {id:'', value:''} //data to be sent to the server

	msg.value = val
	if(id == ID_PLC1_PRG){
		msg.id ='codesysprg_act'
	}else if(id == ID_DEMOPLC1_PRG){
		msg.id ='democodesysprg_act'
	}else if(id == ID_PLC2_PRG){
		msg.id ='openplcsprg_act'
	}else if(id == ID_NODERED_PRG){
		msg.id ='noderedprg_act'
	}else if(id == ID_GRAFANA_PRG){
		msg.id ='grafanaprg_act'
	}

	var usr_confirm
	if(msg.value == 1){
		usr_confirm = confirm("Enable Program " + id + " ?")
	}else{
		usr_confirm = confirm("Disable Program " + id + " ?")
	}

	if(usr_confirm) {
		var pass=prompt('Enter Master Password')
		if(pass) {	
			var access_right = 0
			$.post("/api/v1/program_confirm_pass", {usr_pass:pass}, function (res, status){ //send data to the server via HTTP POST
				if(status == "success"){ //if server responds ok
					access_right = res.data				}

					if(access_right){
						//console.log(msg.id)
						alert("Access Granted!")
						$.post("/api/v1/program_action", msg, function (res, status){ //send data to the server via HTTP POST
							if(status == "success"){ //if server responds ok
								if(res.data){
									alert("Success!")
								}else{
									alert("Failed!")
								}
							}else{
								console.log("prg_en_btnHandling failed")
							}
						},"json") //server response shuld be in JSON encoded format
					}else{
						alert("Access Denied!")
					}
			},"json") //server response shuld be in JSON encoded format
		}
	}
}

/*
format return wifi_getIP
status: 200
value: 
	connection : "Galaxy A50s7117"
	device: "wlan0"
	gatewayV4: "192.168.117.72"
	gatewayV6: "--"
	ipV4: "192.168.117.143"
	ipV6: "fe80::82ba:e987:c489:cbad"
	mac: "50:41:1C:F1:ED:04"
	netV4:"192.168.117.143/24"
	netV6: "fe80::82ba:e987:c489:cbad/64"
	state: "connected"
	type: "wifi"
*/

function wifi_enable(){
	if(wifi_status == 'enabled'){
		alert("Wi-Fi is already enabled!")
		return
	}
	var usr_confirm = confirm("Are you sure wanna enable the Wi-Fi?")
	if(usr_confirm) {
		$.post("/api/v1/network/wifi_enable", function (msg, status){ //send data to the server via HTTP POST
			if(msg.success == true){ //if server responds ok
				get_WiFi_Status()
				alert("Successfully enabled Wi-Fi")
			}else{
				alert("Failed to enable wifi!")
			}
		},"json") //server response shuld be in JSON encoded format
	}
}

function wifi_disable(){
	if(wifi_status == 'disabled'){
		alert("Wi-Fi is already disabled!")
		return
	}
	var usr_confirm = confirm("Are you sure wanna disable the Wi-Fi?")
	if(usr_confirm) {
		$.post("/api/v1/network/wifi_disable", function (msg, status){ //send data to the server via HTTP POST
			if(msg.success == true){ //if server responds ok
				get_WiFi_Status()
				alert("Successfully disabled Wi-Fi")
			}else{
				alert("Failed to disable wifi !")
			}
		},"json") //server response shuld be in JSON encoded format
	}
}

function wifi_getIP(){
	$.get("/api/v1/network/wifi_getIP", function (res, status){ //send data to the server via HTTP POST
		//console.log(res)
		if(res.success == true){ //if server responds ok
			//console.log(res.data)
			//console.log(res.value.ipV4)
			document.getElementById("wifiAP_ipv4").innerHTML = res.data.ipV4
			document.getElementById("wifiAP_name").innerHTML = res.data.connection
			document.getElementById("wifiAP_mac").innerHTML = res.data.mac
			document.getElementById("wifiAP_gatewayv4").innerHTML = res.data.gatewayV4
			//
			document.getElementById("client-view").hidden= false
			document.getElementById("client-view2").hidden= true
		}else{
			document.getElementById("client-view").hidden= true
			document.getElementById("client-view2").hidden= false
		}
	},"json") //server response shuld be in JSON encoded format
}

function connect_to_wifi(idx){
	var pass=prompt('Enter Password')
    if(pass) {
		// console.log(wifi_ap_list[idx])
		// console.log("connecting to "+wifi_ap_list[idx].SSID)
		
		$.post("/api/v1/network/wifi_connect", {SSID:wifi_ap_list[idx].SSID, PASS:pass}, function (msg){ //send data to the server via HTTP POST
			if(msg.success == true){ //if server responds ok
				wifi_getIP()
				console.log("connect to wifi success")
			}else {
				console.log("error msg : ")
				console.log(msg.data)
				alert("Not connected. "+data.error)
			}
		},"json") //server response should be in JSON encoded format
	}
}

function loadTableData(items) {
    $("#sta_ssid tr").remove()
    num_wifiap = 0
    const table = document.getElementById("sta_ssid")
    items.forEach( item => {
		let row = table.insertRow()
		let bssid = row.insertCell(0)
		bssid.innerHTML = item.BSSID
		let ssid = row.insertCell(1)
		ssid.innerHTML = item.SSID
		let rate = row.insertCell(2)
		rate.innerHTML = item.RATE
		let signal = row.insertCell(3)
		signal.innerHTML = item.SIGNAL
		let Security = row.insertCell(4)
		Security.innerHTML = item.SECURITY
		let button_connect = row.insertCell(5)
		button_connect.innerHTML = '<button id="wifiap_'+num_wifiap+'" class="btn btn-primary connect_wifi" onclick="connect_to_wifi('+num_wifiap+')">Connect</button>'
    		num_wifiap = num_wifiap + 1
	})
}

function get_WiFi_Status(){
	$.get("/api/v1/network/wifi_getStatus", function (res, status){ //send data to the server via HTTP POST
		//console.log(res)
		if(res.success == true){	
			wifi_status = res.data
			// console.log("wifi status : "+ wifi_status)
			document.getElementById("wifi_status").innerHTML= wifi_status
			if(wifi_status == 'disabled'){
				document.getElementById("client-view").hidden= true
				document.getElementById("client-view2").hidden= true
			}
			else if(wifi_status == 'enabled'){
				document.getElementById("client-view").hidden= false
				document.getElementById("client-view2").hidden= false
			}
		}
	},"json") //server response shuld be in JSON encoded format
}

function scan_WiFi_AccessPoint(){
	wifi_ap_list = {}	
	$.get("/api/v1/network/wifi_scan", function (msg){ //send data to the server via HTTP POST
		if(msg.success == true){	
			// console.log("scan wifi success")
			wifi_ap_list = msg.data
			loadTableData(msg.data)
		}
	},"json") //server response shuld be in JSON encoded format
}

function disconnect_wifi(){
	$.post("/api/v1/network/wifi_disconnect", function (msg, status){ //send data to the server via HTTP POST
		if(msg.success == true){ //if server responds ok
			document.getElementById("client-view").hidden= true
			document.getElementById("client-view2").hidden= false
			alert("Successfully disconnected from network")
		}else{
			alert("request to disconnect failed!")
		}
	},"json") //server response shuld be in JSON encoded format
}

function gpio_updateCurrentStatus(gpio_status){
	/* Updates the page GPIO status*/
	//console.log(gpio_status)
	for (next_pin in gpio_status.gpio){ //iterate through all GPIO
		if(gpio_status.gpio[next_pin]){ //if state is ON (or HIGH)
			$("#" + next_pin).attr("class","btn btn-block btn-success").val(next_pin + ":ON") //changes label and color
		}
		else{ //if state is OFF (or LOW)
			$("#" + next_pin).attr("class","btn btn-block btn-default").val(next_pin + ":OFF") //changes label and color
		}
	}
}

// Function to check and update bridge information and status
function get_Eth_Bridge() {
    $.get("/api/v1/network/eth_brstatus", function (res, status) { // Send data to the server via HTTP GET
        console.log("get_Eth_Bridge")
		console.log(res)
		// Check if the server response is successful
        if (res.success === true && res.bridge.bridgeName === "br0") {
			const bridgeStatus = res.bridge.status;  // Get bridge status from response

			// If bridge is active, hide eth1 and eth2 configurations
			if (bridgeStatus === 'UP') {
				document.getElementById('eth1-config').style.display = 'none';
				document.getElementById('eth2-config').style.display = 'none';
			} else {
				document.getElementById('eth1-config').style.display = 'block';
				document.getElementById('eth2-config').style.display = 'block';
			}
            // Update the bridge status
            document.getElementById('br0_status').innerText = bridgeStatus === 'UP' ? 'Enabled' : 'Disabled';

            document.getElementById("br0_ipv4").innerHTML = res.bridge.ipAddress || '-';
            document.getElementById("br0_subnet").innerHTML = res.bridge.subnet || '-';
            document.getElementById("br0_mac").innerHTML = res.bridge.macAddress || '-';
        } else {
            console.error("Failed to fetch bridge status or data");
			// Update the bridge status
            document.getElementById('br0_status').innerText = 'Disabled';

            document.getElementById("br0_ipv4").innerHTML = '-';
            document.getElementById("br0_subnet").innerHTML = '-';
            document.getElementById("br0_mac").innerHTML = '-';

			document.getElementById('eth1-config').style.display = 'block';
			document.getElementById('eth2-config').style.display = 'block';
        }
    }, "json"); // Server response should be in JSON encoded format
}

function get_Eth_IP(){
	$.get("/api/v1/network/eth_getIP", function (res, status){ //send data to the server via HTTP POST
		//console.log(res)
		if(res.success == true){ //if server responds ok
			// console.log(res.data)
			document.getElementById("eth1_ipv4").innerHTML = res.data.ip.eth0
			document.getElementById("eth2_ipv4").innerHTML = res.data.ip.eth1
			document.getElementById("eth1_subnet").innerHTML = res.data.subnet.eth0
			document.getElementById("eth2_subnet").innerHTML = res.data.subnet.eth1

			net.eth1.ip = res.data.ip.eth0
			net.eth1.subnet =  res.data.subnet.eth0
			net.eth2.ip = res.data.ip.eth1
			net.eth2.subnet =  res.data.subnet.eth1
		}
	},"json") //server response shuld be in JSON encoded format
}

function get_Eth_MacAddr(){
	$.get("/api/v1/network/eth_getMacAddr", function (res, status){ //send data to the server via HTTP POST
		// console.log(res)
		if(res.success == true){ //if server responds ok
			// console.log(res.data)
			document.getElementById("eth1_mac").innerHTML = res.data.mac_addr[0]
			document.getElementById("eth2_mac").innerHTML = res.data.mac_addr[1]

			net.eth1.mac_addr = res.data.mac_addr[0]
			net.eth2.mac_addr = res.data.mac_addr[1]
		}
	},"json") //server response shuld be in JSON encoded format
}

// Function to validate an IP address
function ValidateIPaddress(ipaddress) {
    const regex = /^(25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)\.(25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)\.(25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)\.(25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)$/;
    if (regex.test(ipaddress)) {
        return true;
    }
    alert("You have entered an invalid IP address!");
    return false;
}

// Function to validate a subnet mask
function ValidateSubnetMask(subnetmask) {
    const regex = /^(25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)\.(25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)\.(25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)\.(25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)$/;
    if (regex.test(subnetmask)) {
        return true;
    }
    alert("You have entered an invalid Subnet mask!");
    return false;
}

// Function to check if two IP addresses are on the same network
function isSameNetwork(ip1, ip2, subnet) {
    const ip1Parts = ip1.split('.').map(Number);
    const ip2Parts = ip2.split('.').map(Number);
    const subnetParts = subnet.split('.').map(Number);

    // Perform a bitwise AND between the IP address and subnet mask
    for (let i = 0; i < 4; i++) {
        if ((ip1Parts[i] & subnetParts[i]) !== (ip2Parts[i] & subnetParts[i])) {
            return false;  // The IP addresses are on different networks
        }
    }
    return true;  // The IP addresses are on the same network
}

// Function to set the IP address for eth1 or eth2
function set_eth_ip() {
    const id = $(this).attr("id");
    let eth, ip, subnet;

    if (id === ID_SET_ETH1) {
        console.log("Set IP Address eth1");
        eth = "ethernet 1";
        ip = document.getElementById("new_eth1_ip").value;
        subnet = document.getElementById("new_eth1_subnet").value;

        // Check if the IP address matches that of eth2
        if (ip === net.eth2.ip) {
            alert("Can't set Ethernet1's IP Address to the same value as Ethernet2's IP Address!");
            return;
        }

        // Check if the new IP address is in the same network as eth2's IP address
        if (isSameNetwork(ip, net.eth2.ip, subnet)) {
            alert("Can't set Ethernet1's IP Address to the same network as Ethernet2's IP Address!");
            return;
        }
    } else if (id === ID_SET_ETH2) {
        console.log("Set IP Address eth2");
        eth = "ethernet 2";
        ip = document.getElementById("new_eth2_ip").value;
        subnet = document.getElementById("new_eth2_subnet").value;

        // Check if the IP address matches that of eth1
        if (ip === net.eth1.ip) {
            alert("Can't set Ethernet2's IP Address to the same value as Ethernet1's IP Address!");
            return;
        }

        // Check if the new IP address is in the same network as eth1's IP address
        if (isSameNetwork(ip, net.eth1.ip, subnet)) {
            alert("Can't set Ethernet2's IP Address to the same network as Ethernet1's IP Address!");
            return;
        }
    }

    // Confirm the user's action
    const usr_confirm = confirm("Set IP Address of " + eth + " to " + ip + " and Subnet Mask to " + subnet + "?");
    if (usr_confirm) {
        // Check the format of the IP and subnet mask
        if (!ValidateIPaddress(ip)) {
            return;
        }
        if (!ValidateSubnetMask(subnet)) {
            return;
        }

        // Send the new IP and subnet information to the server
        $.post("/api/v1/network/eth_setIP", { eth: eth, ip: ip, subnet: subnet }, function (msg) {
            if (msg.success === true) {
                console.log("Change Ethernet IP Address success");
                get_Eth_IP();
                get_Eth_MacAddr();
                alert("Successfully set IP address for " + eth);
				alert("Please refresh the webssever !")
            } else {
                console.log("Error msg:");
                console.log(msg.data);
                alert("Failed to set Ethernet IP address: " + msg.data.error);
            }
        }, "json");
    }
}

function enable_eth_bridge(){
	ip = document.getElementById("new_br0_ip").value;
	subnet = document.getElementById("new_br0_subnet").value;

	// Check if the IP or subnet is empty
    if (!ip || !subnet) {
        alert("Please enter both IP address and subnet mask.");
        return;
    }

	// Check if the IP address matches that of eth2
	if (ip === net.eth1.ip) {
		alert("Can't set IP Address to the same value as Ethernet1's IP Address!");
		return;
	}

	// Check if the new IP address is in the same network as eth1's IP address
	if (isSameNetwork(ip, net.eth1.ip, subnet)) {
		alert("Can't set IP Address to the same network as Ethernet1's IP Address!");
		return;
	}

	// Check if the IP address matches that of eth2
	if (ip === net.eth2.ip) {
		alert("Can't set IP Address to the same value as Ethernet2's IP Address!");
		return;
	}

	// Check if the new IP address is in the same network as eth1's IP address
	if (isSameNetwork(ip, net.eth2.ip, subnet)) {
		alert("Can't set IP Address to the same network as Ethernet2's IP Address!");
		return;
	}

	// Check if the IP address matches that of eth3
	if (ip === eth3_ip) {
		alert("Can't set IP Address to the same value as Ethernet3's IP Address!");
		return;
	}

	// Check if the new IP address is in the same network as eth1's IP address
	if (isSameNetwork(ip, eth3_ip, subnet)) {
		alert("Can't set IP Address to the same network as Ethernet3's IP Address!");
		return;
	}

	// Confirm the user's action
    const usr_confirm = confirm("Set IP Address of Eth Bridge to " + ip + " and Subnet Mask to " + subnet + "?");
	if (usr_confirm) {
        // Check the format of the IP and subnet mask
        if (!ValidateIPaddress(ip)) {
            return;
        }
        if (!ValidateSubnetMask(subnet)) {
            return;
        }
		console.log("enable_eth_bridge")
        // Send the new IP and subnet information to the server
        $.post("/api/v1/network/eth_en_bridge", { ip: ip, subnet: subnet }, function (msg) {
            if (msg.success === true) {
                console.log("Enabled Eth Bridge success");
                get_Eth_Bridge();
                alert("Successfully set IP address for Eth Bridge. Please restart the device !");
            } else {
                console.log("Error msg:");
                console.log(msg.data);
                alert("Failed to enable Eth Bridge: " + msg.data.error);
            }
        }, "json");
    }
}

function disable_eth_bridge() {
	const usr_confirm = confirm("Disable the Eth Bridge?");
	if (usr_confirm) {
		const bridgeStatus = document.getElementById('br0_status').innerText; // Get bridge status
		const bridge_ipaddr = document.getElementById("br0_ipv4").innerHTML;   // Get bridge IP address
		const bridge_subnet = document.getElementById("br0_subnet").innerHTML; // Get bridge subnet
		const bridge_mac = document.getElementById("br0_mac").innerHTML;       // Get bridge MAC address

		// Check if the bridge is not disabled and has valid IP, subnet, and MAC
		if (bridgeStatus !== 'Disabled' && bridge_ipaddr !== '-' && bridge_subnet !== '-' && bridge_mac !== '-') {
			// Send a request to disable the bridge
			$.post("/api/v1/network/eth_disable_bridge", {}, function (msg) {
				if (msg.success === true) {
					console.log("Bridge 'br0' disabled successfully");
					// Call a function to refresh the bridge status after disabling
					get_Eth_Bridge();
					alert("Successfully disabled the bridge.");
				} else {
					console.log("Error:", msg.data);
					alert("Failed to disable the bridge: " + msg.data.error);
				}
			}, "json");
		} else {
			alert("The bridge is already disabled or has invalid information.");
		}
	}
}

function softshutdown() {
    const usr_confirm = confirm("Soft Shutdown the PLC?");
	if (usr_confirm) {
		$.post("/api/v1/system/softshutdown", {}, function (res) {
			alert(res.message);
		}, "json");
	}
}

function restartplc() {
    const usr_confirm = confirm("Restart the PLC?");
	if (usr_confirm) {
		$.post("/api/v1/system/restartplc", {}, function (res) {
			alert(res.message);
		}, "json");
	}
}

function get_latest_webserver_version(){
	$.get("/api/v1/system/check_latest_version_webserver", function (res, status){ //send data to the server via HTTP POST
		// console.log(res)
		if(res.success == true){ //if server responds ok
			// console.log(res.data)
			document.getElementById("webserver_latest_version").innerHTML = res.data
		}
	},"json") //server response shuld be in JSON encoded format
}

function startCountdown() {
  document.getElementById('countdown').innerText = countdown;

  timerCountdown = setInterval(() => {
    if (countdown > 0) {
      countdown--;
      document.getElementById('countdown').innerText = countdown;
    } else if (!isScanning) {
      clearInterval(timerCountdown); // pause countdown
      getDeviceScanner(); // scan and wait for result
    }
  }, timerInterval);
}

async function getDeviceScanner() {
  isScanning = true;
  const deviceList = document.getElementById('deviceList');
  deviceList.innerHTML = '<div class="col-sm-12"><span>Scanning...</span></div>';

  try {
    const response = await fetch("/api/v1/scanner/scan_iodevice");
    const res = await response.json();

    deviceList.innerHTML = '';

    if (res.success === true) {
	  console.log(res)
      if (!Array.isArray(res.data) || res.data.length === 0) {
        deviceList.innerHTML = `
          <div class="col-sm-12"><span>No IO Coupler found.</span></div>
        `;
      } else {
        res.data.forEach(device => {
          const div = document.createElement('div');
          div.className = 'col-sm-12';
          div.innerHTML = `<strong>${device.name}</strong> - ${device.ip} - Port ${device.tcpPort}`;
          deviceList.appendChild(div);
        });
      }
    } else {
      deviceList.innerHTML = `
        <div class="col-sm-12"><span>Error retrieving device list.</span></div>
      `;
    }
  } catch (err) {
    deviceList.innerHTML = `
      <div class="col-sm-12"><span>Scan failed: ${err.message}</span></div>
    `;
  } finally {
    isScanning = false;
    countdown = 10;
    document.getElementById('countdown').innerText = countdown;
    startCountdown(); // restart countdown after scan
  }
}