'use strict';

/* ==================== 功能 ====================
 * 检查器编排 —— 依次跑各检查器，汇总成一份报告。
 *
 * 自己不做任何判断，只负责"按顺序跑 + 收集 + 打印"。
 * 每个检查器只管一类问题，坏一个不影响其它的。
 * ==============================================*/

const createContext = require('./context.js').createContext;

// 检查器清单：加一条规则就在这里加一行
// 每行上面都要写清“它解决什么问题”，不然还得进去一个一个看
const CHECKS = [
  // 文件改了名、require 没跟上 —— 一跑就抛模块找不到，整条链断在这里
  { name: 'require 路径',   run: require('./checkRequire.js') },

  // 导出的东西和调用的东西对不上：
  // 模块对象被当函数调（drawFrame 那种）、用了根本没导出的成员
  { name: '导出 / 调用',    run: require('./checkExports.js') },

  // 固定件齐备：七步、子步、兜底、队列、渲染器、config
  // 少一个游戏就起不来，而且往往是黑屏零信息
  { name: '固定件',         run: require('./checkFixed.js') },

  // 层号拼错（LAYER.xxx 不存在）
  // 错一个就有一层永远画不出来，画面少了东西但不会报错
  { name: '层号',           run: require('./checkLayers.js') },

  // runtime.get 的 key 没人 set
  // 拿到 null 还不报错，表现为“某段逻辑静默不执行”
  { name: '登记表',         run: require('./checkRuntime.js') },

  // 数据表之间引用的名字不存在
  // 比如对象表写 图=shopBg，素材表里没这行 —— 运行时才报“缺素材”
  { name: '数据引用',       run: require('./checkDataRefs.js') },

  // 表里的字段名 / 类型没在 config/templates.txt 登记
  // 拼错一个字母就静默失效：字段被忽略、对象直接消失
  { name: '模板登记',       run: require('./checkTemplates.js') },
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
