'use strict';

/* ==================== 功能 ====================
 * 怪物数据 —— 每种怪：图 + 血量 + 速度 + 掉落 + 走路动画。
 *
 * 怎么用：波次表按 name 引用这里；点开始战斗后由 6/3 生成。
 * 字段：frame 是帧名前缀（图集里 9591-walk1_00… 这一串按前缀取，排序后循环播）
 *       fps 每秒几帧；hp 血量；speed 像素/秒；coin 掉落银币；imgW 身体宽（相对屏宽）
 *       attackGap 贴到篝火后多久啃一口（毫秒）；damage 每口扣几点耐久
 * 约定：monster: true 的行是模板，不在场景里直接画；layer 15（卡牌之上、人物之下）
 * ==============================================*/

module.exports = {
  common: {
    monster: true,
    layer: 15,
    part: 'field',
    image: 'public/assets/合图/怪物精灵图.png',
    frames: 'monster',
  },

  rows: [
    { name: 'slime', frame: '9591-walk1', fps: 10, hp: 20, speed: 70, coin: 1, imgW: 0.15, attackGap: 1200, damage: 1 },
    { name: 'bat',   frame: '9591-walk1', fps: 14, hp: 10, speed: 150, coin: 2, imgW: 0.2, attackGap: 800, damage: 1 },
    { name: 'elite', frame: '9591-walk1', fps: 10, hp: 60, speed: 60, coin: 4, imgW: 0.3, attackGap: 1200, damage: 2 },
    { name: 'boss',  frame: '9591-walk2', fps: 10, hp: 300, speed: 45, coin: 10, imgW: 0.4, attackGap: 1500, damage: 5 },
  ],
};
