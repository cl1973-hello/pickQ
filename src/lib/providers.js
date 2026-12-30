// First entry is the default on selection. Keep vendor credentials separate.
export const PROVIDERS = [
  {
    key: 'openai',
    name: 'OpenAI',
    mark: 'AI',
    base: 'https://api.openai.com/v1',
    models: ['gpt-6.3-astra', 'gpt-6.2-sol', 'gpt-6-luna'],
    vision: true
  },
  {
    key: 'minimax',
    name: 'MiniMax',
    mark: 'M',
    base: 'https://api.minimax.io/v1',
    models: ['MiniMax-M4', 'MiniMax-M4-Highspeed', 'MiniMax-M3.1-Flash'],
    vision: true
  },
  {
    key: 'kimi',
    name: 'Kimi',
    mark: 'K',
    base: 'https://api.moonshot.cn/v1',
    models: ['kimi-k3.1-pro', 'kimi-k3.1-pro-highspeed', 'kimi-k3'],
    vision: true
  },
  {
    key: 'zhipu',
    name: '智谱 GLM',
    mark: 'GLM',
    base: 'https://open.bigmodel.cn/api/paas/v4',
    models: ['glm-5.4', 'glm-5.3'],
    vision: true
  },
  {
    key: 'deepseek',
    name: 'DeepSeek',
    mark: 'DS',
    base: 'https://api.deepseek.com/v1',
    models: ['deepseek-flash', 'deepseek-v4-pro'],
    vision: true
  },
  {
    key: 'doubao',
    name: '豆包',
    mark: '豆',
    base: 'https://ark.cn-beijing.volces.com/api/v3',
    models: ['doubao-seed-2-2-turbo-261215', 'doubao-seed-2-1-pro-260915', 'doubao-seed-2-1-lite-260915'],
    vision: true
  },
  {
    key: 'qwen',
    name: '通义千问',
    mark: '通',
    base: 'https://dashscope.aliyuncs.com/compatible-mode/v1',
    models: ['qwen4-max', 'qwen3.8-max', 'qwen-plus'],
    vision: true
  },
  {
    key: 'custom',
    name: 'OpenAI 兼容',
    mark: 'OA',
    base: '',
    models: [],
    vision: true
  },
  {
    key: 'claude',
    name: 'Claude',
    mark: 'C',
    base: 'https://api.anthropic.com/v1',
    models: ['claude-opus-5-5', 'claude-sonnet-5-5', 'claude-haiku-5-5'],
    vision: true
  }
]

export const defaultProvider = PROVIDERS.find(p=>p.key==='deepseek')
