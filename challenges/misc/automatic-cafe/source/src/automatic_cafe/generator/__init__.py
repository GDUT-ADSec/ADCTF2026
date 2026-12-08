import random

from automatic_cafe.models import Drink
from automatic_cafe.enums import Base, Ice, Suger

ITEMS = [
    "美式",
    "拿铁",
    "山楂美式",
    "橙 C 美式",
    "苹果美式",
    "雪顶咖啡"
]

class DemandGenerator:
    @classmethod
    def generate(cls) -> Drink:
        name = random.choice(ITEMS)
        if name == "美式":
            ice = random.choice([Ice.NONE, Ice.LESS, Ice.NORMAL, Ice.FULL])
        else:
            ice = random.choice([Ice.NONE, Ice.LESS, Ice.NORMAL])
        suger = random.choice([Suger.NONE, Suger.LESS, Suger.HALF, Suger.NORMAL])
        match name:     # type: ignore
            case "美式":
                base = Base.NONE
            case "拿铁":
                base = Base.MILK
            case "山楂美式":
                base = Base.HAWTHORN_JUICE
            case "橙 C 美式":
                base = Base.ORANGE_JUICE
            case "苹果美式":
                base = Base.APPLE_JUICE
            case "雪顶咖啡":
                base = Base.ICE_CREAM
            case _:
                raise ValueError(f"Unknown drink name: {name}")
        need_shake = random.choice([True, False])
        return Drink(
            name=name,
            ice=ice,
            suger=suger,
            base=base,
            need_shake=need_shake,
        )
