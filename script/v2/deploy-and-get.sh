#!/usr/bin/env bash
# ==============================================================================
# 微信小游戏一键全自动部署、推送、等待与二维码拉取脚本
# ==============================================================================
set -e

# 脚本住在 script/ 里，先回到项目根：git 命令都按当前目录算
SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
SCRIPTS_DIR="$(cd "$SCRIPT_DIR/.." && pwd)"
PROJECT_DIR="$(cd "$SCRIPTS_DIR/.." && pwd)"
NOTIFY="$SCRIPT_DIR/notify.sh"
cd "$PROJECT_DIR" || { echo "[错误] 无法进入项目目录：$PROJECT_DIR" >&2; exit 1; }

# 记下推之前的 HEAD：推完还一样 = 没有新提交 = 云端不会构建
HEAD_BEFORE="$(git rev-parse HEAD 2>/dev/null || true)"

REPO="chenzezhi/WeChatGame"
TOKEN="${GITHUB_TOKEN:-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}"

echo "================================================================"
echo "[0/5] 预检与清理潜在的 Git 残留状态..."
echo "================================================================"
if [ -d ".git/rebase-merge" ]; then
  echo "清理残留的 rebase-merge 目录..."
  rm -fr ".git/rebase-merge"
fi
if [ -d ".git/rebase-apply" ]; then
  echo "清理残留的 rebase-apply 目录..."
  rm -fr ".git/rebase-apply"
fi

echo ""
echo "================================================================"
echo "[1/5] 检查本地 Git 状态并暂存改动..."
echo "================================================================"
git add .

if git diff-index --quiet HEAD --; then
  echo "提示：当前没有检测到新的代码改动（不会触发新构建）"
else
  # echo "请输入本次提交的说明 (Commit message，直接回车默认用 'auto: 自动提交更新'):"
  # read -r commit_msg
  if [ -z "$commit_msg" ]; then
    commit_msg="auto: 自动提交更新"
  fi
  git commit -m "$commit_msg"
fi

echo ""
echo "================================================================"
echo "[2/5] 同步远程仓库 (使用 rebase 变基合并)..."
echo "================================================================"
git fetch origin main && git reset --soft origin/main && git add -A && { git diff-index --quiet HEAD -- || git commit -m "${commit_msg:-auto: 自动提交更新}"; } || {
  echo "[错误] 同步远端失败：检查网络 / token，然后重跑。"
  exit 1
}

echo ""
echo "================================================================"
echo "[3/5] 推送代码到 GitHub 远程仓库..."
echo "================================================================"
git push origin main

# 没有新提交：不查接口、不取二维码（省 GitHub API 配额）
if [ "$(git rev-parse HEAD 2>/dev/null || true)" = "$HEAD_BEFORE" ]; then
  echo "提示：HEAD 没变，云端不会再构建，已跳过取二维码。"
  echo "      要单独取某次构建：  bash script/v2/get-qr.sh <commit>"
  exit 0
fi

echo "✨ 推送成功！GitHub Actions 正在云端为你编译并生成预览二维码..."
bash "$NOTIFY" "🚀 已推送，云端开始构建"

bash "$SCRIPT_DIR/get-qr.sh"