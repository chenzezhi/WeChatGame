'use strict';

/* ==================== 功能 ====================
 * 第 3 步 建立舞台 —— 拿到唯一的上屏画布和 2D 上下文。
 *
 * 这一步跑完，别处就用 runtime.get 取画布和上下文，不许再自己取。
 * ==============================================*/

var screen = require('../2/setCoordinateBase.js');
var runtime = require('../../support/runtime.js');

// 第 1 段 取画布：全项目唯一一次，平台只认这一块
var canvas = wx.createCanvas();
canvas.width = screen.canvasW;
canvas.height = screen.canvasH;

// 第 2 段 建舞台：必须无参构造，传参会走别的分支跑不起来
var cax = require('../../../libs/cax.js');
var stage = new cax.Stage();

// 命中测试用矩形，比像素级检测快很多
stage.hitAABB = true;

// 第 3 段 对齐尺子：此后 ctx 只认逻辑像素，和触摸坐标同一基准
var ctx = canvas.getContext('2d');
ctx.setTransform(screen.dpr, 0, 0, screen.dpr, 0, 0);

// 第 4 段 登记，给后面各步取用
runtime.set('canvas', canvas);
runtime.set('ctx', ctx);
runtime.set('stage', stage);
