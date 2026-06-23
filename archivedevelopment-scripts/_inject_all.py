import sys
sys.stdout.reconfigure(encoding='utf-8')
path = 'D:\\AI_Work\\Codex-Game(1)\\outputs\\roguelike_game.html'
with open(path, 'r', encoding='utf-8') as f:
    content = f.read()

# === Step 1: Chinese text ===
pairs = {
    'Start Adventure': '开 始 冒 险',
    'High Risk': '高回报',
    'Normal': '普通',
    'Easy': '休闲',
    'Hard': '困难',
    'Waiting for the brave...': '等待勇者踏上旅途...',
    'The world awaits...': '世界在等待勇者的降临...',
    'Select difficulty and begin your adventure.': '选择难度，点击下方按钮开始冒险。',
    'Path of the Brave': '勇者之路',
    'Floor': '第',
    'Skills: none': '技能: 无',
    'World': '世界',
    'Stability': '稳定度',
    'Corruption': '腐化',
    'Stage': '阶段',
    'Memory': '世界记忆',
    'Expand': '展开',
    'AI Director': 'AI 导演分析',
    'Style': '风格',
    'Risk': '风险',
    'Avg Floor': '平均层',
    'Death Cause': '死因',
    'Theme': '推荐主题',
    'Enemy Bias': '难度倾向',
    'Reward Bias': '奖励倾向',
    'Risk Bias': '风险倾向',
    'Tone': '叙事基调',
    'Prompt Log': 'Prompt 日志记录',
    'AI call logs...': 'AI 调用日志将在此实时显示...',
    'Export Log': '导出日志',
    'System': '系统',
    'Welcome back, warrior': '欢迎回来，勇者',
    'No call records': '暂无调用记录',
    'Based on your history...': '根据你的过往经历...',
    'Runs:': '总闯关',
    'Win rate:': '胜率:',
    'Avg Floor:': '平均到达:',
    'Style:': '风格:',
    'None': '暂无记录',
    'Default': '默认',
    'Standard': '标准',
    'Explore': '探索',
    'Detail': '详情',
    'Balanced': '均衡发展',
    'First journey. The world is neutral.': '这是你的第一次旅程。世界对每一个新来者都保持中立\u2014\u2014但不会一直如此。',
    'Aggressive': '激进进攻',
    'Defensive': '防守反击',
}
for eng, chn in pairs.items():
    if eng in content:
        content = content.replace(eng, chn)

# find setWorldState and insert updateBackground call
idx = content.find('function setWorldState(degradationState)')
print('setWorldState at:', idx)
if idx >= 0:
    # Get function body
    func_end = content.find('\n  }\n', idx + 100)
    if func_end >= 0:
        insert_before_func_close = '''    }\n    // Update dynamic background
    if (typeof updateBackground === 'function') {
      updateBackground(degradationState.corruptionLevel, null, degradationState.floor || 1);
    }'''
        content = content[:func_end] + insert_before_func_close + '\n'
        print('setWorldState updateBackground: INSERTED')

# find UIBinding return and add updateBackground export
idx2 = content.find('    setWorldState: setWorldState,')
print('UIBinding setWorldState export at:', idx2)
if idx2 >= 0:
    nl = content.find('\n', idx2) + 1
    content = content[:nl] + '    updateBackground: updateBackground,\n' + content[nl:]
    print('UIBinding export: ADDED')

# find UIBinding return and insert _particleManager before
ret_idx = content.find('\nreturn {\n    init: init,')
print('UIBinding return at:', ret_idx)
if ret_idx >= 0:
    pm = '''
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
      var fi={cursed:String.fromCharCode(9760),blessed:String.fromCharCode(10022),observedByEntity:String.fromCharCode(128065),corrupted:String.fromCharCode(9671),rememberedByWorld:String.fromCharCode(10227),fracturedTimeline:String.fromCharCode(9203)}; var seen={};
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
    content = content[:ret_idx] + pm + content[ret_idx:]
    print('_particleManager: INSERTED')

# Also handle CSS - add particle-layer and other keyframes
css_insert = '''
/* Dynamic background particles */
.bg-particle {
  position: absolute;
  border-radius: 50%;
  bottom: -10px;
  background: var(--theme-particle, rgba(200,180,160,0.12));
  pointer-events: none;
  animation: particleFloat linear infinite;
}
.symbol-layer {
  position: fixed; top: 0; left: 0;
  width: 100%; height: 100%;
  pointer-events: none; z-index: -2; overflow: hidden;
}
@keyframes symbolFloat {
  0% { transform: translateY(0) rotate(0deg); }
  50% { transform: translateY(-20px) rotate(180deg); }
  100% { transform: translateY(0) rotate(360deg); }
}
.bg-symbol {
  position: absolute; font-size: 14px;
  animation: symbolFloat linear infinite;
  pointer-events: none; user-select: none;
  font-family: Georgia, serif;
  color: var(--theme-particle, rgba(200,180,160,0.3));
}
.fog-layer {
  position: fixed; top: 0; left: 0;
  width: 100%; height: 100%;
  pointer-events: none; z-index: -2;
  display: none; transition: opacity 1s ease;
}
@keyframes glitchFlash {
  0%, 94% { opacity: 0; }
  95% { opacity: 0.5; background: rgba(255,255,255,0.02); }
  96% { opacity: 0; }
  97% { opacity: 0.2; background: rgba(255,100,100,0.02); }
  98% { opacity: 0; }
  100% { opacity: 0; }
}
.glitch-layer {
  position: fixed; top: 0; left: 0;
  width: 100%; height: 100%;
  pointer-events: none; z-index: -2;
  display: none;
  animation: glitchFlash ease infinite;
}
'''
# Insert CSS before closing style tag
css_style_end = content.find('</style>')
if css_style_end >= 0:
    content = content[:css_style_end] + css_insert + '\n' + content[css_style_end:]
    print('CSS rules: INSERTED')

with open(path, 'w', encoding='utf-8') as f:
    f.write(content)
print('All modifications applied. Size:', len(content))