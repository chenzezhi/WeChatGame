'use strict';

/* ==================== 功能 ====================
 * 检查器编排 —— 依次跑各检查器，汇总成一份报告。
 *
 * 自己不做任何判断，只负责"按顺序跑 + 收集 + 打印"。
 * 每个检查器只管一类问题，坏一个不影响其它的。
 * ==============================================*/

const createContext = require('./context.js').createContext;

// 检查器清单：加一条规则就在这里加一行
const CHECKS = [
  { name: 'require 路径',   run: require('./checkRequire.js') },
  { name: '导出 / 调用',    run: require('./checkExports.js') },
  { name: '固定件',         run: require('./checkFixed.js') },
  { name: '层号',           run: require('./checkLayers.js') },
  { name: '登记表',         run: require('./checkRuntime.js') },
];

// 跑全部检查
// root - 项目根目录，绝对路径
// 返回 问题总数
function run(root) {
  const ctx = createContext(root);
  const fileCount = Object.keys(ctx.files).length;
  const byCheck = [];

  for (const c of CHECKS) {
    let problems = [];

    // 单个检查器崩了，不能拖垮整轮检查
    try {
      problems = c.run(ctx) || [];
    } catch (e) {
      problems = [{ file: '-', msg: '检查器自身出错：' + (e && e.message) }];
    }

    if (problems.length) byCheck.push({ name: c.name, problems: problems });
  }

  const total = byCheck.reduce((n, x) => n + x.problems.length, 0);

  console.log('');
  if (!total) {
    console.log('✅ 契约检查通过（' + fileCount + ' 个文件，' + CHECKS.length + ' 项检查）');
    console.log('');
    return 0;
  }

  console.log('❌ 发现 ' + total + ' 个问题：');
  console.log('');

  for (const group of byCheck) {
    console.log('【' + group.name + '】');
    for (const p of group.problems) {
      console.log('  ' + p.file);
      console.log('    ' + p.msg);
    }
    console.log('');
  }

  return total;
}

module.exports = { run: run };
