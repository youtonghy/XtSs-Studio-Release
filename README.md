# XtSs-Studio-Release

XtSs-Studio 的发布仓库。这里只放 CI，不含源码：workflow 用 PAT 拉取私有仓库 XtSs-Studio 和 XtSs-Engine，打包 macOS Apple Silicon（arm64）dmg，发布到本仓库的 Releases。

## 一次性配置

1. 新建 Fine-grained personal access token：Repository access 只选 `youtonghy/XtSs-Studio` 和 `youtonghy/XtSs-Engine`，Permissions → Contents 设为 Read-only。
2. 在本仓库 Settings → Secrets and variables → Actions 里添加 Secret `PRIVATE_REPO_TOKEN`，值为上面的 token。也可以用命令行：

   ```bash
   gh secret set PRIVATE_REPO_TOKEN --repo youtonghy/XtSs-Studio-Release
   ```

3. Secret `UPDATE_SIGNING_KEY`：自动更新清单的 Ed25519 私钥（PEM），已配置。对应的公钥内置在 XtSs-Studio 的 `src/main/update-key.ts`。私钥丢失或泄露时，生成新的密钥对，替换这个 Secret 和应用里的公钥，再发一个新版本；已安装的旧版本需要手动装一次新版本。

## 发布

在 Actions → Release → Run workflow 里填写版本号（如 `0.2.0`，不带 `v`），或用命令行：

```bash
gh workflow run release.yml --repo youtonghy/XtSs-Studio-Release -f version=0.2.0
# 可选：-f studio_ref=<分支/tag/commit> -f engine_ref=<分支/tag/commit> -f prerelease=true
```

workflow 会：

- 检查版本号是否为 semver、`v<版本号>` 的 Release 是否已存在；
- 把两个私有仓库检出为同级目录，编译 `siforge-cli`、构建前端，再用 electron-builder 打 dmg；
- 版本号通过 `extraMetadata.version` 注入安装包，不改动源码仓库；
- 用 `ditto` 把 .app 打成自动更新用的 zip，由 `scripts/make-update-manifest.mjs` 生成更新清单 `latest-mac.json`（版本、文件名、大小、sha256）并用 `UPDATE_SIGNING_KEY` 签名，写成 `latest-mac.json.sig`；
- 创建 tag `v<版本号>` 和 Release，附带 dmg、zip、各自的 sha256 校验文件、更新清单和签名，并在说明里写上两个源码仓库的 commit。

## 自动更新

已安装的应用会读取 `releases/latest/download/latest-mac.json`，验签后发现新版本就提示用户下载安装。勾选 `prerelease` 的版本不算 latest，不会推送给用户。

安装包未签名，首次打开需要执行 `xattr -dr com.apple.quarantine /Applications/XtSs-Studio.app`。

## 开发流程（人和代理都适用）

每个新任务都在独立的 worktree 里完成，然后自动提交、合回 `main` 并推送，中间不用再逐步确认。只读的调查和问答不用开 worktree。

1. **开工**：在主工作区同步，再开 worktree 和分支。不用装依赖。

   ```sh
   git fetch origin && git pull --ff-only      # 不能快进就跳过 pull，留到第 3 步处理
   git worktree add -b task/<任务名> ../XtSs-Studio-Release-<任务名> main
   ```

2. **提交**：改完先跑检查（改了脚本跑 `node --check scripts/make-update-manifest.mjs`，改了 workflow 检查 YAML 语法；不要为了验证触发 Release），通过后自动提交。只提交本任务的改动，不相关的改动分开提交。

3. **交回（handoff）`main`**：先在 worktree 里跟上最新代码并解决冲突，重跑检查，再到主工作区快进合并。

   ```sh
   # 在 worktree 里
   git fetch origin && git rebase main && git merge origin/main
   # 在主工作区里（当前分支是 main）
   git merge --ff-only task/<任务名>
   ```

4. **推送和清理**：推送成功后删掉 worktree 和分支。

   ```sh
   git push origin main
   git worktree remove ../XtSs-Studio-Release-<任务名> && git branch -d task/<任务名>
   ```

### 自动处理冲突

- **代码冲突**：在 worktree 里直接解决，不用先问。看清两边各自要做什么，把两边的意图都保留下来，不要整个文件选 `ours` 或 `theirs`；锁文件用工具重新生成。解决后必须重跑检查，并在回复里说明冲突在哪、怎么处理的。
- **`main` 又更新了**（不能快进或推送被拒）：回到第 3 步重做，最多 3 次。
- **主工作区有未提交的改动挡住了合并**：不要 stash、reset 或覆盖。改为在 worktree 里运行 `git push origin HEAD:main`，保留本地 `main` 不动，并告诉用户。
- **需要停下来问用户的情况**：两边的产品行为互相矛盾、解决后检查仍不通过，或 `main` 上有不属于本任务的未推送提交（推送会把它们一起带上去）。此时保留 worktree 和分支。
- 任何时候都不要强制推送 `main`。
