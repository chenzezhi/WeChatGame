'use strict';

/* ==================== 功能 ====================
 * 人物数据 —— 人物站在棋盘的哪一格上。
 *
 * 怎么用：public/boot/6/1/readData.js 读进来，变成对象数组。
 * 字段：name 名字 / image 人物图
 *       imgW 人物宽（相对屏宽）；高按原图比例
 *       cell 站在第几格（按棋盘字符图的行优先编号，1 开始，空位也算一个编号）
 *       drop 往下挪多少（相对屏高），让脚看着踩在格子上
 *       path 路线：走哪些格子（编号数组，走完最后一个回到第一个）
 *       speed 每秒走几格
 *       arrive 到格时发的事件名
 * 约定：位置由格子算出来，不在这里写坐标；键名一律英文。
 * ==============================================*/

module.exports = [
  {
    name: 'player',
    image: 'public/assets/小女孩.png',
    imgW: 0.14,
    cell: 1,
    drop: 0.015,
    path: [1, 2, 3, 6, 9, 8, 7, 4],
    speed: 1.5,
    arrive: 'player.arrive',
    part: 'field',
  },
];
