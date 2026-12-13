# 代理规范

## 开发流程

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
