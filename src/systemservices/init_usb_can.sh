#!/bin/sh

# Usage: ./setup_usb_can.sh [/dev/ttyACMx]
# Automatically detects /dev/ttyACMx if not provided
# Converts a serial CAN adapter into can0
# Need to Install can-utils :
#   sudo apt update
#   sudo apt install can-utils

# Wait for /dev/ttyACM* to appear (max 10 seconds)
for i in {1..10}; do
    DEV=$(ls /dev/ttyACM* 2>/dev/null | head -n 1)
    if [ -n "$DEV" ]; then
        echo "Detected USB CAN device: $DEV"
        break
    fi
    echo "Waiting for USB CAN device..."
    sleep 1
done

# Still not found?
if [ -z "$DEV" ]; then
    echo "Error: No /dev/ttyACM* device found."
    exit 1
fi

# Start SLCAN
slcand -f -o -c -s5 "$DEV" can0
ip link set can0 up

echo "USB CAN interface can0 initialized."
