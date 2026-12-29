'use strict';

/* ==================== 功能 ====================
 * 接线表 —— 事件 → 做什么。一行一句话："谁发生了 → 做哪件事"。
 *
 * 怎么用：public/boot/6/1/readData.js 读进来；6/3 的 wireEvents 把它挂到事件上。
 * 字段：on 事件名（发事件的那边写什么，这里就写什么）
 *       do 动作名（play = 播一段音）
 *       动作自己的参数（play 要 sound 素材名，可选 minGap 毫秒）
 * 约定：这里不认识人物、不认识音效，只认事件名和动作名。
 * ==============================================*/

module.exports = [
  {
    on: 'player.arrive',
    do: 'play',
    sound: 'step',
  },

  // 通用音效事件：参数就是音效名（以后加音效只加 sound.js 一行）
  { on: 'sound.play', do: 'sound' },

  // 触摸：按下 → 抓起来；拖动 → 跟手；抬起 → 松手（回原位）
  { on: 'touch.down', do: 'grab' },
  { on: 'touch.move', do: 'follow' },
  { on: 'touch.up', do: 'place' },

  // 点一下（没拖动）：转发成行里写的事件；再接到刷新逻辑
  { on: 'touch.tap', do: 'tap' },
  { on: 'shop.refresh', do: 'refresh' },
  { on: 'battle.start', do: 'battleStart' },

  // 人物到格 → 那格有武器就打一发
  { on: 'player.arrive', do: 'shoot' },

  // 一波清完 → 缩回原样 + 商店回来 + 三张卡换新
  { on: 'wave.clear', do: 'waveClear' },
];
