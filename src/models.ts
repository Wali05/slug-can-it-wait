// Everything in this file is copied from slugllm.com. Nothing here is invented.

export const SITE = 'https://www.slugllm.com/'
export const READ_ON = '25 Dec 2026'

export type Kind = 'Text' | 'Image' | 'Video' | 'Speech'

export interface Model {
  id: string
  name: string
  kind: Kind
  /** The published "~N min" wait. */
  waitMin: number
  /** The published "N% less". */
  savingPct: number
  slugPrice: string
  comparePrice: string
  /** Whose price Slug compares against. */
  compareWith: string
  unit: string
  /** Text waits are time to first token. The answer then arrives at 10+ tok/s. */
  toFirstToken?: true
}

export const MODELS: readonly Model[] = [
  {
    id: 'qwen3-tts-1.7b',
    name: 'Qwen3-TTS 1.7B',
    kind: 'Speech',
    waitMin: 5,
    savingPct: 50,
    slugPrice: '$5.00',
    comparePrice: '$10.00',
    compareWith: 'Alibaba Cloud',
    unit: 'per 1M characters',
  },
  {
    id: 'deepseek-v4.1-flash',
    name: 'DeepSeek V4.1 Flash',
    kind: 'Text',
    waitMin: 10,
    savingPct: 62,
    slugPrice: '$0.06 in, $0.22 out',
    comparePrice: '$0.15 in, $0.60 out',
    compareWith: 'DeepSeek',
    unit: 'per 1M tokens',
    toFirstToken: true,
  },
  {
    id: 'ming-image-0.2-design',
    name: 'Ming Image 0.2 Design',
    kind: 'Image',
    waitMin: 10,
    savingPct: 50,
    slugPrice: '$0.005',
    comparePrice: '$0.010',
    compareWith: 'DeepInfra',
    unit: 'per 1024×1024 image',
  },
  {
    id: 'pika-h3-flex',
    name: 'Pika H3 Flex',
    kind: 'Video',
    waitMin: 15,
    savingPct: 25,
    slugPrice: '$0.015',
    comparePrice: '$0.02',
    compareWith: 'Pika',
    unit: 'per second at 768p',
  },
  {
    id: 'qwen-image-edit-2511',
    name: 'Qwen Image Edit 2511',
    kind: 'Image',
    waitMin: 15,
    savingPct: 90,
    slugPrice: '$0.0045',
    comparePrice: '$0.045',
    compareWith: 'Alibaba Cloud',
    unit: 'per image',
  },
  {
    id: 'minimax-h3',
    name: 'MiniMax H3',
    kind: 'Video',
    waitMin: 20,
    savingPct: 50,
    slugPrice: '$0.04',
    comparePrice: '$0.08',
    compareWith: 'MiniMax',
    unit: 'per second at 768p',
  },
]

export const LONGEST_WAIT = Math.max(...MODELS.map((m) => m.waitMin))

export const modelUrl = (model: Model) => `${SITE}models/${model.id}/`

export function getModel(id: string): Model {
  const model = MODELS.find((m) => m.id === id)
  if (!model) throw new Error(`Unknown model: ${id}`)
  return model
}
