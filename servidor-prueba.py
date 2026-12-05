#!/usr/bin/env python3
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from pathlib import Path
import os, socket

ROOT = Path(__file__).resolve().parent / "web"
os.chdir(ROOT)

def local_ip():
    s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
    try:
        s.connect(("192.0.2.1", 80))
        return s.getsockname()[0]
    except OSError:
        return "IP_DE_TU_PC"
    finally:
        s.close()

host = "0.0.0.0"
port = 8000
print("\nXV RAFAELA - SERVIDOR LOCAL DE PRUEBA")
print("-------------------------------------")
print("En esta computadora:")
print("  http://localhost:%s/?codigo=RAF-001" % port)
print("\nEn tu celular (misma red Wi-Fi):")
print("  http://%s:%s/?codigo=RAF-001" % (local_ip(), port))
print("\nModo DEMOSTRACION: no escribe en Google Sheets.")
print("Presiona Ctrl+C para detener el servidor.\n")
try:
    ThreadingHTTPServer((host, port), SimpleHTTPRequestHandler).serve_forever()
except KeyboardInterrupt:
    print("\nServidor detenido.")
