// ---------------------------------------------------------------------------
// PickQ 演示数据：文件夹 / 文件 / 题目 / 拆题结果 / 个人资料
// ---------------------------------------------------------------------------

// ---------------------------------------------------------------------------
// 文件夹树：五大主分类 + 可新建子文件夹
//   depth 1 = 主分类（默认 / 错题本 / 模糊题 / 收藏 / 自定义）
//   depth 2 = 主分类下的自定义文件夹
//   旧版三级目录由本地迁移逻辑提升到二级
// ---------------------------------------------------------------------------
export const folders = [
  { id: 'fd-vague', name: '模糊题', kind: 'system', parentId: null, depth: 1, desc: '自评「模糊」的题目，只进这里' },
  { id: 'fd-wrong', name: '错题本', kind: 'system', parentId: null, depth: 1, desc: '答错与自评「忘了」的题目' },
  { id: 'fd-default', name: '默认', kind: 'system', parentId: null, depth: 1, desc: '导入的题库会归入此文件夹下你自己命名的新文件夹' },
  { id: 'fd-star', name: '收藏', kind: 'system', parentId: null, depth: 1, desc: '星标收藏的题目' },
  { id: 'fd-basic', name: '计算机基础', kind: 'custom', parentId: 'fd-default', depth: 2 },
  { id: 'fd-english', name: '英语单词', kind: 'custom', parentId: 'fd-default', depth: 2 },
  { id: 'fd-physics', name: '物理', kind: 'custom', parentId: 'fd-default', depth: 2 },
  { id: 'fd-product', name: '产品设计', kind: 'custom', parentId: 'fd-default', depth: 2 },
  { id: 'fd-net-tcp', name: 'TCP 专项', kind: 'custom', parentId: 'fd-default', depth: 2 }
]

/* 五大主分类入口（固定顺序） */
export const FOLDER_CATEGORIES = ['fd-vague','fd-wrong','fd-default','fd-star']

export const childrenOf = (list, parentId) =>
  list.filter((f) => f.parentId === parentId)

// 文件即题库：Tab1 题库卡片与 Tab2 文件归档共用同一份数据
export const files = [
  {
    id: 'f-network',
    name: '计算机网络面试真题.pdf',
    folderId: 'fd-basic',
    format: 'PDF',
    size: '4.2 MB',
    updated: '今天 09:12',
    qCount: 120,
    done: 45,
    keywords: ['TCP', 'HTTP', '缓存', '三次握手'],
    snippet:
      '三次握手与四次挥手、HTTP 状态码语义、强缓存与协商缓存的区别、跨域预检触发条件……'
  },
  {
    id: 'f-js',
    name: '前端八股文整理',
    folderId: 'fd-basic',
    format: '题库',
    size: '86 KB',
    updated: '昨天 21:40',
    qCount: 86,
    done: 12,
    keywords: ['JavaScript', '闭包', '事件循环', '原型链'],
    snippet:
      'var 与 let 的循环差异、Promise 微任务顺序、闭包捕获变量而非值、原型链与继承实现……'
  },
  {
    id: 'f-english',
    name: '考研英语核心词汇.txt',
    folderId: 'fd-english',
    format: 'TXT',
    size: '512 KB',
    updated: '3 天前',
    qCount: 240,
    done: 33,
    keywords: ['词汇', 'CET-6', '熟词僻义', '词根'],
    snippet: '高频考研词汇 240 组，按语义场分组，含词根词缀与真题例句释义……'
  },
  {
    id: 'f-physics',
    name: '高中物理力学专题.docx',
    folderId: 'fd-physics',
    format: 'DOCX',
    size: '2.8 MB',
    updated: '5 天前',
    qCount: 64,
    done: 0,
    keywords: ['牛顿定律', '受力分析', '动量'],
    snippet: '受力分析的基本步骤、牛顿第二定律的矢量应用、动量守恒的适用条件……'
  },
  {
    id: 'f-math',
    name: '高等数学期末真题.pdf',
    folderId: 'fd-physics',
    format: 'PDF',
    size: '3.1 MB',
    updated: '上周',
    qCount: 58,
    done: 0,
    keywords: ['积分', '级数', '微分方程'],
    snippet: '定积分与几何应用、幂级数收敛半径、一阶线性微分方程求解……'
  },
  {
    id: 'f-pm',
    name: '产品经理高频考点',
    folderId: 'fd-product',
    format: '题库',
    size: '124 KB',
    updated: '6 天前',
    qCount: 64,
    done: 18,
    keywords: ['需求分析', '用户画像', '竞品'],
    snippet: '需求优先级排序方法、用户画像与用户旅程、竞品对标矩阵……'
  },
  {
    id: 'f-os',
    name: '操作系统笔记（未整理）',
    folderId: 'fd-default',
    format: '题库',
    size: '48 KB',
    updated: '上周',
    qCount: 12,
    done: 0,
    keywords: ['进程', '死锁', '内存'],
    snippet: '进程与线程的区别、死锁四个必要条件、虚拟内存与页置换……'
  }
]

export const reviewOverview = {
  dueToday: 24,
  dueMinutes: 12,
  wrongCount: 18
}

export const appInfo = {
  version: import.meta.env?.PICKQ_TAG || import.meta.env?.VITE_APP_VERSION?.replace(/^v/,'') || '1.0.0',
  build: '2026.12.14',
  channel: '内测版'
}

// 学习仪表盘示例数据
export const studyStats = {
  done: 1240,
  available: 1600,
  accuracy: 78,
  accuracyDelta: 4,
  streak: 18,
  // 本周每日完成题量（周一 → 周日）
  week: [12, 24, 8, 30, 18, 26, 14]
}

// 学习仪表盘详情页：按「全部题库 / 单个题库」切换作用域
export const scopeStats = {
  all: {
    done: 1240,
    available: 1600,
    completion: 78,
    accuracy: 78,
    byType: { single: 82, multi: 66 },
    week: [12, 24, 8, 30, 18, 26, 14],
    weekAcc: [75, 83, 63, 87, 78, 85, 71]
  },
  'f-network': {
    done: 45,
    available: 120,
    completion: 38,
    accuracy: 76,
    byType: { single: 80, multi: 64 },
    week: [4, 11, 3, 9, 6, 8, 4],
    weekAcc: [75, 82, 67, 83, 72, 79, 71]
  },
  'f-js': {
    done: 12,
    available: 86,
    completion: 14,
    accuracy: 71,
    byType: { single: 75, multi: 60 },
    week: [2, 5, 0, 3, 1, 1, 0],
    weekAcc: [70, 80, 0, 67, 67, 67, 0]
  },
  'f-english': {
    done: 33,
    available: 240,
    completion: 14,
    accuracy: 84,
    byType: { single: 86, multi: 73 },
    week: [3, 8, 2, 6, 4, 7, 3],
    weekAcc: [83, 88, 75, 85, 80, 86, 82]
  },
  'f-physics': {
    done: 0,
    available: 64,
    completion: 0,
    accuracy: 0,
    byType: { single: 0, multi: 0 },
    week: [0, 0, 0, 0, 0, 0, 0],
    weekAcc: [0, 0, 0, 0, 0, 0, 0]
  },
  'f-math': {
    done: 0,
    available: 58,
    completion: 0,
    accuracy: 0,
    byType: { single: 0, multi: 0 },
    week: [0, 0, 0, 0, 0, 0, 0],
    weekAcc: [0, 0, 0, 0, 0, 0, 0]
  },
  'f-pm': {
    done: 18,
    available: 64,
    completion: 28,
    accuracy: 69,
    byType: { single: 72, multi: 61 },
    week: [1, 4, 1, 6, 3, 2, 1],
    weekAcc: [64, 75, 60, 72, 67, 71, 66]
  },
  'f-os': {
    done: 0,
    available: 12,
    completion: 0,
    accuracy: 0,
    byType: { single: 0, multi: 0 },
    week: [0, 0, 0, 0, 0, 0, 0],
    weekAcc: [0, 0, 0, 0, 0, 0, 0]
  }
}

// ---------------------------------------------------------------------------
// 题目库：单选 / 多选 / 判断 / 填空 / 简答（含代码块）
// ---------------------------------------------------------------------------
export const questionBank = {
  'f-network': [
    {
      id: 'qn1',
      type: 'single',
      typeLabel: '单选题',
      tags: ['高频错题'],
      stem: '在 TCP 建立连接的三次握手中，客户端发出的第一个报文段，其 TCP 标志位包含哪些标志？',
      options: [
        { key: 'A', text: 'SYN + ACK' },
        { key: 'B', text: 'SYN' },
        { key: 'C', text: 'ACK' },
        { key: 'D', text: 'SYN + FIN' }
      ],
      answer: ['B'],
      explanation:
        '第一次握手由客户端发起，发送 SYN=1、ACK=0 且不携带应用数据；服务端回应 SYN=1、ACK=1；客户端再回 ACK=1。三次握手的目的是同步双方初始序号并确认双向通道可用，只有两次时服务端无法确认客户端已收到自己的 SYN。',
      aiExplanation:
        '拆成三步看最清楚：\n① 客户端 → 服务端：SYN=1、ACK=0，携带初始序号 x；\n② 服务端 → 客户端：SYN=1、ACK=1，携带初始序号 y；\n③ 客户端 → 服务端：ACK=1，携带 x+1。\n所以第一个报文段只置位 SYN 一个标志位 —— 选 B。\n少掉第三次握手，服务端就无从确认客户端已收到自己的 SYN+ACK，历史重复报文可能导致它误开一条早已失效的连接。'
    },
    {
      id: 'qn2',
      type: 'multi',
      typeLabel: '多选题',
      tags: ['常考'],
      stem: '关于 HTTP 状态码，下列说法正确的有哪些？',
      options: [
        { key: 'A', text: '301 表示永久重定向，浏览器通常会缓存该重定向结果' },
        { key: 'B', text: '401 表示服务器内部错误' },
        { key: 'C', text: '429 表示请求过于频繁，通常用于限流' },
        { key: 'D', text: '500 表示网关超时' }
      ],
      answer: ['A', 'C'],
      explanation:
        '301 为永久重定向且会被浏览器缓存；429 Too Many Requests 用于限流。401 属于 4xx，表示未认证而非服务器故障；500 属于 5xx 的内部服务器错误，网关超时对应 504。',
      aiExplanation:
        '按 4xx / 5xx 分组判断最快：\n· 3xx：A 正确，301 Moved Permanently，浏览器会缓存。\n· 4xx：B 错误（401 = Unauthorized，未认证）；C 正确（429 = Too Many Requests，限流）。\n· 5xx：D 错误（500 = Internal Server Error；网关超时是 504 Gateway Timeout）。'
    },
    {
      id: 'qn3',
      type: 'fill',
      typeLabel: '填空题',
      tags: ['易错'],
      stem: '浏览器缓存策略中，由 Cache-Control 的 max-age 直接决定、命中后不回源的是 ____ 缓存；每次使用前必须与服务器协商是否过期的是 ____ 缓存。',
      accept: [['强缓存', '强制缓存'], ['协商缓存', '对比缓存']],
      answer: ['强缓存', '协商缓存'],
      explanation:
        '强缓存（Cache-Control / Expires）在有效期内直接使用本地副本，完全不发请求；协商缓存（If-None-Match / If-Modified-Since）每次都会请求服务器，命中返回 304，未命中返回新资源。',
      aiExplanation:
        '判断诀窍：看有没有发请求。强缓存 = 不发请求；协商缓存 = 发请求，但可能只回一个 304。\nmax-age、immutable 对应强缓存；ETag / Last-Modified 对应协商缓存。'
    },
    {
      id: 'qn4',
      type: 'short',
      typeLabel: '简答题',
      tags: ['高频错题'],
      stem: '为什么 TCP 建立连接必须使用三次握手，而不能只靠两次？',
      answer: ['双向确认 + 初始序号同步'],
      model:
        '① 三次握手让双方各自确认「我发的、对方都收到了」，即双向确认；\n② 同时同步双方的初始序号（ISN），保证后续报文的可靠排序与去重；\n③ 第三次握手让服务端确认客户端的 SYN+ACK 已被接收，避免历史重复 SYN 导致服务端误开一条早已失效的连接、进而浪费资源。',
      explanation:
        '两个报文段时，服务端无法确认客户端是否收到自己的 SYN+ACK，也无法让客户端同步服务端的初始序号。',
      aiExplanation:
        '把它想成「互相确认收到」：\n第一次 = 客户端问「你在吗」；\n第二次 = 服务端回「我在，你呢」；\n第三次 = 客户端说「我也在」—— 服务端此时才相信对方真的在线。\n只有两次，服务端永远无法确认客户端在线，也无法同步初始序号。',
      keywords: ['双向确认', '初始序号', '历史', '失效']
    },
    {
      id: 'qn5',
      type: 'single',
      typeLabel: '单选题',
      tags: [],
      stem: '下列哪种跨域请求会先触发 CORS 预检（OPTIONS）请求？',
      figure: { kind: 'cors' },
      options: [
        { key: 'A', text: 'GET 请求且不带自定义请求头' },
        { key: 'B', text: 'POST 请求，Content-Type 为 application/x-www-form-urlencoded' },
        { key: 'C', text: 'DELETE 请求' },
        { key: 'D', text: 'POST 请求且 Content-Type 为 text/plain' }
      ],
      answer: ['C'],
      explanation:
        '简单请求（GET / HEAD / POST，且 Content-Type 属于三种简单 MIME 之一、不含自定义头）不会触发预检。DELETE 属于非简单方法，浏览器会先发 OPTIONS 询问服务端是否允许。',
      aiExplanation:
        '判定顺序：先看方法（PUT / DELETE / PATCH → 非简单），再看 Content-Type（application/json → 非简单），最后看有没有自定义头或 Authorization。\n本题 A、B、D 都是简单请求，只有 C 会触发预检。'
    },
    {
      id: 'qn6',
      type: 'judge',
      typeLabel: '判断题',
      tags: [],
      stem: '只要页面启用了 HTTPS，浏览器就一定不会把请求的 Referer 泄露给第三方站点。',
      options: [
        { key: 'A', text: '正确' },
        { key: 'B', text: '错误' }
      ],
      answer: ['B'],
      explanation:
        'Referer 由 Referrer-Policy 控制，默认 strict-origin-when-cross-origin：跨站只发送 origin，同站才发送完整路径；HTTPS 只保护传输链路本身，并不阻止页面自身发出的引用头。',
      aiExplanation:
        '把 HTTPS 和 Referer 分开看：HTTPS 解决的是「传输过程被窃听/篡改」；Referer 是浏览器主动带上的信息，能带多少取决于 Referrer-Policy，而不是协议。所以 HTTPS 页面同样可能泄露来源站点。'
    }
  ],
  'f-js': [
    {
      id: 'qj1',
      type: 'single',
      typeLabel: '单选题',
      tags: ['代码题'],
      stem: '下面代码的输出顺序是什么？',
      codeLang: 'js',
      code: `console.log('A');
setTimeout(() => console.log('B'), 0);
Promise.resolve().then(() => console.log('C'));
console.log('E');`,
      options: [
        { key: 'A', text: 'A → B → C → E' },
        { key: 'B', text: 'A → E → C → B' },
        { key: 'C', text: 'A → E → B → C' },
        { key: 'D', text: 'A → C → E → B' }
      ],
      answer: ['B'],
      explanation:
        '事件循环遵循「同步 → 微任务 → 宏任务」。Promise.then 属于微任务，setTimeout 属于宏任务，即使延时为 0ms 也必须排在所有微任务之后。',
      aiExplanation:
        '把它当成三层抽屉：\n① 同步栈：A、E 立即打印；\n② 微任务抽屉：C（Promise 回调会在当前宏任务结束后立刻清空）；\n③ 宏任务队列：setTimeout 回调 B。\n口诀：同步 → 微 → 宏，0ms 只代表「下一个宏任务」，不是「立刻」。'
    },
    {
      id: 'qj2',
      type: 'fill',
      typeLabel: '填空题',
      tags: ['易错'],
      stem: 'CSS 中 box-sizing 的默认值是 ____；若希望 padding 与 border 一并计入元素宽高，需要设置为 ____。',
      accept: [['content-box'], ['border-box']],
      answer: ['content-box', 'border-box'],
      explanation:
        '默认 content-box 下 width 只计算内容区；border-box 会把 padding 与 border 一起算进设定的宽高，这通常更符合设计稿直觉。',
      aiExplanation:
        '记忆锚点：content-box 是「内容盒」，宽高只管文字与内部元素；border-box 是「边框盒」，宽高管到边框为止。\n实用建议：全局 `* { box-sizing: border-box }`，避免尺寸计算反复踩坑。'
    },
    {
      id: 'qj3',
      type: 'multi',
      typeLabel: '多选题',
      tags: ['常考'],
      stem: '以下哪些做法有助于改善前端首屏性能？',
      options: [
        { key: 'A', text: '路由级代码分割，减少首屏 JS 体积' },
        { key: 'B', text: '图片使用 WebP 并对非首屏图设置懒加载' },
        { key: 'C', text: '把所有第三方脚本同步放在 <head> 中' },
        { key: 'D', text: '关键 CSS 内联，非关键 CSS 异步加载' }
      ],
      answer: ['A', 'B', 'D'],
      explanation:
        '同步放在 <head> 的第三方脚本会阻塞 HTML 解析（C 错误）。代码分割、图片优化与关键 CSS 内联都是标准的首屏优化手段。',
      aiExplanation:
        '首屏优化四板斧：\n① JS 瘦身（路由级代码分割 / tree-shaking）；\n② 关键资源内联（首屏 CSS 内联）；\n③ 资源瘦身（WebP、懒加载、预加载关键图）；\n④ 减少阻塞（第三方脚本 async/defer）。\nC 属于典型的反模式。'
    },
    {
      id: 'qj4',
      type: 'short',
      typeLabel: '简答题',
      tags: [],
      stem: '闭包为什么能「捕获变量」而不是「捕获值」？',
      answer: ['闭包保存的是词法环境的引用'],
      model:
        '闭包保存的是函数创建时所在词法环境（作用域链）的引用，而不是变量在某一时刻的快照副本。当内层函数执行时，会沿着作用域链去读取外层作用域中变量当前的值，因此外层变量后续被修改，内层读到的是修改后的值。',
      explanation:
        '闭包 = 函数 + 其创建时的词法环境引用。存的是引用，所以内外层共享同一份绑定。',
      aiExplanation:
        '把它想成「门牌号」而不是「快递包裹」：闭包记住的是变量所在的房间号（作用域链引用），每次用的时候推门进去拿当下房间里的东西，而不是把当初那份拷贝带走。\n所以 for 循环里用 var 会共享同一个绑定，用 let 则每轮创建新绑定。',
      keywords: ['词法环境', '作用域链', '引用', '当前的值']
    }
  ],
  'f-os': [
    {
      id: 'qo1',
      type: 'single',
      typeLabel: '单选题',
      tags: [],
      stem: '下列关于进程与线程的说法，正确的是？',
      options: [
        { key: 'A', text: '同一进程内的线程共享地址空间' },
        { key: 'B', text: '线程是 CPU 调度的最小单位，进程是资源分配的单位' },
        { key: 'C', text: '进程切换一定比线程切换更频繁' },
        { key: 'D', text: '线程拥有独立的地址空间' }
      ],
      answer: ['B'],
      explanation:
        '进程是资源分配的基本单位，线程是 CPU 调度的基本单位。同一进程内的线程共享代码段、数据段与地址空间，因此线程切换开销远小于进程切换。',
      aiExplanation:
        '一句话记忆：进程负责「分资源」，线程负责「跑任务」。\n共享地址空间是线程最重要的特征，也是它通信高效、但一个线程崩溃可能拖垮整个进程的原因。'
    },
    {
      id: 'qo2',
      type: 'multi',
      typeLabel: '多选题',
      tags: [],
      stem: '死锁产生的必要条件包括哪些？',
      options: [
        { key: 'A', text: '互斥条件' },
        { key: 'B', text: '请求与保持条件' },
        { key: 'C', text: '不可剥夺条件' },
        { key: 'D', text: '循环等待条件' }
      ],
      answer: ['A', 'B', 'C', 'D'],
      explanation:
        '死锁四个必要条件必须同时满足：互斥、请求与保持、不可剥夺、循环等待。破坏任意一个即可预防死锁。',
      aiExplanation:
        '口诀：互请求、不剥夺、循等待。\n工程上最常用的是「按固定顺序申请资源」来破坏循环等待条件。'
    }
  ],
  'f-english': [
    {
      id: 'qe1',
      type: 'single',
      typeLabel: '单选题',
      tags: [],
      stem: 'diligent 最贴切的中文释义是？',
      options: [
        { key: 'A', text: '稀释的；淡薄的' },
        { key: 'B', text: '勤奋的；用功的' },
        { key: 'C', text: '美味的；可口的' },
        { key: 'D', text: '外交的；对外的' }
      ],
      answer: ['B'],
      explanation:
        'diligent 形容词，意为勤奋的、刻苦的，近义词 hard-working / studious；dilute 才是「稀释」。',
      aiExplanation:
        '词根联想：dilig- 表示「勤勉」，同源 diligent → 勤奋；dili- 来自 diligent，不要与 dilute（稀释，词根 lut- 意为「洗」）混淆。'
    },
    {
      id: 'qe2',
      type: 'multi',
      typeLabel: '多选题',
      tags: ['熟词僻义'],
      stem: '以下哪些单词在当前语境中属于「熟词僻义」用法？',
      options: [
        { key: 'A', text: 'novel 在此表示「新奇的」' },
        { key: 'B', text: 'address 在此表示「处理、解决」' },
        { key: 'C', text: 'air 在此表示「播出」' },
        { key: 'D', text: 'fine 在此表示「罚款」' }
      ],
      answer: ['A', 'B', 'C'],
      explanation:
        'novel 作形容词时意为「新奇的」，address 可作动词「处理」，air 可作动词「播送」。fine 表示「罚款」是名词/动词用法（名词 fine 才成立，动词义为处以罚款），本题语境下不选。',
      aiExplanation:
        '熟词僻义三条常见规律：\n① 名词转形容词（novel / fine / clean）；\n② 介词短语固定搭配（address a problem / air a show）；\n③ 词性转换（fine → 名词「罚款」）。\n判断时先看句子成分，名词位置优先考虑名词义。'
    }
  ],
  'f-physics': [
    {
      id: 'qp1',
      type: 'single',
      typeLabel: '单选题',
      tags: [],
      stem: '下列关于动量守恒定律适用条件的说法，正确的是？',
      options: [
        { key: 'A', text: '系统内物体之间必须存在弹力' },
        { key: 'B', text: '系统所受合外力为零' },
        { key: 'C', text: '系统内动能必须守恒' },
        { key: 'D', text: '碰撞必须是弹性碰撞' }
      ],
      answer: ['B'],
      explanation:
        '动量守恒的条件是系统所受合外力为零（或外力冲量可忽略）。系统内力不影响总动量；动能是否守恒取决于碰撞是否弹性，两者条件不同。',
      aiExplanation:
        '记忆：动量守恒看「外力」，能量守恒看「有没有损失」。\n内力再大（爆炸、弹簧释放）也不改变总动量；只有弹性碰撞才同时满足机械能守恒。'
    },
    {
      id: 'qp2',
      type: 'fill',
      typeLabel: '填空题',
      tags: [],
      stem: '一物体质量为 2 kg，速度大小为 3 m/s，其动量大小为 ____ kg·m/s。（填数值）',
      accept: [['6', '6 kg·m/s']],
      answer: ['6'],
      explanation: 'p = mv = 2 kg × 3 m/s = 6 kg·m/s，方向与速度方向一致。',
      aiExplanation:
        '动量 = 质量 × 速度，是矢量。代入时注意单位统一：kg 与 m/s 相乘得到 kg·m/s。'
    }
  ],
  'f-pm': [
    {
      id: 'qm1',
      type: 'single',
      typeLabel: '单选题',
      tags: [],
      stem: 'MoSCoW 需求优先级方法中的 "M" 代表什么？',
      options: [
        { key: 'A', text: 'Must have' },
        { key: 'B', text: 'May have' },
        { key: 'C', text: 'Could have' },
        { key: 'D', text: "Won't have" }
      ],
      answer: ['A'],
      explanation:
        'MoSCoW = Must have / Should have / Could have / Won\'t have（后者通常写作 "Won\'t have this time"）。',
      aiExplanation:
        '口诀：Must 必须做，Should 应该做，Could 可以做，Won\'t 这次不做。\n注意 C 的 Should 与 Co 的 Could 顺序容易混，按「承诺强度」从高到低记忆即可。'
    },
    {
      id: 'qm2',
      type: 'multi',
      typeLabel: '多选题',
      tags: [],
      stem: '评估需求优先级时，可以使用的客观维度包括？',
      options: [
        { key: 'A', text: '业务价值（用户影响面 / 收入贡献）' },
        { key: 'B', text: '实现成本（人力与周期）' },
        { key: 'C', text: '提出人个人的偏好' },
        { key: 'D', text: '风险与上下游依赖关系' }
      ],
      answer: ['A', 'B', 'D'],
      explanation:
        '优先级应由可量化的价值、成本与风险共同决定；个人偏好属于主观噪声，应尽量剔除以保证评估一致。',
      aiExplanation:
        '可用的框架：RICE（Reach / Impact / Confidence / Effort）、Kano、Karn 价值-成本四象限。\n共同点是都需要客观输入，主观偏好会让评估不可复现。'
    }
  ]
}

export const allQuestions = Object.values(questionBank).flat()

// ---------------------------------------------------------------------------
// AI 拆题结果（45 题，其中 3 题格式存疑待校对）
// ---------------------------------------------------------------------------
const briefParse = [
  ['单选题', 'HTTP/1.1 默认的持久连接策略是？', 'A'],
  ['多选题', '以下哪些属于对称加密算法？', 'A、C'],
  ['单选题', 'DNS 解析默认使用哪种传输层协议？', 'B'],
  ['填空题', 'HTTP 状态码 404 表示资源未找到，502 表示 ____。', '网关错误'],
  ['单选题', 'TCP 的拥塞控制主要发生在哪个层面？', 'C'],
  ['判断题', 'HTTP/2 的多路复用意味着不再需要 TCP。', '错误'],
  ['单选题', '下列哪个响应头可以控制缓存的最大存活时间？', 'A'],
  ['填空题', '同源策略要求 ____、____、____ 三者完全相同。', '协议、域名、端口'],
  ['单选题', 'QUIC 协议运行在哪一层传输协议之上？', 'UDP'],
  ['多选题', '哪些做法可以缩短 TLS 首次握手耗时？', 'A、B'],
  ['单选题', 'TCP 的拥塞窗口由哪个阶段直接决定？', 'B'],
  ['判断题', 'Cookie 的 SameSite 属性可以缓解 CSRF。', '正确'],
  ['单选题', 'HSTS 响应头的作用是什么？', '强制 HTTPS'],
  ['填空题', 'HTTPS 握手协商的加密套件名称由 ____ 和 ____ 组成。', '加密算法、哈希算法'],
  ['单选题', '代理服务器工作在 OSI 模型的哪一层？', '应用层'],
  ['多选题', '以下哪些属于常见的负载均衡策略？', 'A、C'],
  ['单选题', 'NAT 技术主要解决什么问题？', '地址复用'],
  ['判断题', 'UDP 不做拥塞控制，因此永远比 TCP 更快。', '错误'],
  ['单选题', 'ARP 协议工作在哪个层次？', '网络层'],
  ['填空题', '一个 TCP 连接由 ____ 元组唯一标识。', '源 IP、源端口、目的 IP、目的端口'],
  ['单选题', 'HTTP/3 的底层传输协议是？', 'QUIC'],
  ['多选题', '哪些做法可以防止 SQL 注入？', 'A、B、D'],
  ['单选题', 'CDN 的主要作用是什么？', '就近分发静态资源'],
  ['判断题', 'WebSocket 建立连接前必须先经过 HTTP 升级握手。', '正确'],
  ['填空题', '幂等性指的是 ______ 条件下请求可重复执行。', '相同'],
  ['单选题', 'Range 请求属于哪一种 HTTP 头部？', '条件请求头'],
  ['多选题', '哪些属于常见的缓存失效策略？', 'A、B、C'],
  ['单选题', '在 HTTP 中，PUT 与 POST 的核心区别是？', 'PUT 幂等'],
  ['填空题', '跨域资源共享的响应头是 ____。', 'Access-Control-Allow-Origin'],
  ['单选题', '下列哪个状态码表示「永久移动」？', '301']
]

// 用于演示导入字数规则：>200 字需二次确认，>=500 字直接拒绝
const longMid =
  '某互联网公司在一次内部安全审计中发现，核心交易系统对外暴露的查询接口存在严重的访问控制缺陷：未登录用户只要构造带有 orderId 参数的请求，遍历自增主键即可越权读取任意用户的订单详情，包括收货人姓名、手机号、详细地址与下单金额。研发团队在复现时发现，接口层既没有校验会话令牌，也没有做归属校验；网关层的限流规则虽然存在，但只按 IP 维度生效，因此攻击者可以稳定地在低频请求下完成全量数据遍历。安全团队给出的修复建议分为两步：第一步在接口层强制校验登录态与订单归属，第二步把自增主键替换为不可枚举的雪花 ID，并为历史数据做一次脱敏迁移。'

const longOver =
  longMid +
  '在方案评审会上，架构团队补充了另外三点风险。第一是审计缺失：当前系统没有对敏感字段的读取行为留存操作日志，日志只记录了接口的入参摘要，没有记录调用者身份与返回结果条数，因此即便攻击发生，也无法确定数据外泄的范围与时间窗口，只能依赖外部安全设备的流量侧推断来粗略估算。第二是缓存穿透：由于订单详情接口在缓存未命中时会回源数据库，而缓存键仅由 orderId 拼装，攻击者使用不存在的 ID 即可制造大量缓存穿透请求，数据库连接池在几分钟内被打满，进而拖垮整个交易链路。第三是跨租户越权：多租户系统原本通过 tenant_id 字段做行级隔离，但历史代码里有一处查询为了性能直接跳过了租户条件，只要拿到任意租户的合法 ID，就能读到其他租户的数据，这部分风险独立于前两点，必须单独修复。' +
  '安全团队据此把整改工作拆成了四个阶段并给出验收标准：第一阶段在一周内完成全量接口的越权扫描与自动化回归用例补充，要求新增用例覆盖横向越权、纵向越权与未登录三种场景；第二阶段用两周时间完成订单查询链路的改造，强制接入统一鉴权中间件，并把 owner_id 与 tenant_id 的校验下沉到数据访问层，禁止在业务代码中绕过；第三阶段用一周时间完成数据治理，包括历史订单主键迁移、日志字段补齐与操作留痕能力的落地，验收时需要能够通过任意一次查询反查到具体调用方；第四阶段则交给蓝队做红蓝对抗验证，由攻防团队在预发环境模拟攻击者的遍历与缓存穿透行为，只有在两种手法均被有效拦截且监控告警能够及时触发时，才允许关闭高危工单。整个整改期间，涉及订单金额与用户身份信息的接口需要临时开启更严格的限流阈值，并对全量历史订单做一次外部可访问性扫描，扫描结果需要由安全负责人与业务负责人共同签字确认。'

export const parseItems = [
  {
    id: 'p-blur1',
    qid: '',
    typeLabel: '单选题',
    text: '（图片模糊，文字过少）',
    answer: '—',
    needReview: true,
    unreadable: true,
    reviewNote: '图片过于模糊，AI 未能提取出有效题干'
  },
  {
    id: 'p-blur2',
    qid: '',
    typeLabel: '简答题',
    text: '看图',
    answer: '—',
    needReview: true,
    unreadable: true,
    reviewNote: '扫描件分辨率过低，仅提取到 2 个字，无法补全题目'
  },
  {
    id: 'p-img',
    qid: 'qj1',
    typeLabel: '单选题',
    text: '下面这段代码的输出结果是什么？（含代码块）',
    answer: 'B',
    needReview: false,
    images: [
      {
        name: 'docx-figure-1.svg',
        caption: '随题插入的 DOCX 内嵌图片',
        src:
          'data:image/svg+xml;utf8,' +
          encodeURIComponent(
            '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 120"><rect width="320" height="120" rx="10" fill="#f5f3ff" stroke="#ddd6fe"/><text x="160" y="46" text-anchor="middle" font-family="sans-serif" font-size="14" fill="#7c3aed">DOCX 内嵌示意图</text><text x="160" y="72" text-anchor="middle" font-family="sans-serif" font-size="12" fill="#71717a">图片与对应题目一起入库</text><text x="160" y="96" text-anchor="middle" font-family="sans-serif" font-size="11" fill="#a1a1aa">随题自适应缩放显示</text></svg>'
          )
      }
    ]
  },
  {
    id: 'p-long', qid: '',
    typeLabel: '简答题',
    text: longMid,
    answer: '要点：接口层强制鉴权 + 行级归属校验 + 主键不可枚举',
    needReview: true,
    reviewNote: '题干超过 200 字，导入前需确认'
  },
  {
    id: 'p-over', qid: '',
    typeLabel: '简答题',
    text: longOver,
    answer: '要点：四阶段整改（越权扫描 / 链路改造 / 数据治理 / 对抗验证）',
    needReview: true,
    reviewNote: '题干超过 500 字，超出导入上限'
  },
  {
    id: 'p1', qid: 'qn1',
    typeLabel: '单选题',
    text: '在 TCP 建立连接的三次握手中，客户端发出的第一个报文段，其 TCP 标志位包含哪些标志？',
    answer: 'B',
    needReview: false
  },
  {
    id: 'p2', qid: 'qn2',
    typeLabel: '多选题',
    text: '关于 HTTP 状态码，下列说法正确的有哪些？',
    answer: 'A、C',
    needReview: false
  },
  {
    id: 'p3', qid: 'qn4',
    typeLabel: '简答题',
    text: '为什么 TCP 建立连接需要三次握手，而不能只用两次？',
    answer: '要点：双向确认 + 序号同步',
    needReview: true,
    reviewNote: '原文为填空形式，已转写为简答题'
  },
  {
    id: 'p4', qid: 'qn3',
    typeLabel: '填空题',
    text: '强缓存与协商缓存分别由哪个响应头控制？',
    answer: 'Cache-Control / ETag',
    needReview: false
  },
  {
    id: 'p5', qid: 'qn5',
    typeLabel: '单选题',
    text: '下列哪种跨域请求会先触发 CORS 预检（OPTIONS）请求？',
    answer: 'C',
    needReview: false
  },
  {
    id: 'p6', qid: 'qj3',
    typeLabel: '多选题',
    text: '以下哪些做法有助于改善前端首屏性能？',
    answer: 'A、B、D',
    needReview: true,
    reviewNote: '选项 D 表述可能被截断，请确认原意'
  },
  {
    id: 'p7', qid: 'qj1',
    typeLabel: '单选题',
    text: '下面这段代码的输出结果是什么？（含代码块）',
    answer: 'B',
    needReview: false
  },
  {
    id: 'p8', qid: 'qj4',
    typeLabel: '简答题',
    text: '闭包为什么能「捕获变量」而不是「捕获值」？',
    answer: '要点：词法环境引用',
    needReview: false
  },
  {
    id: 'p9', qid: 'qn6',
    typeLabel: '判断题',
    text: '只要启用了 HTTPS，浏览器就不会泄露 Referer。',
    answer: '错误',
    needReview: true,
    reviewNote: '原句否定词位置被换行打断'
  },
  ...briefParse.map(([typeLabel, text, answer], i) => ({
    id: `pb${i + 1}`,
    typeLabel,
    text,
    answer,
    needReview: false
  }))
]

export const parseTotal = 47

/* ---------------------------------------------------------------------------
 * 拍照导入：AI 批量识别的题目（OCR 结果，个别需人工校对）
 * ------------------------------------------------------------------------- */
export const photoParseItems = [
  {
    id: 'ph1',
    qid: '',
    typeLabel: '单选题',
    text: '在 TCP 建立连接的三次握手中，客户端发出的第一个报文段，其 TCP 标志位包含哪些标志？',
    answer: 'B',
    needReview: false
  },
  {
    id: 'ph2',
    qid: '',
    typeLabel: '多选题',
    text: '关于 HTTP 状态码，下列说法正确的有哪些？',
    answer: 'A、C',
    needReview: false
  },
  {
    id: 'ph3',
    qid: '',
    typeLabel: '判断题',
    text: '只要启用了 HTTPS，浏览器就不会泄露 Referer。',
    answer: '错误',
    needReview: true,
    reviewNote: 'OCR 识别时否定词被换行打断，请确认原意'
  },
  {
    id: 'ph4',
    qid: '',
    typeLabel: '填空题',
    text: '强缓存与协商缓存分别由哪个响应头控制？',
    answer: 'Cache-Control / ETag',
    needReview: false
  },
  {
    id: 'ph5',
    qid: '',
    typeLabel: '单选题',
    text: '下列哪种跨域请求会先触发 CORS 预检（OPTIONS）请求？',
    answer: 'C',
    needReview: false
  },
  {
    id: 'ph6',
    qid: '',
    typeLabel: '简答题',
    text: '为什么 TCP 建立连接需要三次握手，而不能只用两次？',
    answer: '要点：双向确认 + 序号同步',
    needReview: true,
    reviewNote: '拍到的是课本插页，题干缺最后一句，请补充'
  },
  {
    id: 'ph7',
    qid: '',
    typeLabel: '多选题',
    text: '以下哪些做法有助于改善前端首屏性能？',
    answer: 'A、B、D',
    needReview: true,
    reviewNote: '选项 D 表述可能被截断，请确认原意'
  },
  {
    id: 'ph8',
    qid: '',
    typeLabel: '简答题',
    text: '闭包为什么能「捕获变量」而不是「捕获值」？',
    answer: '要点：词法环境引用',
    needReview: false
  }
]

export const photoTotal = photoParseItems.length
