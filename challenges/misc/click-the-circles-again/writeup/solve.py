with open(
    "Xin Ku Zi - Ni Yao Tiao Wu Ma (Luminoria (WE DO NOT OWN THE COPYRIGHT OF THIS MAP)) [ADCTF2026].osu",
    "r",
) as f:
    lines = f.readlines()

hit_objects = []

for i, line in enumerate(lines):
    if "[HitObjects]" in line:
        hit_objects = lines[i + 1 :]
        break

targets = []

for object in hit_objects:
    if len(object) > 1500:
        continue
    parts = object.split(",")
    if len(parts) <= 6:
        continue
    if not parts[5].startswith("B"):
        continue
    targets.append(parts[4])

print("".join(targets).replace("00", "0"))
