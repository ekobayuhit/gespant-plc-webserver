#!/bin/bash

# Define source and destination directories
SRC_DIR="$(pwd)/systemservices"
DEST_DIR="/etc/systemd/system"

# Check if source directory exists
if [ ! -d "$SRC_DIR" ]; then
    echo "Source directory $SRC_DIR does not exist. Aborting."
    exit 1
fi

# Copy files from source to destination
echo "Copying service files from $SRC_DIR to $DEST_DIR..."
sudo cp "$SRC_DIR"/*.service "$DEST_DIR"/

# Set appropriate permissions
echo "Setting correct permissions for systemd service files..."
sudo chmod 644 "$DEST_DIR"/*.service

# Reload systemd daemon
echo "Reloading systemd daemon to apply changes..."
sudo systemctl daemon-reload

# Enable and start each service
for service_file in "$SRC_DIR"/*.service; do
    service_name=$(basename "$service_file")
    echo "Enabling and starting $service_name..."
    sudo systemctl enable "$service_name"
    sudo systemctl start "$service_name"
done

echo "All services have been installed, enabled, and started."