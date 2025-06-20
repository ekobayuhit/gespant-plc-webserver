const express = require("express")

const { SystemInfoController, ProgramController, GPIOController, NetworkController, DeviceScanner } = require("../../controllers")

const router = express.Router()

/**
 * GPIO
 */
router.get("/gpio/read_gpio", GPIOController.read_gpio)

/**
 * System Info
 */
router.get("/system/device", SystemInfoController.info_device)
router.get("/system/system_parameter", SystemInfoController.info_system_parameter)
router.get("/system/webserver_version", SystemInfoController.get_webserver_version)
router.get("/system/getwebserver_upgrade_status", SystemInfoController.get_webserver_upgrade_status)
router.post("/system/act_webserver_upgrade", SystemInfoController.act_webserver_upgrade)
router.get("/system/check_latest_version_webserver", SystemInfoController.check_latest_version_webserver)
router.post("/system/setdeviceSN", SystemInfoController.set_deviceSN)
router.post("/system/act_webserver_upgrade", SystemInfoController.download_latest_webserver)
router.post("/system/softshutdown", SystemInfoController.softshutdown)
router.post("/system/restartplc", SystemInfoController.restartplc)

/**
 * Program
 */
router.post("/program_status", ProgramController.get_program_status)
router.post("/program_action", ProgramController.act_program)
router.post("/program_confirm_pass", ProgramController.confirm_pass)

/**
 * Network
 */
router.get("/network/wifi_getStatus", NetworkController.wifi_get_status)
router.get("/network/wifi_scan", NetworkController.wifi_scan)
router.get("/network/wifi_getIP", NetworkController.wifi_get_ip)
router.post("/network/wifi_connect", NetworkController.wifi_connect)
router.post("/network/wifi_disconnect", NetworkController.wifi_disconnect)
router.post("/network/wifi_disable", NetworkController.wifi_disable)
router.post("/network/wifi_enable", NetworkController.wifi_enable)

router.post("/network/eth_setIP", NetworkController.eth_set_ip)
router.get("/network/eth_getIP", NetworkController.eth_get_ip)
router.get("/network/eth_getMacAddr", NetworkController.eth_get_macaddr)
router.get("/network/eth_brstatus", NetworkController.eth_get_bridge_status)
router.post("/network/eth_en_bridge", NetworkController.eth_enable_bridge)
router.post("/network/eth_disable_bridge", NetworkController.eth_disable_bridge)

/**
 * Device Scanner
 */
router.get("/scanner/scan_iodevice", DeviceScanner.scanNetwork)

module.exports = router