"use strict";

const { StatusCodes } = require("http-status-codes")
var fs = require('fs') //module to handle the file system
const gpiox = require("@iiot2k/gpiox");//https://github.com/iiot2k/gpiox/blob/main/API.md

/*Gespant-Rpi-CM5*/
//Input
var MODE_PRG = 8 //GPIO8
var RST_CONFIG = 9 //GPIO9

//Output
var LedSys = 25 //GPIO25
var En_USB_Host = 5 //  GPIO5
var En_USB_Hub = 4 //GPIO4
var En_RS485_RIO = 6 //GPIO6
var En_RS485_Ext = 7 //GPIO7
var En_ETH2 = 2 //GPIO2
var En_ETH3 = 3 //GPIO3

/* Move init output pin to config.txt */
/**
 * init_gpio(pin, mode, setval)
 * The setval parameter sets the debounce time in us for inputs,
 * and can set to 0 for disable debounce.
 * For outputs setval parameter sets initial state (0/1) of true/false
 */
function init_gpio() {
    //INPUT
    gpiox.init_gpio(MODE_PRG, gpiox.GPIO_MODE_INPUT_PULLDOWN, 100);
    gpiox.init_gpio(RST_CONFIG, gpiox.GPIO_MODE_INPUT_PULLDOWN, 100);
    //OUTPUT
    // gpiox.init_gpio(LedSys, gpiox.GPIO_MODE_OUTPUT, 0);
    // gpiox.init_gpio(En_USB_Hub, gpiox.GPIO_MODE_OUTPUT, 1);
    // gpiox.init_gpio(En_RS485_Ext, gpiox.GPIO_MODE_OUTPUT, 1);
    // gpiox.init_gpio(En_RS485_RIO, gpiox.GPIO_MODE_OUTPUT, 1);
    // gpiox.init_gpio(En_ETH2, gpiox.GPIO_MODE_OUTPUT, 1);
}

function rdGPIO(pin) {
    return gpiox.get_gpio(pin)
}            

function wrGPIO(pin, value){
    gpiox.set_gpio(pin, value)
}

function chk_init_shutdown(){
    //return gpiox.get_gpio(In_Shutdown)
}

function chk_resetCfg(){
    return gpiox.get_gpio(RST_CONFIG)
}

function chk_act_plcprg(){
    return gpiox.get_gpio(MODE_PRG)
}

function read_gpio(){

}

module.exports = {
    init_gpio,
    read_gpio,
    chk_init_shutdown,
    chk_resetCfg,
    chk_act_plcprg,
}