#!/bin/bash

# Exit immediately on error, treat unset variables as errors
set -eu

# Configuration
NETWORK_FILE="/etc/network/interfaces"
BASE_DIR="/home/Gespant/gespant-plc-webserver/src"
SYSTEMSERVICE_DIR="$BASE_DIR/systemservices"
BASH_DIR="$BASE_DIR/bash"

# Function to check and convert network file to Unix format
cNetwork() {
    if [ -f "$NETWORK_FILE" ]; then
        echo "Converting $NETWORK_FILE to Unix format..."
        sudo sed -i 's/\r$//' "$NETWORK_FILE"
    else
        echo "Warning: $NETWORK_FILE not found, skipping conversion."
    fi
}

# Function to fix endings and permissions for specific extensions
fix_files() {
    local ext=$1
    local dir=$2
    
    # Verify directory exists before looking for files
    if [ ! -d "$dir" ]; then
        echo "Skip: Directory $dir not found."
        return
    fi

    # Check if any files with this extension exist to avoid globbing errors
    if ls "$dir"/*."$ext" >/dev/null 2>&1; then
        echo "Processing *.$ext files in $dir..."
        sudo sed -i 's/\r$//' "$dir"/*."$ext"
        sudo chmod +x "$dir"/*."$ext"
    else
        echo "No *.$ext files found in $dir."
    fi
}

# Main Execution
echo "--- Starting Maintenance ---"

# Process all target directories
fix_files "py" "$SYSTEMSERVICE_DIR"
fix_files "sh" "$SYSTEMSERVICE_DIR"
fix_files "sh" "$BASH_DIR"

echo "Checking network file..."
cNetwork

echo "--- Maintenance completed successfully ---"