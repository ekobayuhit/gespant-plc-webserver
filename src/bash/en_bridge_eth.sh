#!/bin/bash
#sudo brctl show

# Include another bash file (bridge_eth.sh)
source ./bridge_eth.sh  # Ensure bridge_eth.sh is in the same directory

# Call the enable_bridging function with the necessary arguments
enable_bridging br0 eth0 eth1 192.168.1.1/24 192.168.1.1