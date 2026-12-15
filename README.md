<p align="center">
  <img src="assets/posters/hero-landscape.png" alt="雪松工坊 XtSs-Studio — Apple Silicon 原生本地 AI 图像与视频创作工坊" width="100%" />
</p>

# 雪松工坊（XtSs-Studio）发布仓库

**雪松工坊（XtSs-Studio）** 的官方发布仓库。在 Apple Silicon Mac 上通过自研 Rust + Metal 引擎 `XtSs-Engine` 本地运行生图、改图、局部重绘、高清放大与 MiniMax-H3 有声视频。

前往 [Releases](https://github.com/youtonghy/XtSs-Studio-Release/releases) 下载最新 macOS Apple Silicon（arm64）安装包（`.dmg`）。

> 安装包未签名，首次打开需要执行：`xattr -dr com.apple.quarantine /Applications/XtSs-Studio.app`

## 功能一览

<table>
  <tr>
    <td align="center" width="50%">
      <img src="assets/posters/01-studio-overview.png" alt="全能本地创作台总览" width="100%" /><br />
      <strong>全能本地创作台</strong>
    </td>
    <td align="center" width="50%">
      <img src="assets/posters/02-pose-and-layout.png" alt="3D 姿态工坊 × 布局编辑器" width="100%" /><br />
      <strong>3D 姿态工坊 × 布局编辑器</strong>
    </td>
  </tr>
  <tr>
    <td align="center" width="50%">
      <img src="assets/posters/03-ai-agent.png" alt="代理智能对话 & 生图 Agent" width="100%" /><br />
      <strong>代理智能对话 &amp; 生图 Agent</strong>
    </td>
    <td align="center" width="50%">
      <img src="assets/posters/05-model-hub.png" alt="模型中心 · Hugging Face & Civitai 实时验容下载" width="100%" /><br />
      <strong>模型中心 · 双源实时验容下载</strong>
    </td>
  </tr>
</table>

<p align="center">
  <img src="assets/posters/04-hub-and-dashboard.png" alt="模型中心 × 实时算力看板" width="50%" /><br />
  <strong>实时性能看板 &amp; 算力监控</strong>
</p>

---

## 发布与 CI 说明

本仓库只放 CI 与发布素材，不含源码：workflow 用 PAT 拉取私有仓库 `XtSs-Studio` 和 `XtSs-Engine`，打包 macOS Apple Silicon（arm64）dmg，发布到本仓库的 Releases。

### 一次性配置

1. 新建 Fine-grained personal access token：Repository access 只选 `youtonghy/XtSs-Studio` 和 `youtonghy/XtSs-Engine`，Permissions → Contents 设为 Read-only。
2. 在本仓库 Settings → Secrets and variables → Actions 里添加 Secret `PRIVATE_REPO_TOKEN`，值为上面的 token。也可以用命令行：

   ```bash
   gh secret set PRIVATE_REPO_TOKEN --repo youtonghy/XtSs-Studio-Release
   ```

3. Secret `UPDATE_SIGNING_KEY`：自动更新清单的 Ed25519 私钥（PEM），已配置。对应的公钥内置在 XtSs-Studio 的 `src/main/update-key.ts`。私钥丢失或泄露时，生成新的密钥对，替换这个 Secret 和应用里的公钥，再发一个新版本；已安装的旧版本需要手动装一次新版本。

### 发布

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

### 自动更新

已安装的应用会读取 `releases/latest/download/latest-mac.json`，验签后发现新版本就提示用户下载安装。勾选 `prerelease` 的版本不算 latest，不会推送给用户。

安装包未签名，首次打开需要执行 `xattr -dr com.apple.quarantine /Applications/XtSs-Studio.app`。
