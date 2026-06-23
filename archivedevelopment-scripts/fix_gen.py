import re, subprocess, os

html = open("D:\\AI_Work\\Codex-Game(1)\\outputs\\roguelike_game.html","r",encoding="utf-8").read()
sq = chr(39)

# Remove zero-width spaces
html = html.replace("\u200b", "")

# Find and fix generateEvent function
idx = html.find("async function generateEvent(difficulty, floor, player, dynamicAdj, worldMemoryCtx) {")
if idx >= 0:
    brace = html.find("{", idx)
    closing = html.find("\n  }", brace)
    if closing > 0:
        old_body = html[brace:closing+4]  # from { to }\n\n
        new_body = ("{" + chr(10) +
            "    var mode = localStorage.getItem(" + sq + "roguelike_setup_mode" + sq + ") || " + sq + "template" + sq + ";" + chr(10) +
            "    if (mode === " + sq + "free_ai" + sq + " && typeof getRandomAIEvent === " + sq + "function" + sq + ") {" + chr(10) +
            "      var evt = getRandomAIEvent(floor, difficulty);" + chr(10) +
            "      if (evt) { evt._aiGenerated = true; return scaleEvent(evt, difficulty, floor, dynamicAdj); }" + chr(10) +
            "    }" + chr(10) +
            "    if (mode === " + sq + "api" + sq + " && typeof AIModule !== " + sq + "undefined" + sq + " && !AIModule.useMock()) {" + chr(10) +
            "      try {" + chr(10) +
            "        var evt = await AIModule.generateEvent(player, difficulty, floor);" + chr(10) +
            "        if (evt) { evt._aiGenerated = true; return evt; }" + chr(10) +
            "      } catch(e) {}" + chr(10) +
            "    }" + chr(10) +
            "    var isBattle = Math.random() < 0.35;" + chr(10) +
            "    if (isBattle) {" + chr(10) +
            "      var evt = generateBattleEvent(difficulty, floor, player, dynamicAdj, worldMemoryCtx);" + chr(10) +
            "      evt._aiGenerated = false; return evt;" + chr(10) +
            "    }" + chr(10) +
            "    var evt = buildThemeEvent(difficulty, floor, player, dynamicAdj, worldMemoryCtx);" + chr(10) +
            "    evt._aiGenerated = false; return evt;" + chr(10) +
            "  }")
        html = html.replace(old_body, new_body)
        print("Fixed generateEvent function")
else:
    print("generateEvent function not found")

# Verify
with open("D:\\AI_Work\\Codex-Game(1)\\outputs\\roguelike_game.html","w",encoding="utf-8") as f:
    f.write(html)

# Quick checks
print("Has free_ai:", "free_ai" in html[html.find("generateEvent"):html.find("generateEvent")+700])
print("Has scaleEvent:", "scaleEvent" in html)
s = html.find("<script>")
e = html.find("</script>", s)
with open("D:\\AI_Work\\Codex-Game(1)\\tmp_v2.js","w",encoding="utf-8") as f:
    f.write(html[s+8:e])
r = subprocess.run(["node","--check","D:\\AI_Work\\Codex-Game(1)\\tmp_v2.js"], capture_output=False, timeout=10)
print("Syntax:", "OK" if r.returncode == 0 else "FAIL")
os.remove("D:\\AI_Work\\Codex-Game(1)\\tmp_v2.js")
