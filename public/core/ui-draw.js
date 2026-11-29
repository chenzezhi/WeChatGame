'use strict';

/* ==================== 功能 ====================
 * UiDraw —— 战斗界面的通用绘制
 *
 * 宝箱、价格、免费标签、按钮。都是「给坐标就画」的纯函数，
 * 不依赖任何游戏状态，所以从 battle-view 里拆出来。
 * ==============================================*/

/* ==================== 用法 ====================
 * const UiDraw = require('./ui-draw.js');
 * UiDraw.drawButton(ctx, btn, bg, cost, affordable, iconKey);
 * ==============================================*/

const { COLOR, roundRectPath, drawCoin } = require('./shapes.js');
const Icons = require('./icons.js');

// 画一个宝箱
// tier - 0 铜 / 1 银 / 2 金
function drawChest(ctx, slot, tier, price, coins) {
  const themes = [
    { body: '#8a5a2b', lid: '#a06a33', band: '#d9a441' },
    { body: '#8f97a3', lid: '#aab3c0', band: '#e6edf5' },
    { body: '#b8860b', lid: '#d9a520', band: '#ffe680' },
  ];
  const th = themes[tier] || themes[0];

  const w = slot.w * 0.62;
  const h = slot.h * 0.5;
  const x = slot.x + (slot.w - w) / 2;
  const y = slot.y + slot.h * 0.18;

  // 箱体
  ctx.fillStyle = th.body;
  roundRectPath(ctx, x, y + h * 0.34, w, h * 0.66, w * 0.06);
  ctx.fill();

  // 箱盖
  ctx.fillStyle = th.lid;
  roundRectPath(ctx, x - w * 0.03, y, w * 1.06, h * 0.42, w * 0.06);
  ctx.fill();

  // 锁扣
  ctx.fillStyle = th.band;
  roundRectPath(ctx, x + w * 0.42, y + h * 0.28, w * 0.16, h * 0.36, w * 0.04);
  ctx.fill();

  // 名字
  const size = Math.max(10, Math.round(slot.w * 0.13));
  ctx.font = 'bold ' + size + 'px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = 'rgba(240,244,250,0.95)';
  ctx.fillText(['初级', '中级', '高级'][tier] || '', slot.x + slot.w / 2, slot.y + slot.h * 0.1);

  // 价格
  const iconR = size * 0.42;
  const numText = String(price);
  const numW = ctx.measureText(numText).width;
  const gap = size * 0.28;
  const total = iconR * 2 + gap + numW;
  const px = slot.x + (slot.w - total) / 2;
  const py = slot.y + slot.h * 0.86;

  drawCoin(ctx, px + iconR, py, iconR);

  ctx.textAlign = 'left';
  ctx.fillStyle = coins >= price ? 'rgba(240,244,250,0.95)' : '#ff6a6a';
  ctx.fillText(numText, px + iconR * 2 + gap, py);
}

// 画商店外壳：先垫一层不透明底，再把图片 cover 进去。
// 垫底是为了防两种情况：图片带透明区（背景草地会透上来）、图片还没加载完

// 画槽位下方的价格：银币图标 + 数字，钱不够变红
// slot - 商店槽位 { x, y, w, h, price }
function drawSlotPrice(ctx, slot, coins) {
  if (!slot.price) return;

  const afford = coins >= slot.price;
  const fontSize = Math.max(10, Math.round(slot.h * 0.17));
  const iconR = fontSize * 0.45;
  const numText = String(slot.price);

  ctx.font = 'bold ' + fontSize + 'px sans-serif';
  ctx.textBaseline = 'middle';
  const numW = ctx.measureText(numText).width;

  const gap = fontSize * 0.3;
  const totalW = iconR * 2 + gap + numW;
  const startX = slot.x + (slot.w - totalW) / 2;
  const y = slot.y + slot.h * 0.84;

  drawCoin(ctx, startX + iconR, y, iconR);

  ctx.textAlign = 'left';
  ctx.fillStyle = afford ? COLOR.btnText : COLOR.btnTextOff;
  ctx.fillText(numText, startX + iconR * 2 + gap, y);
}

// 拖拽时在顶部居中显示这张卡的属性；拖到垃圾桶上就改成显示能卖多少钱
// def - 卡牌表里的一行

// 抽到的卡，价格位显示「免费」
function drawFreeLabel(ctx, slot) {
  const size = Math.max(10, Math.round(slot.h * 0.17));
  ctx.font = 'bold ' + size + 'px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#8fe0a8';
  ctx.fillText('免费', slot.x + slot.w / 2, slot.y + slot.h * 0.86);
}

// 在外壳顶部居中画「商店」两个字

// 画一个按钮：左边文字，右边「银币图标 + 价格」
// btn - { x, y, w, h, label }
// bg - 底色
// cost - 要显示的价格，null 表示不显示
// affordable - 钱够不够，不够就把价格画成红色
function drawButton(ctx, btn, bg, cost, affordable, iconKey) {
  roundRectPath(ctx, btn.x, btn.y, btn.w, btn.h, btn.h * 0.25);
  ctx.fillStyle = bg;
  ctx.fill();

  const pad = btn.w * 0.08;
  const fontSize = Math.round(btn.h * 0.36);

  ctx.font = 'bold ' + fontSize + 'px sans-serif';
  ctx.textBaseline = 'middle';

  // 没有价格的就居中写（开始战斗 / 重新开始）
  if (!cost) {
    // 有图标就用图标，没有就写字
    if (iconKey && Icons.draw(ctx, iconKey, btn.x + btn.w / 2, btn.y + btn.h / 2, btn.h * 0.8)) {
      return;
    }

    ctx.textAlign = 'center';
    ctx.fillStyle = COLOR.btnText;
    ctx.fillText(btn.label, btn.x + btn.w / 2, btn.y + btn.h / 2);
    return;
  }

  // 左边：按钮名字
  ctx.textAlign = 'left';
  ctx.fillStyle = COLOR.btnText;
  ctx.fillText(btn.label, btn.x + pad, btn.y + btn.h / 2);

  // 右边：银币图标 + 数字
  {
    const numText = String(cost);
    ctx.font = fontSize + 'px sans-serif';
    const numW = ctx.measureText(numText).width;

    const iconR = btn.h * 0.16;
    const rightX = btn.x + btn.w - pad;
    const iconX = rightX - numW - iconR * 1.4;

    drawCoin(ctx, iconX, btn.y + btn.h / 2, iconR);

    ctx.textAlign = 'right';
    ctx.fillStyle = affordable ? COLOR.btnText : COLOR.btnTextOff;
    ctx.fillText(numText, rightX, btn.y + btn.h / 2);
  }
}

// 右上角第二个：游戏速度按钮 ×1 / ×2 / ×4

module.exports = {
  drawChest: drawChest,
  drawSlotPrice: drawSlotPrice,
  drawFreeLabel: drawFreeLabel,
  drawButton: drawButton,
};
