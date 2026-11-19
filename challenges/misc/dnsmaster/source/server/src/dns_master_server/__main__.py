import fcntl
import os
import time
import uuid

import httpx

from utils import leet_encode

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
LEET_KEY = "H3llo4DCTf2o26"
FLAG = os.environ.get("FLAG", "flag{INVALID_FLAG_CONTACT_ADMIN}")
NO_SERVER_FLAG = "C4n-1d3n7If9-Th3m-tHR0u9h-tr@ff1c-&nd-5teG@n0gr4phY-1s-in7eRest1n9-Huh}"

CONN_ID = uuid.uuid4().hex[:8]
PEER = f"{os.environ.get('SOCAT_PEERADDR', 'unknown')}:{os.environ.get('SOCAT_PEERPORT', 'unknown')}"


def log(message: str) -> None:
    line = f"[{time.strftime('%Y-%m-%d %H:%M:%S')}] [{CONN_ID}] {message}\n"
    fd = os.open("info.log", os.O_WRONLY | os.O_CREAT | os.O_APPEND, 0o644)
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
        try:
            code_int = int(code, 16)
        except ValueError:
            print("[!] Invalid identity code. Please try again.")
            raise SystemExit(1)
        resp = httpx.get(f"{SERVER}/api/account/query?code={code_int}")
        try:
            resp.raise_for_status()
        except httpx.HTTPStatusError:
            log("Failed to verify their identity. Closing connection.")
            print("[!] Invalid code. Please check your code and try again.")
            raise SystemExit(1)
        data = resp.json()
        nickname = data.get("nickname", "User")
        email = data.get("email", "UNKNOWN_EMAIL")
        userid = data.get("id", 0)
        print(f"[✓] Your code has been validated. Welcome {nickname}({email})!")
        log(f"User {nickname}({email}) verified the identity.")
    print("Tell me my secret and I will give you the flag.")
    secret = input("ENTER YOUR SECRET HERE: ")
    verdict = "correct" if secret == SECRET else "wrong"
    if SERVER:
        log(f"User {nickname}(email: {email}, id: {userid}) submitted a secret {secret}, which is {verdict}.")
    else:
        log(f"Received secret {secret}, which is {verdict}.")
    if secret == SECRET:
        if SERVER:
            userflag = leet_encode(LEET_KEY, "can-identify-them-throught-traffic-and-steganography-is-interesting-huh", userid)
            print(f"[✓] Congratulations! Here is your flag: {userflag}" + "}")
            log(f"User {nickname}(email: {email}, id: {userid}) received the flag. The content is {userflag}" + "}.")
        else:
            print(f"[✓] Congratulations! Here is your flag: {NO_SERVER_FLAG}")
