from pydantic import BaseModel

from automatic_cafe.enums import Base, Ice, Suger


class Drink(BaseModel):
    name: str
    ice: Ice
    suger: Suger
    base: Base
    need_shake: bool = False

    def get_suger_level(self, suger: Suger):
        match suger:
            case Suger.NONE:
                return "不额外加糖"
            case Suger.LESS:
                return "少甜"
            case Suger.HALF:
                return "半甜"
            case Suger.NORMAL:
                return "甜"

    def get_ice_level(self, ice: Ice):
        match ice:
            case Ice.NONE:
                return "去冰"
            case Ice.LESS:
                return "少冰"
            case Ice.NORMAL:
                return "正常冰"
            case Ice.FULL:
                return "全冰"

    def convert_to_requirement(self) -> str:
        return f"{self.name}，{self.get_ice_level(self.ice)}，{self.get_suger_level(self.suger)}{'，需要摇匀' if self.need_shake else ''}"

    def verify(self, ops: list[str]):
        coffee_added, base, ice, water, suger, shaked = self.parse_operations(ops)
        if not coffee_added:
            raise ValueError("[!] 你没有加入咖啡，奥博洛斯很生气，把你吃掉了 T_T")
        return self.is_meet_requirement(ice, water, suger, base, shaked)

    def is_meet_requirement(
        self,
        ice: int,
        water: int,
        suger: int,
        base: Base,
        shaked: bool,
    ) -> bool:
        if self.ice == Ice.FULL and water != 0:  # 全冰不加水
            raise ValueError("[!] 奥博洛斯要全冰，你加了水，祂很生气，把你吃掉了 T_T")
        if self.ice.value != ice or ice + water != 3:  # 冰量不符合要求
            raise ValueError("[!] 冰量不符合奥博洛斯的要求，祂很生气，把你吃掉了 T_T")
        if self.suger.value != suger:  # 糖不对
            raise ValueError("[!] 甜度不符合奥博洛斯的要求，祂很生气，把你吃掉了 T_T")
        if self.base != base:  # 底不对
            raise ValueError(
                "[!] 饮品类型不符合奥博洛斯的要求，祂很生气，把你吃掉了 T_T"
            )
        if self.need_shake != shaked:  # 没摇匀或者错误摇匀
            raise ValueError(
                "[!] 你对饮品做出了错误的操作，奥博洛斯很生气，把你吃掉了 T_T"
            )
        return True

    def parse_operations(
        self, ops: list[str]
    ) -> tuple[bool, Base, int, int, int, bool]:
        coffee_added = False
        base = Base.NONE
        ice = 0
        suger = 0
        water = 0
        shaked = False
        for op in ops:
            if shaked:  # 已经摇过了，但是摇晃要在最后一个动作，所以这里判错
                if op != "0":
                    raise ValueError(
                        "[!] 你摇了之后又做了其他操作，奥博洛斯很生气，把你吃掉了 T_T"
                    )
                else:
                    raise ValueError(
                        "[!] 你摇了两次，奥博洛斯很生气，把你吃掉了 T_T"
                    )
            match op:
                case "1":
                    if coffee_added:
                        raise ValueError(
                            "[!] 你加了两次咖啡，奥博洛斯很生气，把你吃掉了 T_T"
                        )
                    coffee_added = True
                case "2":
                    ice += 1
                case "3":
                    suger += 1
                case "4":
                    if base != Base.NONE:
                        raise ValueError(
                            "[!] 你加了两次底，奥博洛斯很生气，把你吃掉了 T_T"
                        )
                    base = Base.MILK
                case "5":
                    if base != Base.NONE:
                        raise ValueError(
                            "[!] 你加了两次底，奥博洛斯很生气，把你吃掉了 T_T"
                        )
                    base = Base.HAWTHORN_JUICE
                case "6":
                    if base != Base.NONE:
                        raise ValueError(
                            "[!] 你加了两次底，奥博洛斯很生气，把你吃掉了 T_T"
                        )
                    base = Base.ORANGE_JUICE
                case "7":
                    if base != Base.NONE:
                        raise ValueError(
                            "[!] 你加了两次底，奥博洛斯很生气，把你吃掉了 T_T"
                        )
                    base = Base.APPLE_JUICE
                case "8":
                    if base != Base.NONE:
                        raise ValueError(
                            "[!] 你加了两次底，奥博洛斯很生气，把你吃掉了 T_T"
                        )
                    base = Base.ICE_CREAM
                case "9":
                    water += 1
                case "0":
                    shaked = True
                case _:
                    raise ValueError(
                        "[!] 你手忙脚乱，不知道如何操作，奥博洛斯等急了，把你吃掉了 T_T"
                    )
        return coffee_added, base, ice, water, suger, shaked


if __name__ == "__main__":
    coffee = Drink(
        name="美式咖啡",
        ice=Ice.FULL,
        suger=Suger.NORMAL,
        base=Base.NONE,
        need_shake=False,
    )
    print(f"我要一杯{coffee.convert_to_requirement()}")
    print(
        coffee.is_meet_requirement(
            ice=Ice.FULL.value,
            water=0,
            suger=Suger.NORMAL.value,
            base=Base.NONE,
            shaked=False,
        )
    )
