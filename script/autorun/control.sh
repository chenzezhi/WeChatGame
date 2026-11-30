#!/usr/bin/env bash
#
# control.sh —— 监听 + 上传的控制器
#
# 规则只有一条：永远上传最新版本。
#
#   监听喊 CHANGED     → 如果有上传在跑，先杀掉 → 重新起一个
#   上传跑完            → 什么都不做，继续等
#
# 所以第 1 秒改了文件、第 15 秒又改了，第二次改动会把第一轮上传砍掉，
# 重新上传"两个改动都在里面"的版本。永远不会有落后的版本被推上去。
#
# 用法：bash script/autorun/control.sh
#
set -u

HERE="$(cd "$(dirname "$0")" && pwd)"
PROJECT_DIR="$(cd "$HERE/../.." && pwd)"
WATCH="$HERE/watch.sh"
DEPLOY="$HERE/../check-and-deploy.sh"

cd "$PROJECT_DIR" || { echo "[错误] 无法进入项目目录" >&2; exit 1; }

[ -f "$DEPLOY" ] || { echo "[错误] 找不到上传脚本：$DEPLOY" >&2; exit 1; }

echo "================================================================"
echo " 控制器启动"
echo " 监听 : $WATCH"
echo " 上传 : $DEPLOY"
echo " 规则 : 有改动就杀旧上传、重传最新版"
echo " Ctrl+C 退出"
echo "================================================================"

UPLOAD_PID=""     # 当前上传进程，空表示没有
ROUND=0           # 第几轮上传

# 递归杀掉一个进程和它的所有子孙
# 只杀父进程不够：git / node / curl 都是子进程，会变成孤儿继续跑
kill_tree() {
  local p="$1" c
  [ -z "$p" ] && return 0

  for c in $(pgrep -P "$p" 2>/dev/null); do
    kill_tree "$c"
  done

  kill -TERM "$p" 2>/dev/null
}

# 还活着吗
alive() {
  [ -n "$1" ] && kill -0 "$1" 2>/dev/null
}

# 监听的标准输出只会有 CHANGED；详细信息走 stderr 直接进终端
bash "$WATCH" | while IFS= read -r event; do
  [ "$event" = "CHANGED" ] || continue

  # 上一轮还在跑：砍掉它，这一版已经过时了
  if alive "$UPLOAD_PID"; then
    echo ""
    echo "[$(date +'%H:%M:%S')] 又变了，终止第 ${ROUND} 轮上传（pid $UPLOAD_PID）"
    kill_tree "$UPLOAD_PID"
    sleep 1
    kill -KILL "$UPLOAD_PID" 2>/dev/null
    wait "$UPLOAD_PID" 2>/dev/null

    # 被杀时可能留下 git 锁，不清掉后面每次都失败
    rm -f "$PROJECT_DIR/.git/index.lock" 2>/dev/null
  fi

  ROUND=$((ROUND + 1))
  echo ""
  echo "[$(date +'%H:%M:%S')] 开始第 ${ROUND} 轮上传"
  bash "$DEPLOY" &
  UPLOAD_PID=$!
done
