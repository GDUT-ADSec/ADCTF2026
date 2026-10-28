import fcntl
import os
import time
import uuid

import httpx

WELCOME_BANNER = r"""
 _____                                                     _____ 
( ___ )                                                   ( ___ )
 |   |~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~|   | 
 |   |                                                     |   | 
 |   |   ____  _   _ ____  __  __           _              |   | 
 |   |  |  _ \| \ | / ___||  \/  | __ _ ___| |_ ___ _ __   |   | 
 |   |  | | | |  \| \___ \| |\/| |/ _` / __| __/ _ \ '__|  |   | 
 |   |  | |_| | |\  |___) | |  | | (_| \__ \ ||  __/ |     |   | 
 |   |  |____/|_| \_|____/|_|  |_|\__,_|___/\__\___|_|     |   | 
 |   |                                                     |   | 
 |___|~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~|___| 
(_____)                                                   (_____)
"""

SERVER = os.environ.get("SERVER")
SECRET = "y0u-4r3-7h3-dn5-m4573r-wh!ch-!5-0nly-0n3-573p-70-5ucc355"
FLAG = os.environ.get("FLAG", "flag{INVALID_FLAG_CONTACT_ADMIN}")

CONN_ID = uuid.uuid4().hex[:8]
PEER = f"{os.environ.get('SOCAT_PEERADDR', 'unknown')}:{os.environ.get('SOCAT_PEERPORT', 'unknown')}"


def log(message: str) -> None:
    line = f"[{time.strftime('%Y-%m-%d %H:%M:%S')}] [{CONN_ID}] {message}\n"
    fd = os.open("/app/info.log", os.O_WRONLY | os.O_CREAT | os.O_APPEND, 0o644)
    try:
        fcntl.flock(fd, fcntl.LOCK_EX)
        os.write(fd, line.encode("utf-8"))
    finally:
        fcntl.flock(fd, fcntl.LOCK_UN)
        os.close(fd)


if __name__ == "__main__":
    log(f"Received connection from {PEER}.")
    print(WELCOME_BANNER)
    print("Welcome to be here! There's only one step to your success.")
    print("If you want it, then you'll have to take it.")
    if SERVER:
        print("But first, you need to give me you identity code.")
        print("You can find it on the platform. Simply click on your avatar in the top right corner")
        print("And click [Identity Code] to get one.")
        code = input("ENTER YOUR CODE HERE: ")
        code_int = int(code, 16)
        resp = httpx.get(f"{SERVER}/api/account/query?code={code_int}")
        try:
            resp.raise_for_status()
        except httpx.HTTPStatusError:
            log("Failed to verify their identity. Closing connection.")
            print("[!] Invalid code. Please check your code and try again.")
            os._exit(1)
        data = resp.json()
        nickname = data.get("nickname", "User")
        email = data.get("email", "UNKNOWN_EMAIL")
        print(f"[✓] Your code has been validated. Welcome {nickname}({email})!")
        log(f"User {nickname}({email}) verified the identity.")
    print("Tell me my secret and I will give you the flag.")
    secret = input("ENTER YOUR SECRET HERE: ")
    verdict = "correct" if secret == SECRET else "wrong"
    if SERVER:
        log(f"User {nickname}({email}) submitted a secret {secret}, which is {verdict}.")
    else:
        log(f"Received secret {secret}, which is {verdict}.")
    if secret == SECRET:
        print(f"[✓] Congratulations! Here is your flag: {FLAG}")
