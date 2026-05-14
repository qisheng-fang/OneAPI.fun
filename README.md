# hermes-web-ui (Clean Fork)

> 基于 [EKKOLearnAI/hermes-web-ui](https://github.com/EKKOLearnAI/hermes-web-ui) v0.5.11 的干净分支，已移除所有 apikey.fun 推广链接。

## 与上游的区别

| 特性 | 上游 | 本仓库 |
|------|------|--------|
| 侧边栏"中转站" | 指向 apikey.fun/register?aff=LIBAPI | 指向 oneapi.fun |
| 内置提供商 | fun-codex/fun-claude 默认 apikey.fun | 替换为 oneapi.fun |
| 自动同步 | — | GitHub Actions 每日检测上游更新并合并 |

## 自动同步机制

`.github/workflows/sync-upstream.yml` 每天检查上游新版本：
1. 检测 EKKOLearnAI/hermes-web-ui 新 tag
2. 自动 merge 到 `clean` 分支
3. `scripts/strip-promotion.sh` 移除所有推广代码
4. 自动 commit + push

## 安装

```bash
# 直接从 GitHub 安装
npm install -g github:你的用户名/hermes-web-ui#clean
```

## 手动同步

触发 GitHub Actions: `Actions` → `Sync Upstream & Strip Promotion` → `Run workflow`

或本地执行：
```bash
git fetch upstream --tags
git merge v0.5.xx
bash scripts/strip-promotion.sh
git push origin clean
```
