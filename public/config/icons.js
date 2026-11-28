'use strict';

/* ==================== 功能 ====================
 * 图标配置 —— 只放路径
 *
 * 把美术切的单张 png 接到游戏里。图没加载好时会自动退回代码画的形状，
 * 所以少一张图也不会崩。
 * ==============================================*/

/* ==================== 用法 ====================
 * const ICONS = require('../config/icons.js');
 * Icons.load(ICONS);                                  // 启动时加载
 * Icons.draw(ctx, 'coin', cx, cy, size);              // 返回是否画成功
 * ==============================================*/

module.exports = {
  // 银币：HUD、卡牌价格、宝箱价格
  coin: 'src/assets/银币.png',

  // 生命值：篝火右下角的耐久
  heart: 'src/assets/生命值.png',

  // 武器图标（备用，卡牌还是用代码画的形状）
  weapon: 'src/assets/武器1.png',

  // 叉子（备用）
  fork: 'src/assets/叉1.png',

  // 战斗图标（开始战斗按钮用）
  combat: 'src/assets/战斗.png',

  // 返回箭头
  back: 'src/assets/返回.png',

  // 齿轮：左上角菜单按钮
  gear: 'src/assets/齿轮.png',

  // 菜单窗口背景图（暂时没用，想换成图片面板时接上）
  menuBg: 'src/assets/菜单背景图.png',

  // 振动图标（备用）
  vibrate: 'src/assets/振动.png',

  // 设置菜单里的两条滑条图标
  music: 'src/assets/游戏音乐.png',
  sfx: 'src/assets/游戏音效.png',

  // 完整角色图（暂时没用，以后换人物时用）
  girl: 'src/assets/小女孩.png',
};
