import os
import select
import sys
import time

from automatic_cafe.constant import WELCOME, drinks, example_drink, operations
from automatic_cafe.generator import DemandGenerator

if __name__ == "__main__":
    print(WELCOME)
    print("[+] 欢迎来到 Automation Cafe，首先，让我们看看我们的菜单有些什么")
    print(drinks)
    time.sleep(2)
    print()
    print("[*] 作为一名服务生，你可以使用以下操作来完成饮品的制作")
    print(operations)
    time.sleep(2)
    print(
        "[!] 温馨提示：全冰美式不加水，其他冰量要加水补齐哦，冰和水的添加数量之和应该为 3。关于冰量和甜度，有如下的对应关系"
    )
    print("[*] [冰量] 全冰/正常冰/少冰/去冰 = 加冰 3/2/1/0 次")
    print("[*] [甜度] 甜/半甜/少甜/不额外加糖 = 加糖 3/2/1/0 次")
    print("[!] 别忘了在制作完成之后，按照客人的要求做出合适的操作哦 Kira~☆\n")
    time.sleep(2)
    print(f"[*] 第一杯让我来给你演示一下吧：我要{example_drink.convert_to_requirement()}")
    print(
        "[*] 看清楚我的操作：1 5 2 9 9 3 0，然后就完成啦！先加什么没有任何区别哦，但是摇匀一定要在最后摇才可以\n"
    )
    time.sleep(2)
    print(
        "[*] 现在「奥博洛斯」已经在门口等待点单了，每一单你只有 2 秒的时间完成制作，祝你好运！"
    )

    for _ in range(100):
        demand = DemandGenerator.generate()
        print(f"我要一杯{demand.convert_to_requirement()}")
        print("Operations: ", end="", flush=True)
        r, _, _ = select.select([sys.stdin], [], [], 2.0)
        if not r:
            print("\n[!] 超时了，奥博洛斯等不及了把你吃掉了 T_T")
            sys.exit(1)
        ops = sys.stdin.readline().rstrip("\n").strip().split(" ")
        try:
            if demand.verify(ops):
                print("[✓] 奥博洛斯觉得还不错，效果拔群！")
        except ValueError as e:
            print(f"{e}")
            os._exit(1)

    print(f"[✓] 奥博洛斯得到了满足，并给你留下了 flag: {os.environ.get('FLAG')}")
    
