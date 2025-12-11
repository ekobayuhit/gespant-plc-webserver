#!/bin/bash
# setup_eth_udevrules.sh
# Set persistent Ethernet interface names using device path (KERNELS), not MAC address.
# Works across different devices with the same hardware layout.

set -e

UDEV_RULES_FILE="/etc/udev/rules.d/70-persistent-net.rules"

echo ">>> Detecting current network interfaces..."
INTERFACES=($(ls /sys/class/net | grep -v lo))
echo ">>> Found interfaces: ${INTERFACES[*]}"
echo

# Function to extract KERNELS path
get_kernel_path() {
    local iface=$1
    udevadm info -a -p /sys/class/net/$iface | grep -m 1 "KERNELS" | awk -F'==' '{print $2}' | tr -d '"'
}

# Detect and classify interfaces
ETH0_IFACE="eth0"
ETH1_IFACE="eth1"
ETH2_IFACE="eth2"

# Get KERNELS values for each interface
ETH0_KERNELS=$(get_kernel_path $ETH0_IFACE)
ETH1_KERNELS=$(get_kernel_path $ETH1_IFACE)
ETH2_KERNELS=$(get_kernel_path $ETH2_IFACE)

if [[ -z "$ETH0_KERNELS" || -z "$ETH1_KERNELS" || -z "$ETH2_KERNELS" ]]; then
    echo "Error: Failed to detect all interface paths."
    exit 1
fi

echo ">>> Detected device paths:"
echo "    $ETH0_IFACE -> $ETH0_KERNELS"
echo "    $ETH1_IFACE -> $ETH1_KERNELS"
echo "    $ETH2_IFACE -> $ETH2_KERNELS"
echo

echo ">>> Creating persistent network naming rules..."
cat > ${UDEV_RULES_FILE} <<EOF
# Persistent network interface naming by device path (auto-generated)

# Onboard Ethernet
SUBSYSTEM=="net", ACTION=="add", KERNELS==${ETH0_KERNELS}, NAME="eth0"

# PCIe Ethernet
SUBSYSTEM=="net", ACTION=="add", KERNELS==${ETH1_KERNELS}, NAME="eth1"

# USB 3.0 Ethernet
SUBSYSTEM=="net", ACTION=="add", KERNELS==${ETH2_KERNELS}, NAME="eth2"
EOF

echo ">>> Udev rule created at ${UDEV_RULES_FILE}"
cat ${UDEV_RULES_FILE}

echo ">>> Reloading udev rules..."
udevadm control --reload-rules
udevadm trigger

echo ">>> Done! Reboot to apply changes."
echo ">>> After reboot, verify with: ip a"