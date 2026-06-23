import sys
sys.stdout.reconfigure(encoding='utf-8')
path = 'D:\\AI_Work\\Codex-Game(1)\\outputs\\roguelike_game.html'
with open(path, 'r', encoding='utf-8') as f:
    content = f.read()

# The setWorldState function closes with "  }" followed by newline and "  // -- Dynamic Background Manager --"
# Insert the updateBackground call before this closing brace
old = '''  }

  // -- Dynamic Background Manager --'''
new = '''    if (typeof updateBackground === 'function') {
      updateBackground(degradationState.corruptionLevel, null, degradationState.floor || 1);
    }
  }

  // -- Dynamic Background Manager --'''

if old in content:
    content = content.replace(old, new, 1)
    print('Mod1: updateBackground call inserted INSIDE setWorldState')
else:
    print('Mod1: pattern not found')
    # Try without the comment
    old2 = '''  }

  var _particleManager'''
    if old2 in content:
        content = content.replace(old2, '''    if (typeof updateBackground === 'function') {
      updateBackground(degradationState.corruptionLevel, null, degradationState.floor || 1);
    }
  }

  var _particleManager''', 1)
        print('Mod1: alt pattern used')
    else:
        print('Still not found - checking context')
        idx = content.find('  }\n\n  var _particleManager')
        print('Found at:', idx)
        if idx >= 0:
            print(repr(content[idx-100:idx+100]))

with open(path, 'w', encoding='utf-8') as f:
    f.write(content)
print('Saved')