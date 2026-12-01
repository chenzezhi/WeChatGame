'use strict';

/* ==================== 功能 ====================
 * 载入一个音频 —— 路径 → 素材。
 *
 * 只负责把音频对象建出来。不管它是什么音效、什么时候播。
 * 音频属于"声音流"，形状和图片不同：{ audio }，没有帧表。
 * ==============================================*/

/* ==================== 用法 ====================
 * var readAudio = require('./readAudio.js');
 *
 * readAudio.load('public/assets/music/walk.mp3', function (err, asset) {
 *   asset.audio        → InnerAudioContext
 *   asset.audio.play() → 播一次
 * });
 * ==============================================*/

/* ==================== 约定 ====================
 * 素材形状：{ audio: InnerAudioContext }
 * 不等解码就回调：音频真正解码是第一次 play 的时候，
 *   在这里等 onCanplay 会把整条启动链卡住
 * 不自动播放，autoplay 一律关掉，什么时候播由调用方决定
 * ==============================================*/

// 载入一个音频
// path - 包内路径，字符串，例如 'public/assets/music/walk.mp3'
// cb   - function (err, asset){}，err 为空表示成功
function load(path, cb) {
  try {
    var audio = wx.createInnerAudioContext();

    audio.src = path;
    audio.autoplay = false;   // 建出来不等于要播

    cb(null, { audio: audio });
  } catch (e) {
    cb(new Error('音频创建失败：' + path + '：' + ((e && e.message) || e)));
  }
}

module.exports = {
  load: load,
};
