#!/bin/sh
# Usage: ./deinit_usb_can.sh can0
# Cleanly removes the specified CAN interface (e.g., can0) created by setup_usb_can.sh

IFACE=$1

if [ -z "$IFACE" ]; then
    echo "Usage: $0 <can_interface>"
    echo "Example: $0 can0"
    exit 1
fi

echo "Stopping and removing CAN interface '$IFACE'..."

# Bring down the CAN interface if it's up
if ip link show "$IFACE" > /dev/null 2>&1; then
    sudo ifconfig "$IFACE" down
    echo "Interface $IFACE brought down."
else
    echo "Interface $IFACE not found, skipping ifconfig down."
fi

# Kill any slcand process using this interface
PID=$(pgrep -f "slcand.*$IFACE")
if [ -n "$PID" ]; then
    echo "Killing slcand process (PID $PID)..."
    sudo kill "$PID"
else
    echo "No slcand process found for $IFACE."
fi

# Remove slcan kernel module if loaded
if lsmod | grep -q "^slcan"; then
    echo "Removing slcan kernel module..."
    sudo modprobe -r slcan
else
    echo "slcan module not loaded."
fi

echo "CAN interface '$IFACE' has been deinitialized."