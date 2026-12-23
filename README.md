# Encore

用 Chrome 打开根目录下的 **Encore.html** 即可离线剪歌。日常使用只需要这一个文件。

拖入本地歌曲，拖动波形选取片段，或在播放全曲时按 I 和 O 标记起止点。空格试听或暂停，L 切换循环。选择 FLAC、MP3 或 WAV 导出。可将多段加入列表后打包下载，关闭或刷新页面前请先导出。

打开 FLAC 后默认导出 FLAC。对常见 16 位或 24 位 FLAC，关闭淡入淡出可保留原片段的采样数据。导出仅包含音频，不复制封面、歌词和其他标签。

## 开发

在 Windows x64 上使用 Node.js 和 npm。在项目根目录运行以下命令。

```powershell
npm ci --ignore-scripts
npm run build
npm test
```

构建脚本将 src 中的页面、编辑器、导出逻辑与音频编解码器打包成 Encore.html。测试需要本机安装 Chrome，自动生成测试音频并检查导出文件，产物写入 test-results。npm 安装依赖时需要联网。
