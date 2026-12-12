#!/usr/bin/env node
'use strict';

/* ==================== 功能 ====================
 * 验收脚本：parse（第 1 件工具）
 *
 * 两个场景：
 *   一  用默认语法解析一段混合文本（注释/块/引号/冒号值/续行/无冒号行）
 *   二  只覆盖几项语法，验证"改符号不用改工具"
 * 任一场景不一致就打印差异并以 1 退出。
 * ==============================================*/

/* ==================== 用法 ====================
 * node script/try-parse.js
 * ==============================================*/

const path = require('path');

// 被测工具：只 require 这一件事，保证测的就是它本身
const parse = require(path.join(__dirname, '..', 'public/support/parse.js'));

// 失败场景计数：最后用它决定退出码
let failed = 0;

// 比对一次
// title        - 场景名
// actualRows   - 实际解析出来的行
// expectedRows - 期望的行
function check(title, actualRows, expectedRows) {
  // 用 JSON 串比：顺序、键、值全都要一致
  const actualText = JSON.stringify(actualRows);
  const expectedText = JSON.stringify(expectedRows);

  // 先打印出来，人眼也能看
  console.log('');
  console.log('── ' + title + '：解析 ' + actualRows.length + ' 行，期望 ' + expectedRows.length + ' 行');
  actualRows.forEach((row, index) => {
    console.log('   ' + (index + 1) + ' [' + row.block + '] ' + row.key + ' = ' + row.value);
  });

  // 不一致：记一次失败，把两串都打出来
  if (actualText !== expectedText) {
    failed++;
    console.log('   ❌ 不一致');
    console.log('      实际: ' + actualText);
    console.log('      期望: ' + expectedText);
    return;
  }

  // 一致
  console.log('   ✅ 一致');
}

// ────────────────────────── 场景一：默认语法
const defaultText = [
  '# 图片：一张图放屏幕中间',   // 注释行
  '@布局',                    // 块标记
  '  名字:   人物',             // 普通键值
  '  图:     小女孩',
  '  横坐标: 0.43',
  '  说明:   "这是人物，别动"', // 值带引号
  '',                          // 空行
  '  值里带冒号: a:b:c',        // 值里还有冒号
  '  续行: 第一行',             // 续行第一段
  '  - 第二行',                 // 续行第二段
  '  - 第三行',                 // 续行第三段
  '这行没有冒号，应该丢掉',        // 不是键值行
  '@行为',
  '  点击: 音 click',
].join('\n');

// 期望：空行、注释、无冒号行都不在结果里；续行合成一段
const defaultExpected = [
  { block: '布局', key: '名字', value: '人物' },
  { block: '布局', key: '图', value: '小女孩' },
  { block: '布局', key: '横坐标', value: '0.43' },
  { block: '布局', key: '说明', value: '这是人物，别动' },
  { block: '布局', key: '值里带冒号', value: 'a:b:c' },
  { block: '布局', key: '续行', value: '第一行,第二行,第三行' },
  { block: '行为', key: '点击', value: '音 click' },
];

// 跑第一种，打印生效语法（证明默认值起作用了）
const defaultResult = parse.parse(defaultText);
console.log('[场景一] 生效语法 = ' + JSON.stringify(defaultResult.grammar));
check('默认语法', defaultResult.rows, defaultExpected);

// ────────────────────────── 场景二：只覆盖五项语法
const customText = [
  '// 用双斜杠注释',   // 注释符换成 //
  '#布局',            // 块标记换成 #
  '名字 = 人物',       // 键值分隔换成 =
  '宽 = 0.14',
  '续行 = 第一行',     // 续行换成 +
  '+ 第二行',
].join('\n');

// 期望：值分隔换成 |，所以续行合并后中间是 |
const customExpected = [
  { block: '布局', key: '名字', value: '人物' },
  { block: '布局', key: '宽', value: '0.14' },
  { block: '布局', key: '续行', value: '第一行|第二行' },
];

// 跑第二种：只传要改的五项，其余项自动落到默认值
const customResult = parse.parse(customText, {
  commentLine: '//',      // 注释行开头
  blockMark: '#',         // 块标记
  keyValue: '=',          // 键值分隔
  continuation: '+',      // 续行标记
  valueSeparator: '|',    // 值分隔
});

console.log('[场景二] 生效语法 = ' + JSON.stringify(customResult.grammar));
check('自定义语法', customResult.rows, customExpected);

// ────────────────────────── 收尾：任一场景失败就退出 1
console.log('');
if (failed) {
  console.log('❌ parse 有 ' + failed + ' 个场景不一致');
  process.exit(1);
}

console.log('✅ parse 通过（默认语法 + 自定义语法）');
