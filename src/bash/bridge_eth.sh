#!/bin/bash
# chmod +x bridge_eth.sh
# sed -i 's/\r//' bridge_eth.sh

# Function to enable bridging between two interfaces with dynamic input
enable_bridging() {
    echo "Enabling bridging..."
    # Get the bridge name, interfaces, IP address, and gateway from input arguments
    local bridge_name=$1
    local eth0=$2
    local eth1=$3
    local ip_address=$4
    local gateway=$5

    # Check if all required arguments are provided
    if [[ -z "$bridge_name" || -z "$eth0" || -z "$eth1" || -z "$ip_address" || -z "$gateway" ]]; then
        echo "Error: Missing required arguments. Usage: enable_bridging <bridge_name> <eth0> <eth1> <ip_address> <gateway>"
        return 1
    fi

    # Check if bridge-utils is installed
    if ! command -v brctl &> /dev/null; then
        echo "brctl command not found. Please install bridge-utils."
        return 1
    fi

    # Check for IP conflicts between the bridge and interfaces
    local eth0_ip=$(ip addr show $eth0 | grep inet | awk '{print $2}' | cut -d/ -f1)
    local eth1_ip=$(ip addr show $eth1 | grep inet | awk '{print $2}' | cut -d/ -f1)
    if [[ "$ip_address" == "$eth0_ip" || "$ip_address" == "$eth1_ip" ]]; then
        echo "Error: The IP address $ip_address conflicts with the IP address of either $eth0 or $eth1."
        return 1
    fi

    # Create the bridge if it doesn't already exist
    if ! brctl show | grep -q "$bridge_name"; then
        echo "Creating bridge $bridge_name..."
        sudo brctl addbr $bridge_name
    fi

    # Add eth0 and eth1 to the bridge if not already added
    if ! brctl show $bridge_name | grep -q "$eth0"; then
        echo "Adding $eth0 to the bridge..."
        sudo brctl addif $bridge_name $eth0
    fi
    if ! brctl show $bridge_name | grep -q "$eth1"; then
        echo "Adding $eth1 to the bridge..."
        sudo brctl addif $bridge_name $eth1
    fi

    # Bring up the interfaces and the bridge
    echo "Bringing up $eth0, $eth1, and $bridge_name..."
    sudo ip link set $eth0 up
    sudo ip link set $eth1 up
    sudo ip link set $bridge_name up

    # Assign IP to the bridge interface
    echo "Assigning IP address $ip_address to $bridge_name..."
    sudo ip addr add $ip_address dev $bridge_name

    # Flush routes on eth0 and eth1 to avoid network disruption
    echo "Flushing existing routes on $eth0 and $eth1..."
    sudo ip route flush dev $eth0
    sudo ip route flush dev $eth1

    # Set the default gateway
    echo "Setting gateway to $gateway..."
    sudo ip route add default via $gateway

    # Save the bridge configuration to /etc/network/interfaces to persist after reboot
    echo "Saving the bridge configuration to /etc/network/interfaces for persistence..."

    # Check if the bridge configuration already exists in /etc/network/interfaces
    if ! grep -q "iface $bridge_name inet static" /etc/network/interfaces; then
        # If the bridge configuration doesn't exist, append it
        echo "auto $bridge_name" | sudo tee -a /etc/network/interfaces
        echo "iface $bridge_name inet static" | sudo tee -a /etc/network/interfaces
        echo "    address $ip_address" | sudo tee -a /etc/network/interfaces
        echo "    gateway $gateway" | sudo tee -a /etc/network/interfaces
        echo "    bridge_ports $eth0 $eth1" | sudo tee -a /etc/network/interfaces
        echo "    bridge_fd 0" | sudo tee -a /etc/network/interfaces
        echo "    bridge_stp off" | sudo tee -a /etc/network/interfaces
    else
        # If the configuration exists, check if it needs updating
        if ! grep -q "address $ip_address" /etc/network/interfaces || ! grep -q "gateway $gateway" /etc/network/interfaces; then
            echo "Updating bridge configuration in /etc/network/interfaces..."
            sudo sed -i "/iface $bridge_name inet static/,+5d" /etc/network/interfaces
            echo "auto $bridge_name" | sudo tee -a /etc/network/interfaces
            echo "iface $bridge_name inet static" | sudo tee -a /etc/network/interfaces
            echo "    address $ip_address" | sudo tee -a /etc/network/interfaces
            echo "    gateway $gateway" | sudo tee -a /etc/network/interfaces
            echo "    bridge_ports $eth0 $eth1" | sudo tee -a /etc/network/interfaces
            echo "    bridge_fd 0" | sudo tee -a /etc/network/interfaces
            echo "    bridge_stp off" | sudo tee -a /etc/network/interfaces
        fi
    fi

    # Verify the bridge and interfaces
    echo "Bridge setup complete. Current bridge configuration:"
    brctl show
    ip addr show $bridge_name
    ip route show
}

# Function to disable bridging between two interfaces with dynamic input
disable_bridging() {
    echo "Disabling bridging..."
    # Get the bridge name and interfaces from input arguments
    local bridge_name=$1
    local eth0=$2
    local eth1=$3

    # Check if all required arguments are provided
    if [[ -z "$bridge_name" || -z "$eth0" || -z "$eth1" ]]; then
        echo "Error: Missing required arguments. Usage: disable_bridging <bridge_name> <eth0> <eth1>"
        return 1
    fi

    # Remove the IP address from the bridge
    echo "Removing IP address from $bridge_name..."
    sudo ip addr del $(ip addr show $bridge_name | grep inet | awk '{print $2}') dev $bridge_name

    # Bring down the bridge and interfaces
    echo "Bringing down $bridge_name, $eth0, and $eth1..."
    sudo ip link set $bridge_name down
    sudo ip link set $eth0 down
    sudo ip link set $eth1 down

    # Remove eth0 and eth1 from the bridge
    echo "Removing $eth0 and $eth1 from the bridge..."
    sudo brctl delif $bridge_name $eth0
    sudo brctl delif $bridge_name $eth1

    # Delete the bridge
    echo "Deleting bridge $bridge_name..."
    sudo brctl delbr $bridge_name

    # Recover the Ethernet network for eth0 and eth1
    echo "Recovering network for $eth0 and $eth1..."
    sudo ip link set $eth0 up
    sudo ip link set $eth1 up

    # Remove the bridge configuration from /etc/network/interfaces
    echo "Removing bridge configuration from /etc/network/interfaces..."
    sudo sed -i "/auto $bridge_name/,+7d" /etc/network/interfaces

    # Verify the bridge has been removed and interfaces are up
    echo "Bridge removed and interfaces restored. Current configuration:"
    brctl show
    ip addr show
    ip route show
}

# Main script logic to call the specific function
if [ "$1" == "enable_bridging" ]; then
    enable_bridging "$2" "$3" "$4" "$5" "$6"
elif [ "$1" == "disable_bridging" ]; then
    disable_bridging "$2" "$3" "$4"
else
    echo "Invalid command"
fi