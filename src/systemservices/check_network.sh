#!/bin/bash

set -e  # Exit immediately on error
set -u  # Treat unset variables as errors

NETWORK_FILE="/etc/network/interfaces"

# Function to check and convert network file to Unix format
cNetwork() {
    if [ -f "$NETWORK_FILE" ]; then
        echo "Converting $NETWORK_FILE to Unix format..."
        sed -i 's/\r$//' "$NETWORK_FILE"
    else
        echo "$NETWORK_FILE not found, skipping conversion."
    fi
}

echo "Checking network file..."
cNetwork
echo "Checking completed."