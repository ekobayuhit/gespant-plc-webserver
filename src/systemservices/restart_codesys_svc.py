import time
import subprocess
from datetime import datetime

def restart_codesys_svc():
    timestamp = datetime.now().strftime("%Y-%m-%d %H:%M:%S")
    print(f"[{timestamp}] Restarting CODESYS services...")
    
    services = [
        "codesyscontrol.service",
        "gespant_events_codesys.service",
        "gespant_nodered.service"
    ]
    
    try:
        for service in services:
            print(f"Restarting {service}...")
            subprocess.run(["sudo", "systemctl", "restart", service], check=True)
            
            if service == "codesyscontrol.service":
                time.sleep(2)
                
        print("All services restarted successfully.")
        
    except subprocess.CalledProcessError as e:
        print(f"Error occurred while restarting: {e}")

if __name__ == "__main__":
    while True:
        restart_codesys_svc()
        
        print("Waiting 30 minutes for the next cycle...")
        time.sleep(30 * 60)