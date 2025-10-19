#!/bin/bash

# Define the source script name
MOTD_SCRIPT="Gespantmotd.sh"
TARGET_DIR="/etc/profile.d"
TARGET_PATH="$TARGET_DIR/$MOTD_SCRIPT"

# Check if running as root
if [ "$EUID" -ne 0 ]; then
  echo "Please run as root (sudo)."
  exit 1
fi

# Check if the script exists
if [ ! -f "$MOTD_SCRIPT" ]; then
  echo "'$MOTD_SCRIPT' not found in the current directory."
  exit 1
fi

# Copy to /etc/profile.d/
echo "Copying $MOTD_SCRIPT to $TARGET_DIR..."
cp "$MOTD_SCRIPT" "$TARGET_PATH"

# Make it executable
echo "Setting executable permission..."
chmod +x "$TARGET_PATH"

echo "Gespant IO Coupler MOTD installed successfully!"
echo "Exit and re-login via SSH to see the new MOTD."