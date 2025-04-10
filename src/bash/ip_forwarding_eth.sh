#!/bin/bash
# chmod +x ip_forwarding_eth.sh
# sed -i 's/\r//' ip_forwarding_eth.sh

# Declare global variables at the top of the script
bridge_interface="br0"
eth2_interface="eth2"

# Function to enable IP forwarding
enable_ip_forwarding() {
    echo "Enabling IP forwarding..."
    # Temporarily enable IP forwarding for IPv4
    sudo sysctl -w net.ipv4.ip_forward=1

    # Permanently enable IP forwarding (across reboots)
    echo "net.ipv4.ip_forward = 1" | sudo tee -a /etc/sysctl.conf
    sudo sysctl -p
}

# Function to set up NAT (masquerading) for traffic forwarding
set_up_nat() {
    echo "Setting up NAT (masquerading) for traffic between $bridge_interface and $eth2_interface..."
    sudo iptables -t nat -A POSTROUTING -o $eth2_interface -j MASQUERADE
    sudo iptables -t nat -A POSTROUTING -o $bridge_interface -j MASQUERADE

    # Save the iptables rule to make it persistent across reboots
    sudo iptables-save > /etc/iptables/rules.v4
}

# Function to check if IP forwarding is enabled
check_ip_forwarding() {
    ip_forwarding_status=$(cat /proc/sys/net/ipv4/ip_forward)
    if [ "$ip_forwarding_status" -eq 1 ]; then
        echo "IP forwarding is already enabled."
    else
        echo "IP forwarding is not enabled. Enabling now..."
        enable_ip_forwarding
    fi
}

# Function to get the IP address of an interface
get_ip_address() {
    local interface=$1
    ip addr show $interface | grep 'inet ' | awk '{print $2}' | cut -d/ -f1
}

# Function to add routing between eth2 and br0 (bidirectional)
add_routing() {
    # Get the IP address of eth2
    local eth2_ip=$(get_ip_address $eth2_interface)

    # Get the IP address of br0
    local bridge_ip=$(get_ip_address $bridge_interface)

    # Check if we got valid IP addresses
    if [ -z "$eth2_ip" ]; then
        echo "Error: No IP address found for $eth2_interface."
        return 1
    fi

    if [ -z "$bridge_ip" ]; then
        echo "Error: No IP address found for $bridge_interface."
        return 1
    fi

    echo "Adding routing between $eth2_ip and $bridge_ip..."

    # Check if routes are already present and add routes if necessary
    echo "Adding routes between eth2 and br0..."
    if ! ip route show | grep -q "$bridge_ip"; then
        echo "Adding route for $bridge_ip from $eth2_ip..."
        sudo ip route add $bridge_ip via $eth2_ip dev eth2
    else
        echo "Route for $bridge_ip already exists."
    fi

    # Add reverse route for traffic from br0 to eth2
    if ! ip route show | grep -q "$eth2_ip"; then
        echo "Adding route for $eth2_ip from $bridge_ip..."
        sudo ip route add $eth2_ip via $bridge_ip dev br0
    else
        echo "Route for $eth2_ip already exists."
    fi
}

# Function to verify the bridge and interface configurations
verify_configuration() {
    echo "Verifying bridge and interface configurations..."
    brctl show
    ip addr show $bridge_interface
    ip addr show $eth2_interface
    ip route show
}

# Main function to set up everything
enable_ip_forwarding_main() {
    # Enable IP forwarding
    check_ip_forwarding

    # Set up NAT for bidirectional traffic
    set_up_nat

    # Add routing for bidirectional forwarding
    add_routing

    # Verify the configuration
    verify_configuration

    echo "Bidirectional forwarding setup complete."
}

# Function to disable IP forwarding
disable_ip_forwarding() {
    echo "Disabling IP forwarding..."
    # Disable IP forwarding for IPv4
    sudo sysctl -w net.ipv4.ip_forward=0

    # Permanently disable IP forwarding (across reboots)
    echo "net.ipv4.ip_forward = 0" | sudo tee -a /etc/sysctl.conf
    sudo sysctl -p
}

# Function to remove NAT (masquerading) rules for traffic forwarding
remove_nat() {
    echo "Removing NAT (masquerading) rules for traffic between $bridge_interface and $eth2_interface..."
    sudo iptables -t nat -D POSTROUTING -o $eth2_interface -j MASQUERADE
    sudo iptables -t nat -D POSTROUTING -o $bridge_interface -j MASQUERADE

    # Save the iptables changes to make them persistent across reboots
    sudo iptables-save > /etc/iptables/rules.v4
}

# Function to remove routing between eth2 and br0
remove_routing() {
    # Get the IP address of eth2
    local eth2_ip=$(get_ip_address $eth2_interface)

    # Get the IP address of br0
    local bridge_ip=$(get_ip_address $bridge_interface)

    # Check if we got valid IP addresses
    if [ -z "$eth2_ip" ]; then
        echo "Error: No IP address found for $eth2_interface."
        return 1
    fi

    if [ -z "$bridge_ip" ]; then
        echo "Error: No IP address found for $bridge_interface."
        return 1
    fi

    echo "Removing routes between $bridge_ip and $eth2_ip..."

    # Remove route from eth2 to br0
    if ip route show | grep -q "$bridge_ip"; then
        sudo ip route del $bridge_ip via $eth2_ip dev eth2
        echo "Removed route for $bridge_ip."
    else
        echo "No route for $bridge_ip found."
    fi

    # Remove route from br0 to eth2
    if ip route show | grep -q "$eth2_ip"; then
        sudo ip route del $eth2_ip via $bridge_ip dev br0
        echo "Removed route for $eth2_ip."
    else
        echo "No route for $eth2_ip found."
    fi
}

# Main function to disable forwarding
disable_ip_forwarding_main() {
    # Disable IP forwarding
    disable_ip_forwarding

    # Remove NAT for bidirectional traffic
    remove_nat

    # Remove routing for eth2 and br0
    remove_routing

    # Verify the configuration
    verify_configuration

    echo "Forwarding has been disabled."
}

# Run the main setup or disable function based on command-line argument
if [ "$1" == "enable_ip_forwarding" ]; then
    enable_ip_forwarding_main
elif [ "$1" == "disable_ip_forwarding" ]; then
    disable_ip_forwarding_main
else
    echo "Invalid command"
fi