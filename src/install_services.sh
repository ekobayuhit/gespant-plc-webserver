#!/bin/bash

# Define source and destination directories
SRC_DIR="$(pwd)/systemservices"
DEST_DIR="/etc/systemd/system"
BASH_DIR="$(pwd)/bash"

# Check if bash directory exists
if [ ! -d "$BASH_DIR" ]; then
    echo "Bash directory $BASH_DIR does not exist. Aborting."
    exit 1
fi

# Make all bash scripts executable
sudo chmod +x "$BASH_DIR"/*.sh

# Check if systemservices directory exists
if [ ! -d "$SRC_DIR" ]; then
    echo "Source directory $SRC_DIR does not exist. Aborting."
    exit 1
fi

# Make all scripts in systemservices executable
sudo chmod +x "$SRC_DIR"/*.sh

# Copy service files to systemd directory
echo "Copying service files from $SRC_DIR to $DEST_DIR..."
if compgen -G "$SRC_DIR"/*.service > /dev/null; then
    sudo cp "$SRC_DIR"/*.service "$DEST_DIR"/
else
    echo "No .service files found in $SRC_DIR. Skipping copy."
fi

# Set appropriate permissions
echo "Setting correct permissions for systemd service files..."
sudo chmod 644 "$DEST_DIR"/*.service

# Reload systemd daemon
echo "Reloading systemd daemon to apply changes..."
sudo systemctl daemon-reload

# Enable and start each service
for service_file in "$SRC_DIR"/*.service; do
    [ -e "$service_file" ] || continue  # skip if no .service files
    service_name=$(basename "$service_file")
    echo "Enabling and starting $service_name..."
    sudo systemctl enable "$service_name"
    sudo systemctl start "$service_name"
done

echo "All services have been installed, enabled, and started."