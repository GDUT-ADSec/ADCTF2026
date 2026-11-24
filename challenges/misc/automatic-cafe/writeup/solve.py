from pwn import *

io = remote("134.175.144.66", 31279)

# context.log_level = "debug"

def solve(requirement: str):
    ops = []
    data = requirement.split("\n")[0].replace("我要一杯", "").split("，")
    drink = data[0]
    ice = data[1]
    suger = data[2]
    shake = len(data) > 3
    
    match drink:
        case "拿铁":
            ops.append("4")
        case "山楂美式":
            ops.append("5")
        case "橙 C 美式":
            ops.append("6")
        case "苹果美式":
            ops.append("7")
        case "雪顶咖啡":
            ops.append("8")
    ops.append("1")
    
    match ice:
        case "全冰":
            for _ in range(3):
                ops.append("2")
        case "正常冰":
            for _ in range(2):
                ops.append("2")
            ops.append("9")
        case "少冰":
            ops.append("2")
            for _ in range(2):
                ops.append("9")
        case "不额外加冰":
            for _ in range(3):
                ops.append("9")
            
    match suger:
        case "甜":
            for _ in range(3):
                ops.append("3")
        case "半甜":
            for _ in range(2):
                ops.append("3")
        case "少甜":
            ops.append("3")
        case "不额外加糖":
            pass
    
    if shake:
        ops.append("0")
    
    return " ".join(ops)

io.recvuntil("祝你好运！".encode())  # 丢掉前面的各种提示性输出
requirement = io.recvuntil(b"Operations: ").decode().strip()
ops = solve(requirement)
print(f"{requirement} => {ops}")
io.sendline(ops.encode())
try:
    while io.recvuntil("效果拔群！\n".encode()):
        requirement = io.recvuntil(b"Operations: ", timeout=2).decode().strip()
        ops = solve(requirement)
        print(f"{requirement} => {ops}")
        io.sendline(ops.encode())
except Exception as e:
    data = io.recvall()
    print(data.decode())
    io.interactive()
