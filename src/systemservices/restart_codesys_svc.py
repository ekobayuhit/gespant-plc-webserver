import time
import subprocess

def restart_codesys_svc():
    print("restart codesys svc")
    subprocess.call(["sudo", "systemctl", "restart", "codesyscontrol.service"])
    time.sleep(2)
    subprocess.call(["sudo", "systemctl", "restart", "gespant_restart_codesys.service"])
    subprocess.call(["sudo", "systemctl", "restart", "gespant_nodered.service"])

while True:
    time.sleep(30*60) #30minutes
    restart_codesys_svc()
