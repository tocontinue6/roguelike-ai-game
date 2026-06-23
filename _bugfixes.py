import sys
sys.stdout.reconfigure(encoding='utf-8')
path = 'D:\\AI_Work\\Codex-Game(1)\\outputs\\roguelike_game.html'
with open(path, 'r', encoding='utf-8') as f:
    content = f.read()

changes = []

# ======================
# FIX 1: floorLoop 中缺少 advanceEvent 和 nextFloor 调用
# ======================
# 在 gs.advanceEvent() 之前，floorLoop 的 handleAdventure 和 handleBattle 之后
# 实际在 floorLoop 的事件处理末尾需要调用 gs.advanceEvent()

# 找到 floorLoop 中 "GameDirector.onEventCompleted();" 的后面 - 这是每事件处理完的标志
fix1_old = '''      GameDirector.onEventCompleted();

      // 检查死亡'''
fix1_new = '''      // 推进事件计数（修复：缺少advanceEvent导致不进入下一关）
      gs.advanceEvent();

      GameDirector.onEventCompleted();

      // 检查死亡'''

if fix1_old in content:
    content = content.replace(fix1_old, fix1_new)
    changes.append('Fix1: advanceEvent added to floorLoop')
else:
    changes.append('Fix1: pattern not found')

# ======================
# FIX 2: floorLoop 的 for 循环结束后，调用下一关
# ======================
# 在 "// 过关" 注释处，需要调用 gs.nextFloor()
fix2_old = '''    // 过关
    if (!gs.isGameOver && gs.isFloorComplete()) {
      await handleFloorClear(gs);
    }'''
fix2_new = '''    // 过关
    if (!gs.isGameOver && gs.isFloorComplete()) {
      await handleFloorClear(gs);
      // 推进到下一关（修复：缺少nextFloor导致永远停在第一关）
      GameDirector.onFloorCleared();
      gs.nextFloor();
      UIBinding.renderPlayer();
      UIBinding.addLog("🏁 进入第 " + gs.floor + " 关！");
    }'''

if fix2_old in content:
    content = content.replace(fix2_old, fix2_new)
    changes.append('Fix2: nextFloor added after floor clear')
else:
    changes.append('Fix2: pattern not found')

# ======================
# FIX 3: 日志区域白色背景修复
# ======================
fix3_old = '#logArea{max-height:250px;overflow-y:auto}'
fix3_new = '#logArea{max-height:250px;overflow-y:auto;background:transparent;color:#6a7a9a}'

if fix3_old in content:
    content = content.replace(fix3_old, fix3_new)
    changes.append('Fix3: logArea background transparent')
else:
    changes.append('Fix3: pattern not found')

# Also fix .log-entry
fix3b_old = '.log-entry{font-size:12px;color:#6a7a9a;line-height:1.6;padding:1px 0;border-bottom:1px solid rgba(255,255,255,0.02)}'
fix3b_new = '.log-entry{font-size:12px;color:#6a7a9a;line-height:1.6;padding:1px 0;border-bottom:1px solid rgba(255,255,255,0.02);background:transparent}'

if fix3b_old in content:
    content = content.replace(fix3b_old, fix3b_new)
    changes.append('Fix3b: log-entry transparent')
else:
    changes.append('Fix3b: pattern not found')

# ======================
# FIX 4: floorLoop 中每个事件触发 updateBackground
# ======================
fix4_old = '''      if (sceneState) {
        UIBinding.setWorldState(sceneState);
      }

      // 动态难度'''
fix4_new = '''      if (sceneState) {
        UIBinding.setWorldState(sceneState);
      }

      // 触发动态背景更新（修复：背景不随进程变化）
      var _bgState = GameDirector.getDegradationState();
      if (_bgState && typeof UIBinding.updateBackground === 'function') {
        var _activeFlags = GameDirector.getWorldMemoryFlags();
        UIBinding.updateBackground(_bgState.corruptionLevel, _activeFlags, gs.floor);
      }

      // 动态难度'''

if fix4_old in content:
    content = content.replace(fix4_old, fix4_new)
    changes.append('Fix4: updateBackground called in floorLoop')
else:
    changes.append('Fix4: pattern not found')

# ======================
# FIX 5: 增强事件模板池随机性 — 加入更多 AI 风格的动态组合
# ======================
# 找到 THEME_POOLS 定义
fix5_old_start = content.find('const THEME_POOLS')
fix5_old_end = content.find('function getRandomTheme')

# 只在找到确切位置时才替换
if fix5_old_start >= 0 and fix5_old_end >= 0:
    # 完全替换 THEME_POOLS 为更丰富的版本
    new_pools = '''const THEME_POOLS = {
    ruins: {
      name: '遗迹',
      desc: '古老的废墟中埋藏着失落的秘密',
      templates: [
        {
          title: '尘封宝箱',
          description: '倒塌的石柱间弥漫着千年的尘埃。一缕月光从穹顶裂缝漏下，照亮了墙角的宝箱——锁头上刻着古老的符文，仿佛在低语什么。',
          choices: [
            { text: '轻手轻脚打开', reward: { hp: 0, atk: 2, def: 1 }, risk: {}, flavor: '宝箱里是一把泛着微光的匕首，刃面上刻着「黄昏之吻」。入手一片冰凉，仿佛在提醒你——每一件宝物都有它的故事。' },
            { text: '用剑柄砸碎锁头', reward: { hp: 0, atk: 5, def: 0 }, risk: { hp: -8 }, flavor: '锁头碎裂的瞬间，一股黑烟从宝箱中涌出。你感到一阵窒息——但手中多了一把锋利的短剑。' },
            { text: '绕道离开', reward: { hp: 3 }, risk: {}, flavor: '你选择了更安全的道路。背后的宝箱在月光下渐渐暗淡。' },
          ]
        },
        {
          title: '破碎石碑',
          description: '一块巨大的石碑从中间断裂，两半分别倒向两侧。碑面上刻满了你看不懂的文字，但你能感受到其中蕴含的力量。',
          choices: [
            { text: '触摸石碑感受力量', reward: { hp: 0, atk: 3, def: 0 }, risk: { hp: -5 }, flavor: '指尖触碰石碑的瞬间，大量信息涌入你的脑海。你的身体在颤抖——但这种力量是真实的。' },
            { text: '尝试解读文字', reward: { hp: 0, atk: 0, def: 3 }, risk: {}, flavor: '你花了很长时间才辨认出几个词：「守护」，「永恒」，「封印」。一股暖流从石碑流向你。' },
            { text: '用石碑碎片加固护甲', reward: { hp: 0, atk: 0, def: 5 }, risk: {}, flavor: '你挑选了几块坚硬的碎片，绑在护甲的关键部位。虽然粗糙，但确实更坚固了。' },
          ]
        },
        {
          title: '迷失者的遗物',
          description: '一具穿着锈蚀铠甲的骸骨靠在墙边，手中握着一封未写完的信。旁边的地上散落着几件装备。',
          choices: [
            { text: '拿走装备', reward: { hp: 0, atk: 4, def: 2 }, risk: { hp: -3 }, flavor: '装备上还残留着原主人的气息。你感到一阵歉意，但在这世界里，生存才是第一位的。' },
            { text: '安葬骸骨', reward: { hp: 15 }, risk: {}, flavor: '你用手挖了一个浅坑，将骸骨安葬。埋下时你说了句「安息吧」。转过身时，你感到心中平静了许多。' },
            { text: '阅读信件', reward: { hp: 5, atk: 1 }, risk: {}, flavor: '信中写的是一个关于家人的故事。你沉默了片刻，将信件折好放进口袋。' },
          ]
        },
        {
          title: '暗室中的低语',
          description: '一间完全黑暗的房间里，你听到多个声音在同时低语。它们似乎在争论着什么……',
          choices: [
            { text: '倾听低语', reward: { hp: 0, atk: 6, def: 0 }, risk: { hp: -10 }, flavor: '低语声钻入你的脑海，带来了古老的战斗技巧。但这些知识也留下了一丝疯狂。' },
            { text: '大声喝退它们', reward: { hp: 0, atk: 0, def: 4 }, risk: {}, flavor: '你的吼声在房间里回荡，低语声瞬间消失。取而代之的是一片宁静——和一股守护的力量。' },
            { text: '点燃火把照明', reward: { hp: 8 }, risk: {}, flavor: '火光驱散了黑暗和低语。你发现这只是一个普通的空房间——但你的安全感回来了。' },
          ]
        },
        {
          title: '悬空的阶梯',
          description: '一段石阶悬浮在深渊之上，每一级台阶都刻着不同的符文。有些符文在发光，有些已经暗淡。',
          choices: [
            { text: '踩着发光的台阶走', reward: { hp: 0, atk: 2, def: 2 }, risk: {}, flavor: '发光的台阶很稳固。走到一半时，你感到一股力量从脚下涌入体内。' },
            { text: '尝试所有台阶', reward: { hp: 0, atk: 4, def: 4 }, risk: { hp: -12 }, flavor: '有一块暗淡的台阶在你踩上去时碎裂了。你几乎坠入深渊，但在最后一刻抓住了边缘——手中还握着一块发光的符文石。' },
            { text: '绕路走', reward: { hp: 5 }, risk: {}, flavor: '你沿着悬崖边缘慢慢绕行。虽然花了更多时间，但至少安全。' },
          ]
        },
        {
          title: '回音之井',
          description: '一口深不见底的古井，当你靠近时，井中传来了你自己的回音——但回音说的内容和你刚才想的完全一样。',
          choices: [
            { text: '向井中呼喊', reward: { hp: 10 }, risk: { hp: -5 }, flavor: '井中的回音增强了你的声音，化作一股声波反弹回来。你被震得后退几步，但体内充满了活力。' },
            { text: '扔下一块石头', reward: { hp: 0, atk: 3 }, risk: {}, flavor: '石头落入井中，很久很久才传来落地的声音。随之上涌的是一股幽绿色的光——你的武器沾染了这种光。' },
            { text: '仔细听回音', reward: { hp: 0, def: 4 }, risk: {}, flavor: '你发现在回音中藏着另一种声音——像是某种古老的守护咒语。你默默记下了它。' },
          ]
        },
        {
          title: '符文锻造台',
          description: '一个仍在运作的锻造台，炉火是蓝色的。旁边的工具上刻满了符文，锤子自己在一上一下地敲打着空气。',
          choices: [
            { text: '锻造武器', reward: { hp: 0, atk: 8, def: 0 }, risk: { hp: -6 }, flavor: '你抓起锤子，符文的力量引导你的动作。武器成形时发出了嗡鸣——但也灼伤了你的手。' },
            { text: '锻造护甲', reward: { hp: 0, atk: 0, def: 6 }, risk: { hp: -4 }, flavor: '护甲在符文中淬火，发出了耀眼的光芒。穿上的瞬间，你感到一层无形的屏障包裹着你。' },
            { text: '吸取炉火的力量', reward: { hp: 12 }, risk: {}, flavor: '蓝色的火焰跳动着融入你的身体。你感到一阵温暖——疲惫消失了。' },
          ]
        },
      ]
    },
    curse: {
      name: '诅咒',
      desc: '不祥的诅咒笼罩着这片区域',
      templates: [
        {
          title: '黑色祭坛',
          description: '一座由黑曜石砌成的祭坛，表面流淌着暗红色的液体。祭坛周围散落着动物的骨骸。',
          choices: [
            { text: '献上自己的血液', reward: { hp: 0, atk: 5, def: 0 }, risk: { hp: -10 }, flavor: '你割破手指，血液滴在祭坛上瞬间蒸发。祭坛震颤起来，一股黑色的力量涌入你的武器。' },
            { text: '摧毁祭坛', reward: { hp: 0, atk: 0, def: 3 }, risk: { hp: -6 }, flavor: '你用尽全力砸向祭坛，黑色碎石飞溅。祭坛崩塌的瞬间，一股冲击波将你推开——但你感到诅咒被削弱了。' },
            { text: '快速离开', reward: { hp: 0 }, risk: {}, flavor: '你转身就走。背后的祭坛发出了一声低沉的叹息。' },
          ]
        },
        {
          title: '被附身的雕像',
          description: '一尊和真人等高的石像，面部表情扭曲，眼中闪烁着不祥的红光。当你注视它时，它似乎也在注视你。',
          choices: [
            { text: '对视回去', reward: { hp: 0, atk: 4, def: 0 }, risk: { hp: -8 }, flavor: '你和雕像对视的瞬间，脑海中闪过无数血腥的画面。但你从中学会了战斗的技巧——代价是一阵剧烈的头痛。' },
            { text: '用布盖住雕像', reward: { hp: 0, atk: 0, def: 2 }, risk: {}, flavor: '你脱下外套盖住了雕像的头部。红光被遮住了，房间里的压迫感也随之消失。' },
            { text: '砸碎雕像', reward: { hp: 0, atk: 2, def: 4 }, risk: { hp: -5 }, flavor: '雕像碎裂时，一块红色的晶石滚落到你脚边。你捡起它，感受到其中蕴含的双重力量——攻击与防御。' },
          ]
        },
        {
          title: '哀嚎的墙壁',
          description: '一段墙壁上镶嵌着几十张痛苦的人脸浮雕，每一张都在发出微弱的哀嚎声。墙根处有一行字：「倾听者得见真理」。',
          choices: [
            { text: '倾听墙的低语', reward: { hp: 0, atk: 7, def: 0 }, risk: { hp: -12 }, flavor: '你贴近墙壁，哀嚎声突然变得清晰。你听到了世界的秘密——也听到了自己的死法之一。' },
            { text: '用泥土堵住耳朵', reward: { hp: 0, def: 5 }, risk: {}, flavor: '你堵住耳朵，哀嚎声变得模糊。但你感到一种奇异的保护力量包裹着你。' },
            { text: '在墙前冥想', reward: { hp: 10 }, risk: {}, flavor: '你盘腿坐下，在哀嚎声中寻找平静。渐渐地，哀嚎声变成了诵经声——你的伤口在愈合。' },
          ]
        },
      ]
    },
    merchant: {
      name: '商人',
      desc: '神秘的商人出现在你的旅途中',
      templates: [
        {
          title: '迷雾商人',
          description: '浓雾中走出一位穿着斗篷的身影，面前摆着一张破旧的毯子，上面放着几件发光的物品。他抬起头，露出一张没有五官的脸。',
          choices: [
            { text: '用血量交换攻击', reward: { hp: -10, atk: 6 }, risk: {}, flavor: '商人伸出干枯的手，从你身上抽取了什么。你感到一阵虚弱，但同时武器变重了。' },
            { text: '用防御交换血量', reward: { hp: 15, def: -3 }, risk: {}, flavor: '商人点了点头，你的护甲上出现了一道裂痕——但你的生命力明显增强了。' },
            { text: '拒绝交易', reward: { hp: 3 }, risk: {}, flavor: '商人沉默地收起物品，消失在雾中。你在原地找到了一瓶被遗忘的治疗药水。' },
          ]
        },
        {
          title: '游荡的炼金术士',
          description: '一个背着巨大药水罐的炼金术士正在路边休息。他看到你后热情地招手：「来尝尝我的新配方！」',
          choices: [
            { text: '喝下红色药水', reward: { hp: 20 }, risk: { hp: -5 }, flavor: '药水入口甘甜，随即化作烈火。你咳出几口黑烟——但感觉脱胎换骨了。' },
            { text: '喝下蓝色药水', reward: { hp: 0, atk: 4, def: 4 }, risk: {}, flavor: '药水冰冷刺骨，但你感到体内涌出新的力量。炼金术士满意地点了点头。' },
            { text: '婉拒并离开', reward: { hp: 5 }, risk: {}, flavor: '你礼貌地拒绝了。炼金术士耸耸肩，自言自语地继续赶路。你在原地找到了一株药草。' },
          ]
        },
        {
          title: '黑暗拍卖会',
          description: '一个地下洞穴里正在举行秘密拍卖。主持人的声音沙哑而低沉：「下一件拍品——来自深渊的碎片……」',
          choices: [
            { text: '出价血量竞拍', reward: { hp: -15, atk: 8 }, risk: {}, flavor: '你喊出了高价。主持人敲下锤子，一块黑色的碎片飞到你手中——冰冷，但充满力量。' },
            { text: '用技能知识交换', reward: { atk: 0, def: 0 }, risk: {}, flavor: '你分享了你在旅途中学会的一个技能。主持人摇头说「不够」，你什么都没得到。' },
            { text: '趁乱偷一件', reward: { hp: 0, atk: 3, def: 2 }, risk: { hp: -8 }, flavor: '你趁着竞价激烈时顺走了一件小物品。出门时被发现了，挨了一记黑棍——但物品还在。' },
          ]
        },
      ]
    },
    blessing: {
      name: '祝福',
      desc: '神圣的力量在此显现',
      templates: [
        {
          title: '光之泉',
          description: '一汪散发着柔和金光的泉水在岩石间静静流淌。泉水散发着温暖的气息，周围的花朵在寒冬中盛开。',
          choices: [
            { text: '饮用泉水', reward: { hp: 20 }, risk: {}, flavor: '泉水入口甘甜温暖。你感到体内的伤口在愈合，疲惫一扫而空。' },
            { text: '在泉水中沐浴', reward: { hp: 30, maxHp: 5 }, risk: {}, flavor: '你走进泉水中，金色的光芒包裹着你的全身。走出来时，你仿佛脱胎换骨。' },
            { text: '取一些泉水带走', reward: { hp: 10 }, risk: {}, flavor: '你用空瓶装了一些泉水。即使离开泉源，瓶中的水依然散发着微弱的金光。' },
          ]
        },
        {
          title: '神谕石碑',
          description: '一块巨大的白玉石碑矗立在你的面前，碑面上流淌着金色的文字。一股温暖的力量从石碑中散发出来。',
          choices: [
            { text: '触碰石碑接受祝福', reward: { hp: 0, atk: 3, def: 3 }, risk: {}, flavor: '你触碰石碑的瞬间，金色的文字化作光芒流入你的身体。你感到了前所未有的力量。' },
            { text: '跪拜祈祷', reward: { hp: 15, maxHp: 10 }, risk: {}, flavor: '你跪下的那一刻，一道光柱从天而降。你听到一个温柔的声音：「继续前进。」' },
            { text: '在碑前冥想片刻', reward: { hp: 10 }, risk: {}, flavor: '你在石碑前静坐。醒来时，你发现身上的伤口已经愈合了大半。' },
          ]
        },
        {
          title: '守护灵',
          description: '一个半透明的灵体漂浮在你面前，它的轮廓像一只巨大的狼。它安静地注视着你，似乎在等待什么。',
          choices: [
            { text: '伸出手表示友好', reward: { hp: 0, atk: 2, def: 4 }, risk: {}, flavor: '灵狼低下头蹭了蹭你的手。你感到一股守护的力量缠绕在你的身边。' },
            { text: '跟随灵狼', reward: { hp: 12 }, risk: {}, flavor: '灵狼带你找到了一处隐蔽的草药丛。它低吼一声，消失在了空气中。' },
            { text: '向灵狼鞠躬', reward: { hp: 0, def: 6 }, risk: {}, flavor: '灵狼点了点头，化作光点消散在你的护甲上。你感到护甲变得像狼的皮毛一样坚韧。' },
          ]
        },
      ]
    },
    calamity: {
      name: '灾变',
      desc: '世界的崩坏正在加速',
      templates: [
        {
          title: '地裂',
          description: '大地突然裂开，岩浆从裂缝中喷涌而出。整个地面在剧烈震动，你必须立刻做出反应。',
          choices: [
            { text: '跳向安全地带', reward: { hp: 0, atk: 0, def: 2 }, risk: { hp: -8 }, flavor: '你奋力一跃，落在了裂缝的对面。脚下的岩石还在崩塌，但你活下来了。' },
            { text: '用武器插入岩壁固定自己', reward: { hp: 0, atk: 0, def: 5 }, risk: {}, flavor: '你的武器深深地插入了岩壁。岩浆在你脚下流过，但你稳住了。武器上沾满了熔岩的力量。' },
            { text: '引导岩浆的能量', reward: { hp: 0, atk: 6 }, risk: { hp: -10 }, flavor: '你冒险将手伸向岩浆，在烧伤的同时吸取了其中的火焰之力。你的武器在燃烧。' },
          ]
        },
        {
          title: '天空碎裂',
          description: '天空出现了巨大的裂缝，裂缝中露出了一片翻涌的混沌。紫色的闪电不断劈向地面。',
          choices: [
            { text: '寻找掩体', reward: { hp: 0, def: 4 }, risk: {}, flavor: '你躲在一块巨大的岩石下。闪电劈在周围，但你安全了——岩石上留下了紫色的结晶。' },
            { text: '尝试捕捉闪电', reward: { hp: 0, atk: 8, def: 0 }, risk: { hp: -15 }, flavor: '你举起武器对准天空。一道闪电精准地劈中你的武器——你全身麻痹，但武器充满了雷电之力。' },
            { text: '逃跑', reward: { hp: 5 }, risk: {}, flavor: '你拼命跑出了这片区域。回头望去，裂缝正在扩大。' },
          ]
        },
        {
          title: '重力异常',
          description: '你突然漂浮了起来。周围的碎石、植物、甚至连水珠都悬浮在半空中。物理法则在这里失效了。',
          choices: [
            { text: '利用漂浮移动', reward: { hp: 0, atk: 3, def: 3 }, risk: {}, flavor: '你学会了在失重中控制身体。这种技巧对你的战斗方式大有启发。' },
            { text: '抓住漂浮的石块', reward: { hp: 0, atk: 2 }, risk: { hp: -4 }, flavor: '你抓住了一块漂浮的矿石，它在发光。但矿石边缘锋利，割伤了你的手。' },
            { text: '等重力恢复', reward: { hp: 8 }, risk: {}, flavor: '你闭眼等待。几分钟后，你重重地摔回地面——但落地时你发现自己竟然毫发无伤。' },
          ]
        },
      ]
    },
    dream: {
      name: '梦境',
      desc: '现实与梦境的边界正在模糊',
      templates: [
        {
          title: '镜中倒影',
          description: '一面巨大的镜子挡住了去路。镜中的你并不在模仿你的动作——他在做完全不同的事。他似乎在对你说话，但你听不到声音。',
          choices: [
            { text: '触碰镜面', reward: { hp: 0, atk: 5, def: 0 }, risk: { hp: -6 }, flavor: '你的手指穿过镜面，镜中的你一把抓住了你的手。一股陌生的战斗记忆流入了你的体内。' },
            { text: '打破镜子', reward: { hp: 0, def: 4 }, risk: {}, flavor: '镜子碎裂的瞬间，每一片碎片都映出了你不同的人生。你从中看到了守护的意义。' },
            { text: '模仿镜中的动作', reward: { hp: 8 }, risk: {}, flavor: '你开始模仿镜中自己的动作——那是一种古老的治愈之舞。你的身体随着舞动而恢复。' },
          ]
        },
        {
          title: '无尽阶梯',
          description: '一段螺旋阶梯无限延伸，上行和下行都没有尽头。阶梯两侧是虚无的星空。你感到自己既在上行也在下行。',
          choices: [
            { text: '向上走', reward: { hp: 0, atk: 4, def: 0 }, risk: { hp: -5 }, flavor: '你向上走了很久很久。阶梯终于到了尽头——一扇门后是更强大的自己。' },
            { text: '向下走', reward: { hp: 0, atk: 0, def: 4 }, risk: { hp: -5 }, flavor: '向下走了不知多久，你来到了一个空无一物的房间。房间中央有一颗跳动的心脏——世界的。' },
            { text: '坐在阶梯上', reward: { hp: 12 }, risk: {}, flavor: '你在阶梯上坐下。星空在你周围旋转——时间仿佛停止了。醒来时，你的伤口都已愈合。' },
          ]
        },
        {
          title: '时间沙漏',
          description: '一个巨大的沙漏悬浮在房间中央，沙粒在倒流。房间里的空气似乎在随着沙粒一起回溯。',
          choices: [
            { text: '反转沙漏', reward: { hp: 0, atk: 3, def: 3 }, risk: { hp: -8 }, flavor: '你用力旋转沙漏。时间剧烈波动，你在一瞬间看到了无数种未来——每种都教会了你一些东西。' },
            { text: '收集倒流的沙粒', reward: { hp: 10 }, risk: {}, flavor: '你接住了一些倒流的沙粒。它们在你手中化作温暖的光，治愈了你的创伤。' },
            { text: '打碎沙漏', reward: { hp: 0, atk: 6 }, risk: { hp: -10 }, flavor: '沙漏碎裂的瞬间，时间之力爆发。你被抛入时间乱流——出来时，你的武器变得异常锋利。' },
          ]
        },
      ]
    },
    abyss: {
      name: '深渊',
      desc: '深渊在凝视着你',
      templates: [
        {
          title: '虚空裂隙',
          description: '一道黑色的裂隙凭空出现，裂隙中传出不属于这个世界的声音。裂隙边缘在缓缓扩大。',
          choices: [
            { text: '向裂隙中伸出手', reward: { hp: 0, atk: 7, def: 0 }, risk: { hp: -12 }, flavor: '你把手伸入裂隙，有什么东西握住了你的手。你抽回手时，手中多了一把暗色的武器——但手臂上留下了黑色的纹路。' },
            { text: '封印裂隙', reward: { hp: 0, def: 5 }, risk: { hp: -5 }, flavor: '你用自己的力量强行封印裂隙。裂隙缩小了，但你消耗了大量体力。' },
            { text: '仔细观察裂隙', reward: { hp: 0, atk: 2, def: 2 }, risk: {}, flavor: '你盯着裂隙看了太久——你感到自己正在被观察。但你从缝隙中看到了这个世界的底层逻辑。' },
          ]
        },
        {
          title: '深渊的低语',
          description: '四面八方传来低语声，声音重叠在一起形成一种诡异的和声。地面开始浮现出黑色的文字。',
          choices: [
            { text: '回应低语', reward: { hp: 0, atk: 6, def: 0 }, risk: { hp: -15 }, flavor: '你开口回应。低语声突然变得清晰——你在和深渊对话。你获得了力量，但也付出了理智的代价。' },
            { text: '高声念诵光明咒语', reward: { hp: 0, def: 6 }, risk: {}, flavor: '你的声音压制了低语。黑色文字退去，一道微弱但坚定的光芒笼罩了你。' },
            { text: '堵住耳朵', reward: { hp: 8 }, risk: {}, flavor: '你用力堵住耳朵逃离了这片区域。低语声渐渐远去，你的心跳恢复了正常。' },
          ]
        },
        {
          title: '深渊之眼',
          description: '一只巨大无比的眼睛在虚空中睁开，瞳孔直直地盯着你。眼睛周围的触须缓慢地蠕动着。',
          choices: [
            { text: '与眼睛对视', reward: { hp: 0, atk: 8, def: 0 }, risk: { hp: -12 }, flavor: '你和深渊之眼对视了整整五秒。你看到了深渊——而深渊也看透了你。你的武器沾染了虚空的力量。' },
            { text: '攻击眼睛', reward: { hp: 0, atk: 0, def: 4 }, risk: { hp: -8 }, flavor: '你全力攻击那只眼睛。它闭上的瞬间，一股黑暗的冲击波将你击飞——但你的护甲吸收了部分力量。' },
            { text: '闭眼后退', reward: { hp: 6 }, risk: {}, flavor: '你闭上眼睛，一步步后退。你能感到那只眼睛一直盯着你——但你没有回头。' },
          ]
        },
      ]
    },
  };

  // 主题名称 -> key 映射
  const THEME_MAP = {
    '遗迹': 'ruins', '诅咒': 'curse', '商人': 'merchant',
    '祝福': 'blessing', '灾变': 'calamity',
    '梦境': 'dream', '深渊': 'abyss',
  };
'''

    content = content[:fix5_old_start] + new_pools + content[fix5_old_end:]
    changes.append('Fix5: THEME_POOLS expanded with 20+ unique events')
else:
    changes.append('Fix5: THEME_POOLS not found')

for c in changes:
    print(c)

with open(path, 'w', encoding='utf-8') as f:
    f.write(content)
print('All fixes applied.')