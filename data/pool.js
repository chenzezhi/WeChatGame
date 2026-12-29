'use strict';

/* ==================== 功能 ====================
 * 卡池 —— 刷新时能抽到的武器图标（一行一个帧名）。
 *
 * 怎么用：public/boot/6/1/readData.js 读进来；写 pool: true 的行就是可选之一。
 * 约定：图标都来自图集 prop（武器和格子底座.png）；加一把武器 = 这里加一行。
 * ==============================================*/

module.exports = {
  common: {
    name: 'pool*',
    pool: true,
  },

  rows: [
    { frame: 'prop_icon_281' },   // 旋转镖
    { frame: 'prop_icon_252' },   // 弓箭
    { frame: 'prop_icon_132' },   // 地雷
    { frame: 'prop_icon_144' },   // 诸葛弩
    { frame: 'prop_icon_151' },   // 符咒
    { frame: 'prop_icon_204' },   // 八卦
    { frame: 'prop_icon_124' },   // 匕首
    { frame: 'prop_icon_263' },   // 旗子
    { frame: 'prop_icon_165' },   // 棋子
    { frame: 'prop_icon_133' },   // 分身
    { frame: 'prop_icon_283' },   // 拳头
    { frame: 'prop_icon_411' },   // 肱二头肌
  ],
};
