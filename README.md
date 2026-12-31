# pick Q

把试卷、讲义和照片整理成能反复练习的题库。pick Q 是一款离线优先的刷题应用，支持多格式解析、Android 端侧中文 OCR 和可选的在线 AI 校对。

来源于大学生期末题库复习，上课题目拍照遗忘相册，知识点整理成题目进行自测。

[使用指南](docs/功能入口与使用指南.md) · [示例题库](docs/快速体验题库.txt) · [Android 发布页](https://github.com/cl1973-hello/pickQ/releases) · [MIT 许可证](LICENSE)

## 快速体验

- **Android**　正式签名 APK 已发布。请从上方 Android 发布页下载[安装包apk](https://github.com/cl1973-hello/pickQ/releases/tag/v1.0.0)。
- **iPhone / iPad**　GitHub Pages 启用后，用 Safari 打开 [pick Q 网页版](https://cl1973-hello.github.io/pickQ/)，点「共享 → 添加到主屏幕」。若看到「作为网页 App 打开」，请打开该选项，再点「添加」。[Apple 操作说明](https://support.apple.com/zh-cn/guide/iphone/iphea86e5236/ios)
- **电脑**　优先[网页](https://cl1973-hello.github.io/pickQ/)直接访问，也可在本地使用详见下方仓库与构建部分。

首次使用时，下载[快速体验题库](docs/快速体验题库.txt)，在首页点「导入题库 → 选择文件导入」，查看校对结果，命名后点「保存并立即刷题」。

网页版首次打开和重新载入可能需要网络。请尽量固定使用同一个浏览器或主屏幕入口，切换入口前先做完整备份。

## 界面预览

| 默认紫 | 竹韵青瓷 | 纸墨书卷 | 落樱手账 |
|:---:|:---:|:---:|:---:|
| ![默认紫](docs/images/theme-violet.png) | ![竹韵青瓷](docs/images/theme-bamboo-celadon.png) | ![纸墨书卷](docs/images/theme-paper.png) | ![落樱手账](docs/images/theme-sakura-card.png) |

在「我的 → 个性化」中切换主题，任选浅色、深色或跟随系统，字体可选系统字体或宋体。

## 主要功能

**导入与校对**　支持 TXT、Markdown、DOCX、PDF、XLSX、CSV 和图片。能读取 Word 自动编号，将 OMML 公式转成 LaTeX，按题型整理题目。新题库每卷最多 300 题。Android 提供离线中文 OCR，也可以按需启用在线 AI 修复异常题或根据讲义段落出题。

| 学习模式 | 适合的用法 |
|---|---|
| 普通 | 选择后即刻判分，从左侧答题卡跳题，在右侧查看解析、做笔记，简答题可全屏输入 |
| 测试 | 自定义组卷，选择计时或不设时，交卷后查看成绩动画并复盘 |
| 背题 | 对照题目、答案和解析，快速回顾知识点 |
| 阅读 | 在纵向列表与横向翻页间切换，进入沉浸单卡，双指缩放、高亮、画笔批注或导出 Word |

**目录与复习**　用两级文件夹管理题库，按一级目录筛选。通过错题本、模糊题、收藏或全局搜索定位要复习的题目。

**冲刺与报表**　按考试日期、每日时间和目标分安排学习。首页显示倒计时，学习邮箱提供每日提醒，计划可随时取消。学习仪表盘提供六类图表，按全部、测试或普通模式查看表现，点每日趋势柱查看当天数据。

**本地存储**　核心功能不依赖业务后端。题库和记录保存在本机 IndexedDB，完整备份采用压缩 JSON 格式，文件扩展名为 `.pickq`。

## 仓库与构建

```text
src/       React 界面、文档解析、练习与本地存储
android/   Capacitor Android 工程、原生能力与离线 OCR
public/    网页图标
scripts/   Android 图标源图与生成脚本
docs/      使用指南、示例题库和主题截图
```

准备 Node.js 24 或更高版本和 npm。在项目根目录运行以下命令，开发服务器地址会显示在终端。

```sh
npm install
npm run dev
```

生产构建会写入 `dist/`。构建 Android 还需要 JDK 21 和 Android SDK 37。请先同步 Capacitor，让它生成原生项目所需的配置和网页资源。

```sh
npm run build
npx cap sync android
cd android && ./gradlew assembleDebug
```

Windows 下进入 `android` 后可用 `.\gradlew.bat assembleDebug`。调试包生成在 `android/app/build/outputs/apk/debug/`，仅包含 arm64-v8a 和 armeabi-v7a。

部署到 GitHub Pages 的 `/pickQ/` 子路径时，在根目录运行 `npm run build -- --base=/pickQ/`，仅发布生成的静态网页。部署到其他仓库时请对应修改路径。构建 Android 前重新运行不带子路径的生产构建。

### 可选配置

无需配置即可本地运行。可将 [.env.example](.env.example) 复制为 `.env.local`。所有 `VITE_` 变量都会用于客户端构建，请勿写入密钥或私人令牌。

| 变量 | 用途 |
|---|---|
| `VITE_APK_URL` / `VITE_SHARE_URL` | 安装包下载地址与分享网址 |
| `VITE_GITHUB_REPO` | 默认使用 `cl1973-hello/pickQ`，用于检查正式版本、反馈、许可及默认指南和分享链接 |
| `VITE_APP_VERSION` | 应用版本，构建时优先采用有效的版本标签 |
| `VITE_DOC_URL` | 使用指南地址 |
| `VITE_FEEDBACK_ENDPOINT` | 可选反馈代理地址 |

## 常见问题

**换设备或浏览器后，如何恢复题库？**

在「我的 → 数据 → 完整备份」创建本地备份，把 `.pickq` 文件传到新设备，再选择「从备份恢复」。备份不含 API Key，文件未加密，请妥善保管。恢复会替换当前数据，先备份目标设备上的内容。普通文档导出不包含完整学习记录。

**不配置 AI 密钥也能使用吗？**

可以。本地解析、刷题、测试、阅读、报表和 Android 端侧 OCR 都不需要 AI 密钥。启用在线 AI 时，相关文字或图片会发送给所选服务商，可能产生费用。

**如何处理扫描版 PDF 或拍照题目？**

在 Android 客户端导入扫描页或清晰照片，应用可自动调用内置中文 OCR。网页版没有 Android 原生 OCR，可先在本机识别为文本再导入，或在模型设置中启用支持图片的在线视觉模型。请重点核对公式、表格和答案。

**为什么会自动分卷或出现「待校对」？**

新题库超过 300 题会自动分卷。「待校对」提醒你核对可能有歧义的题号、选项或答案，单独出现此标记仍可入库和练习。

**如何最快试一次导入？**

下载[示例 TXT](docs/快速体验题库.txt)，按「快速体验」操作即可。更多说明见[功能入口与使用指南](docs/功能入口与使用指南.md)。

**为什么会导入题库会出现大量重复题？**

软件识别范围包含本地所有的题库，即之前导入的题干与当前的题干重复。

## 许可

项目代码采用 [MIT License](LICENSE)，版权归 cl1973-hello 所有。第三方依赖和资源遵循各自的许可证。

## 感谢

由衷感谢所有素材资源提供者和建议。
