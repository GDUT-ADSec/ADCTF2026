import base64

from Crypto.Cipher import AES
from Crypto.Util.Padding import pad

RADIO_KEY = "347899872375316094763610025193823373054295281949868378870997919892776792862113046801103104045079399790918422195168712543838919788290090224226035"
RADIO_BASE = "315705827210198087730570899979683157058272101980877305708999796831570582721019808773057089997968315705827210198087730570899979683157058272101980"

UID = "5"
USERNAME = "ilumine"
EMAIL = "GamerPesy@outlook.com"

result = ""

for i in range(0, len(RADIO_KEY)):
    result += str((int(RADIO_KEY[i]) - int(RADIO_BASE[i])) % 10)
    
data = bytes(int(result[i:i+3]) for i in range(0, len(result), 3))

key = data[:32]
iv = data[32:]

print(f"key: {key.hex()}")
print(f"iv: {iv.hex()}")

cipher = AES.new(key, AES.MODE_CBC, iv)

msg = f"{UID}+{USERNAME}+{EMAIL}".encode()
sign = cipher.encrypt(pad(msg, AES.block_size))
print(f"sign: {base64.b64encode(sign).decode()}")
