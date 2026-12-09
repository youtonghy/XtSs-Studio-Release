#!/usr/bin/env node
// 生成自动更新清单 latest-mac.json 和它的 Ed25519 签名 latest-mac.json.sig（base64）。
// 应用用内置公钥验签后，才相信清单里的版本、zip 文件名、大小和 sha256。
//
//   UPDATE_SIGNING_KEY=<PEM 私钥> node scripts/make-update-manifest.mjs <zip> <版本号> <发布页地址> <输出目录>
import { createHash, createPrivateKey, createPublicKey, sign, verify } from 'node:crypto'
import { createReadStream, statSync, writeFileSync } from 'node:fs'
import { basename, join } from 'node:path'

function fail(msg) {
  console.error(`[manifest] ${msg}`)
  process.exit(1)
}

const [zip, version, releaseUrl, outDir] = process.argv.slice(2)
if (!zip || !version || !releaseUrl || !outDir) fail('用法：make-update-manifest.mjs <zip> <版本号> <发布页地址> <输出目录>')
if (!/^\d+\.\d+\.\d+(-[0-9A-Za-z.-]+)?$/.test(version)) fail(`版本号不是合法 semver：${version}`)
if (!/^https:\/\//.test(releaseUrl)) fail(`发布页地址必须是 https：${releaseUrl}`)
const pem = process.env.UPDATE_SIGNING_KEY
if (!pem) fail('缺少环境变量 UPDATE_SIGNING_KEY')

let key
try {
  key = createPrivateKey(pem)
} catch {
  fail('UPDATE_SIGNING_KEY 不是有效的 PEM 私钥')
}
if (key.asymmetricKeyType !== 'ed25519') fail('UPDATE_SIGNING_KEY 不是 Ed25519 私钥')

const hash = createHash('sha256')
for await (const chunk of createReadStream(zip)) hash.update(chunk)

const manifest = {
  version,
  arch: 'arm64',
  file: basename(zip),
  size: statSync(zip).size,
  sha256: hash.digest('hex'),
  releaseUrl,
  publishedAt: new Date().toISOString()
}
const raw = Buffer.from(`${JSON.stringify(manifest, null, 2)}\n`)
const signature = sign(null, raw, key)
// 自检：用对应公钥验一遍，避免发出验不过的清单
if (!verify(null, raw, createPublicKey(key), signature)) fail('签名自检失败')

writeFileSync(join(outDir, 'latest-mac.json'), raw)
writeFileSync(join(outDir, 'latest-mac.json.sig'), `${signature.toString('base64')}\n`)
console.log(`[manifest] ${manifest.file} ${manifest.size} bytes sha256=${manifest.sha256}`)
