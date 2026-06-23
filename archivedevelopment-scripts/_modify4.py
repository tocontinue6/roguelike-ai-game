import sys
sys.stdout.reconfigure(encoding='utf-8')

path = 'D:\\AI_Work\\Codex-Game(1)\\outputs\\roguelike_game.html'
with open(path, 'r', encoding='utf-8') as f:
    content = f.read()

# Find the UIBinding return block
idx = content.find('    clearCorruptionEffects: clearCorruptionEffects,')
if idx >= 0:
    print('Found clearCorruptionEffects at', idx)
    # After this line is "  };" then "})();"
    # Insert updateBackground export
    insert_pos = content.find('  };', idx)
    if insert_pos >= 0:
        content = content[:insert_pos] + '    updateBackground: updateBackground,\n  ' + content[insert_pos:]
        print('Mod3: updateBackground export INSERTED')
else:
    print('clearCorruptionEffects not found')
    # Try to find the return block end
    idx2 = content.find('setWorldState: setWorldState,')
    if idx2 >= 0:
        print('Found setWorldState at', idx2)
        # Insert after it
        insert_pos2 = content.find('\n', idx2) + 1
        content = content[:insert_pos2] + '    updateBackground: updateBackground,\n' + content[insert_pos2:]
        print('Mod3: updateBackground export INSERTED (alt)')
    else:
        print('ERROR: cannot find insertion point')
        # Debug: find close to return
        ridx = content.rfind('clearCorruptionEffects:')
        print('clearCorruptionEffects at:', ridx, 'context:', repr(content[ridx:ridx+100]))

# Now insert _particleManager before UIBinding return
# Find the return line inside UIBinding IIFE
r_idx = content.find('\nreturn {\n    init: init,')
if r_idx >= 0:
    particle_code = '''
  // -- Dynamic Background Manager --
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
    clear: function() { var i; for(i=0;i<this.particles.length;i++){var p=this.particles[i];if(p&&p.parentNode)p.parentNode.removeChild(p);} this.particles=[]; for(i=0;i<this.symbolEls.length;i++){var s=this.symbolEls[i];if(s&&s.parentNode)s.parentNode.removeChild(s);} this.symbolEls=[]; },
    updateParticles: function(c) {
      var d={0:0.3,1:0.5,2:0.7,3:0.85,4:1.0}; var den=d[c]||0.5; if(den<0.01)return;
      var cnt=Math.round(8+den*12); var sm=1+c*0.2;
      for(var i=0;i<cnt;i++){var p=document.createElement('div');p.className='bg-particle';var sz=1+Math.random()*3;var l=3+Math.random()*94;var dr=(15+Math.random()*25)/sm;var dl=Math.random()*dr*0.8;var op=0.02+Math.random()*0.08;var isD=c>=3&&Math.random()<0.3;var co=isD?'color:rgba(180,40,40,0.6);background:rgba(180,40,40,0.6);':'';p.style.cssText='width:'+sz+'px;height:'+sz+'px;left:'+l+'%;animation-duration:'+dr+'s;animation-delay:'+dl+'s;opacity:'+op+';background:var(--theme-particle,rgba(200,180,160,0.12));'+co;this.layer.appendChild(p);this.particles.push(p);}
    },
    updateSymbols: function(af) {
      if(!af||af.length===0)return;
      var fi={cursed:'\\u2620',blessed:'\\u2726',observedByEntity:'\\uD83D\\uDC41',corrupted:'\\u25C7',rememberedByWorld:'\\u27F3',fracturedTimeline:'\\u23F3'};var seen={};
      for(var i=0;i<af.length;i++){var f=typeof af[i]==='string'?af[i]:(af[i].key||'');if(!f||seen[f])continue;seen[f]=true;var s=document.createElement('div');s.className='bg-symbol';s.textContent=fi[f]||'?';var l=8+Math.random()*84;var t=8+Math.random()*64;var d2=60+Math.random()*30;var o2=0.02+Math.random()*0.04;s.style.cssText='left:'+l+'%;top:'+t+'%;animation-duration:'+d2+'s;opacity:'+o2+';';this.symbolLayer.appendChild(s);this.symbolEls.push(s);}
    },
    updateFog: function(f) {
      if(!this.fogLayer)return;
      if(f>=4){var fl=Math.min(1,(f-3)/9);this.fogLayer.style.opacity=fl*0.15;this.fogLayer.style.display='block';this.fogLayer.style.background='radial-gradient(ellipse at 50% 60%, rgba(0,0,0,0) 30%, rgba(0,0,0,'+(fl*0.4)+') 100%)';}else{this.fogLayer.style.display='none';}
    },
    updateGlitch: function(f) {
      if(!this.glitchLayer)return;
      if(f>=8){var gl=Math.min(1,(f-7)/8);this.glitchLayer.style.opacity=gl*0.06;this.glitchLayer.style.display='block';this.glitchLayer.style.animationDuration=(3-gl*1.5).toFixed(1)+'s';}else{this.glitchLayer.style.display='none';}
    },
    refresh: function(c,a,f){this.init();this.clear();this.updateParticles(c||0);this.updateSymbols(a||[]);this.updateFog(f||1);this.updateGlitch(f||1);}
  };
  function updateBackground(corruptionLevel, activeFlags, floor) {
    _particleManager.refresh(corruptionLevel || 0, activeFlags || [], floor || 1);
  }

'''
    content = content[:r_idx] + particle_code + content[r_idx:]
    print('Mod2: _particleManager INSERTED')
else:
    print('ERROR: cannot find return block')
    # debug
    ridx2 = content.find('return {')
    print('First return { at:', ridx2)

with open(path, 'w', encoding='utf-8') as f:
    f.write(content)
print('All modifications done')