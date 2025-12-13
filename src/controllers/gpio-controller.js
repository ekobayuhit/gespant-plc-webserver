"use strict";

const { StatusCodes } = require("http-status-codes")
var fs = require('fs') //module to handle the file system
const gpiox = require("@iiot2k/gpiox");//https://github.com/iiot2k/gpiox/blob/main/API.md

/*Gespant-Rpi-CM5*/
//Input
var MODE_PRG = 8        //GPIO8 detect run and stop plc program
var RST_CONFIG = 9      //GPIO9 reset network to default
var In_Shutdown = 2     //GPIO2 detecting power failure

//Output
var EN_USB_ETH3 = 3         //GPIO3 enable signal for eth3
var EN_USB_RIO_CAN = 6      //GPIO6 enable signal for RIO-CAN
var EN_USB_RS485_EXT = 7    //GPIO6 enable signal for External RS485
var EN_USB_HOST = 10        //GPIO10 enable signal for USB Host

//LED Indicator
var Led23 = 23 //GPIO23 indicator for plc error
// var LedSys = 24 //GPIO24 indicator for plc program running but current uses in codesys event program

var ledInfoTimer = null;
var ledInfoState = false;

/* Move init output pin to config.txt */
/**
 * init_gpio(pin, mode, setval)
 * The setval parameter sets the debounce time in us for inputs,
 * and can set to 0 for disable debounce.
 * For outputs setval parameter sets initial state (0/1) of true/false
 */
function init_gpio() {
    //INPUT
    //gpiox.init_gpio(MODE_PRG, gpiox.GPIO_MODE_INPUT_PULLDOWN, 100);
    //gpiox.init_gpio(RST_CONFIG, gpiox.GPIO_MODE_INPUT_PULLDOWN, 100);
    gpiox.init_gpio(In_Shutdown, gpiox.GPIO_MODE_INPUT_PULLUP, 100);
    gpiox.init_gpio(MODE_PRG, gpiox.GPIO_MODE_INPUT_PULLUP, 100);
    gpiox.init_gpio(RST_CONFIG, gpiox.GPIO_MODE_INPUT_PULLUP, 100);
    //OUTPUT
    gpiox.init_gpio(EN_USB_ETH3, gpiox.GPIO_MODE_OUTPUT, 1);
    gpiox.init_gpio(EN_USB_HOST, gpiox.GPIO_MODE_OUTPUT, 1);
    gpiox.init_gpio(EN_USB_RIO_CAN, gpiox.GPIO_MODE_OUTPUT, 1);
    gpiox.init_gpio(Led23, gpiox.GPIO_MODE_OUTPUT, 1);
    // gpiox.init_gpio(LedSys, gpiox.GPIO_MODE_OUTPUT, 0);
}

function rdGPIO(pin) {
    return gpiox.get_gpio(pin)
}            

function wrGPIO(pin, value){
    gpiox.set_gpio(pin, value)
}

function chk_init_shutdown(){
    return gpiox.get_gpio(In_Shutdown)
}

function chk_resetCfg(){
    return gpiox.get_gpio(RST_CONFIG)
}

function chk_act_plcprg(){
    return gpiox.get_gpio(MODE_PRG)
}

function led_info(mode) {
    // Clear any existing blinking timer
    if (ledInfoTimer) {
        clearInterval(ledInfoTimer);
        ledInfoTimer = null;
    }

    if (mode === "on") {
        wrGPIO(Led23, 0);
    } else if (mode === "off") {
        wrGPIO(Led23, 1);
    } else if (mode === "normal") {
        // Slow blink: 1s ON / 1s OFF
        ledInfoTimer = setInterval(() => {
            ledInfoState = !ledInfoState;
            wrGPIO(Led23, ledInfoState ? 0 : 1);
        }, 1000);
    } else if (mode === "reset_network") {
        // Slow blink: 100ms ON / OFF
        ledInfoTimer = setInterval(() => {
            ledInfoState = !ledInfoState;
            wrGPIO(Led23, ledInfoState ? 0 : 1);
        }, 100);
    } else if (mode === "error") {
        // Fast blink: 200ms ON / 200ms OFF
        ledInfoTimer = setInterval(() => {
            ledInfoState = !ledInfoState;
            wrGPIO(Led23, ledInfoState ? 0 : 1);
        }, 200);
    } else {
        console.error("LedInfo: unknown mode", mode);
    }
}

module.exports = {
    init_gpio,
    chk_init_shutdown,
    chk_resetCfg,
    chk_act_plcprg,
    led_info
}