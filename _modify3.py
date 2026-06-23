import sys, re
sys.stdout.reconfigure(encoding='utf-8')

path = 'D:\\AI_Work\\Codex-Game(1)\\outputs\\roguelike_game.html'
with open(path, 'r', encoding='utf-8') as f:
    content = f.read()

# Fix the formatting of Mod1: replace "  }  }" with "  }\n  }"
content = content.replace('    }  }\n    if (typeof updateBackground', '    }\n  }\n    if (typeof updateBackground')

# === Mod2: Insert _particleManager and updateBackground before UIBinding return ===
# Find "updateWorldFlavor: updateWorldStatusPanel," - insert particle manager before it
marker = '    updateWorldFlavor: updateWorldStatusPanel,'

particle_code = '''
  // ── Dynamic Background Manager (particles, fog, glitch, symbols) ──
  var _particleManager = {
    initialized: false, layer: null, fogLayer: null, glitchLayer: null, symbolLayer: null,
    particles: [], symbolEls: [],
    init: function() {
      if (this.initialized) return;
      this.layer = document.querySelector('.particle-layer');
      if (!this.layer) { this.layer = document.createElement('div'); this.layer.className = 'particle-layer'; document.body.insertBefore(this.layer, document.body.firstChild); }
      this.fogLayer = document.createElement('div'); this.fogLayer.className = 'fog-layer'; document.body.appendChild(this.fogLayer);
      this.glitchLayer = document.createElement('div'); this.glitchLayer.className = 'glitch-layer'; document.body.appendChild(this.glitchLayer);
      this.symbolLayer = document.createElement('div'); this.symbolLayer.className = 'symbol-layer'; document.body.insertBefore(this.symbolLayer, document.body.firstChild);
      this.initialized = true;
    },
    clear: function() {
      for (var i = 0; i < this.particles.length; i++) { var p = this.particles[i]; if (p && p.parentNode) p.parentNode.removeChild(p); }
      this.particles = [];
      for (var i = 0; i < this.symbolEls.length; i++) { var s = this.symbolEls[i]; if (s && s.parentNode) s.parentNode.removeChild(s); }
      this.symbolEls = [];
    },
    updateParticles: function(corruptionLevel) {
      var densityFactors = {0:0.3,1:0.5,2:0.7,3:0.85,4:1.0};
      var density = densityFactors[corruptionLevel] || 0.5;
      if (density < 0.01) return;
      var count = Math.round(8 + density * 12);
      var speedMult = 1 + corruptionLevel * 0.2;
      for (var i = 0; i < count; i++) {
        var p = document.createElement('div'); p.className = 'bg-particle';
        var size = 1 + Math.random() * 3; var left = 3 + Math.random() * 94;
        var dur = (15 + Math.random() * 25) / speedMult; var delay = Math.random() * dur * 0.8;
        var op = 0.02 + Math.random() * 0.08;
        var isDark = corruptionLevel >= 3 && Math.random() < 0.3;
        var co = isDark ? 'color:rgba(180,40,40,0.6);background:rgba(180,40,40,0.6);' : '';
        p.style.cssText = 'width:'+size+'px;height:'+size+'px;left:'+left+'%;animation-duration:'+dur+'s;animation-delay:'+delay+'s;opacity:'+op+';background:var(--theme-particle,rgba(200,180,160,0.12));'+co;
        this.layer.appendChild(p); this.particles.push(p);
      }
    },
    updateSymbols: function(activeFlags) {
      if (!activeFlags || activeFlags.length === 0) return;
      var flagIcons = {cursed:'\\u2620',blessed:'\\u2726',observedByEntity:'\\uD83D\\uDC41',corrupted:'\\u25C7',rememberedByWorld:'\\u27F3',fracturedTimeline:'\\u23F3'};
      var seen = {};
      for (var i = 0; i < activeFlags.length; i++) {
        var flag = typeof activeFlags[i] === 'string' ? activeFlags[i] : (activeFlags[i].key || '');
        if (!flag || seen[flag]) continue; seen[flag] = true;
        var s = document.createElement('div'); s.className = 'bg-symbol'; s.textContent = flagIcons[flag] || '?';
        var left = 8 + Math.random() * 84; var top = 8 + Math.random() * 64;
        var dur2 = 60 + Math.random() * 30; var op2 = 0.02 + Math.random() * 0.04;
        s.style.cssText = 'left:'+left+'%;top:'+top+'%;animation-duration:'+dur2+'s;opacity:'+op2+';';
        this.symbolLayer.appendChild(s); this.symbolEls.push(s);
      }
    },
    updateFog: function(floor) {
      if (!this.fogLayer) return;
      if (floor >= 4) { var fl = Math.min(1,(floor-3)/9); this.fogLayer.style.opacity = fl*0.15; this.fogLayer.style.display = 'block'; this.fogLayer.style.background = 'radial-gradient(ellipse at 50% 60%, rgba(0,0,0,0) 30%, rgba(0,0,0,'+(fl*0.4)+') 100%)'; }
      else { this.fogLayer.style.display = 'none'; }
    },
    updateGlitch: function(floor) {
      if (!this.glitchLayer) return;
      if (floor >= 8) { var gl = Math.min(1,(floor-7)/8); this.glitchLayer.style.opacity = gl*0.06; this.glitchLayer.style.display = 'block'; this.glitchLayer.style.animationDuration = (3 - gl*1.5).toFixed(1) + 's'; }
      else { this.glitchLayer.style.display = 'none'; }
    },
    refresh: function(corruptionLevel, activeFlags, floor) {
      this.init(); this.clear();
      this.updateParticles(corruptionLevel || 0);
      this.updateSymbols(activeFlags || []);
      this.updateFog(floor || 1);
      this.updateGlitch(floor || 1);
    }
  };
  function updateBackground(corruptionLevel, activeFlags, floor) {
    _particleManager.refresh(corruptionLevel || 0, activeFlags || [], floor || 1);
  }

'''

if marker in content:
    content = content.replace(marker, particle_code + marker)
    print('Mod2: _particleManager INSERTED')
else:
    print('Mod2: marker not found!')
    # Find closest
    idx = content.find('updateWorldFlavor:')
    if idx >= 0:
        print('  Found updateWorldFlavor at', idx, ':', repr(content[idx:idx+80]))

# Also add updateBackground to return object
export_marker = '    setWorldState: setWorldState,'
if export_marker in content:
    content = content.replace(export_marker, export_marker + '\n    updateBackground: updateBackground,')
    print('Mod3: updateBackground export ADDED')
else:
    print('Mod3: export marker not found')

with open(path, 'w', encoding='utf-8') as f:
    f.write(content)
print('All saved')