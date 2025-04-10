#!/bin/bash

# Include another bash file
source ./bridge_eth.sh

disable_bridging br0 eth0 eth1
