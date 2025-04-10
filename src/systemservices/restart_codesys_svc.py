import time
import subprocess

def restart_codesys_svc():
    print("restart codesys svc")
    subprocess.call(["sudo", "systemctl", "restart", "codesyscontrol.service"])
    time.sleep(2)
    subprocess.call(["sudo", "systemctl", "restart", "folks_restart_codesys.service"])

while True:
    time.sleep(30*60) #30minutes
    restart_codesys_svc()
