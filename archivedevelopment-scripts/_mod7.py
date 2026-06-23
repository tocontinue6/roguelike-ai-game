import sys
sys.stdout.reconfigure(encoding='utf-8')
path = 'D:\\AI_Work\\Codex-Game(1)\\outputs\\roguelike_game.html'
with open(path, 'r', encoding='utf-8') as f:
    content = f.read()

# Insert updateBackground call inside setWorldState before its closing brace
# Find "    }" that closes the DOM.eventType if block, followed by "  }" that closes the function
old_end = '''      DOM.eventType.innerHTML = '<span class="type-line"></span>' + prefix + " " + (degradationState.narrativeTone || "\\u63a2\\u7d22") + " \\u00b7 \\u7b2c" + (degradationState.floor || "?") + "\\u5c42";
    }
  }'''
new_end = '''      DOM.eventType.innerHTML = '<span class="type-line"></span>' + prefix + " " + (degradationState.narrativeTone || "\\u63a2\\u7d22") + " \\u00b7 \\u7b2c" + (degradationState.floor || "?") + "\\u5c42";
    }
    if (typeof updateBackground === 'function') {
      updateBackground(degradationState.corruptionLevel, null, degradationState.floor || 1);
    }
  }'''

if old_end in content:
    content = content.replace(old_end, new_end)
    print('Mod1: updateBackground call INSERTED into setWorldState')
else:
    print('Mod1: pattern not found (unicode issue)')
    # Try direct text match
    idx = content.find('DOM.eventType.innerHTML')
    if idx >= 0:
        # Find the surrounding function end
        ctx = content[idx:idx+400]
        print('Context:', repr(ctx[:300]))

with open(path, 'w', encoding='utf-8') as f:
    f.write(content)
print('Saved')