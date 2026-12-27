'use strict';

/* ==================== 功能 ====================
 * 人物位置 —— 站在第几格 → 人物的像素矩形。
 *
 * 怎么用：var placePlayer = require('./placePlayer.js');
 *         placePlayer.rectOf(row, img, cells);
 * 约定：底边中点对齐那一格的中心，再往下挪 drop（相对屏高）；
 *       宽 = imgW × 屏宽，高按原图比例。
 * ==============================================*/

var screen = require('../../2/setCoordinateBase.js');
var toPixels = require('./toPixels.js');

// 算人物矩形
// row   - 数据行：imgW 宽、cell 第几格、drop 往下挪
// img   - 人物原图，拿原始宽高算高
// cells - 棋盘格子列表（按字符图顺序，从 1 开始）
function rectOf(row, img, cells) {
  if (!cells) throw new Error('[scene] ' + row.name + ': no board cells yet');

  var cell = cells[row.cell - 1];
  if (!cell) throw new Error('[scene] ' + row.name + ': no cell ' + row.cell);

  var w = Math.round(row.imgW * screen.screenW);
  var h = Math.round(w * img.height / img.width);
  var cx = cell.rect.x + cell.rect.w / 2;
  var cy = cell.rect.y + cell.rect.h / 2;
  var drop = row.drop ? row.drop * screen.screenH : 0;

  return toPixels.snap({ x: cx - w / 2, y: cy - h + drop, w: w, h: h });
}

module.exports = {
  rectOf: rectOf,
};
