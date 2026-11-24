from enum import Enum


class Ice(Enum):
    NONE = 0
    LESS = 1
    NORMAL = 2
    FULL = 3

class Suger(Enum):
    NONE = 0
    LESS = 1
    HALF = 2
    NORMAL = 3

class Base(Enum):
    NONE = "NONE"
    MILK = "MILK",
    HAWTHORN_JUICE = "HAWTHORN_JUICE",
    ORANGE_JUICE = "ORANGE_JUICE",
    APPLE_JUICE = "APPLE_JUICE",
    ICE_CREAM = "ICE_CREAM",
