/*!
 * api.js — Standalone multi-provider AI chat client.
 *
 * Fully self-contained: zero dependencies besides the browser's native `fetch`.
 * This file is NOT wired into the Code Editor project — copy it into any other
 * project and use it on its own, e.g.:
 *
 *   <script src="api.js"></script>
 *   <script>
 *     const reply = await API.chat('gemini', {
 *       apiKey: 'YOUR_KEY',
 *       messages: [{ role: 'user', content: 'Hello!' }],
 *       system: 'You are a helpful assistant.'   // optional
 *     });
 *     console.log(reply);
 *   </script>
 *
 * Supported provider ids (API.PROVIDERS has full details on each):
 *   gemini, anthropic, openrouter, groq, cerebras, github, cloudflare,
 *   alibaba, mistral, zai, cohere, huggingface, siliconflow, nvidia, openai
 *
 * v2 (4 November 2026): adds chatEx (images, PDFs, audio, JSON answers, web and
 * Google Maps grounding with sources), generateImage, and TASKS / runTask for
 * giving each job in an app its own model with fallbacks. See the block above
 * the export at the bottom. chat() is unchanged for existing callers.
 *
 * OpenRouter pricing below was refreshed from the live /models catalog on
 * 3 September 2026. Two pseudo-models route automatically instead of naming one:
 *   '__free_auto__' — try the free tier in order until one answers
 *   '__cheapest__'  — sort the live catalog by price and take the cheapest that answers
 *
 * API.chat(providerId, opts) -> Promise<string>
 *   opts.apiKey     (required)  your API key for that provider
 *   opts.model      (optional)  defaults to API.PROVIDERS[providerId].defaultModel
 *   opts.messages   (required)  [{ role: 'user'|'assistant', content: '...' }, ...]
 *   opts.system     (optional)  system prompt string
 *   opts.accountId  (required for 'cloudflare' only) your Cloudflare account id
 *   opts.proxy      (optional)  CORS proxy URL prefix, e.g. 'https://my-worker.workers.dev/?url='
 *                    — needed for providers where PROVIDERS[id].needsProxy is true
 *                    (nvidia, cloudflare, alibaba currently block direct browser calls)
 *   opts.appTitle   (optional)  sent as X-Title / HTTP-Referer to OpenRouter
 *
 * Thrown errors have `.rateLimited = true` when the provider returned HTTP 429,
 * so you can detect and handle that case distinctly from other failures.
 *
 * API.PROVIDERS      — full catalog: models, free-tier limits, pricing, links
 * API.MODEL_TYPES     — icon/label per model capability (chat, code, vision, ...)
 * API.PROVIDER_ENDPOINTS — base URL (or fn for cloudflare) per provider
 * API.PROVIDER_LOGOS  — inline SVG logo per provider, 24x24 viewBox
 * API.listModels(providerId) — convenience: returns PROVIDERS[id].models
 * API.listMediaModels(kind)  — image/video GENERATORS, flattened across providers
 * API.MEDIA_MODELS    — the same list, precomputed
 *
 * models vs mediaModels: `models` holds only things that can hold a conversation,
 * because that list feeds the chat picker and the fallback chain. Image and video
 * generators live in `mediaModels` and never appear as an LLM.
 *
 * Free-tier numbers are APPROXIMATE — always check the
 * `limitsLink` on each provider for current numbers before relying on them.
 * Google no longer publishes per-model free limits at all; see AI Studio.
 */
(function (global) {
    'use strict';

    // ─── Model capability types ────────────────────────────────────────────────
    const MODEL_TYPES = {
        chat:      { icon: '💬', label: 'Chat / Text generation' },
        code:      { icon: '⌨️', label: 'Code generation' },
        reasoning: { icon: '🧠', label: 'Reasoning / Thinking' },
        vision:    { icon: '👁️', label: 'Vision (understands images)' },
        stt:       { icon: '🎤', label: 'Speech-to-Text (audio → text)' },
        tts:       { icon: '🔊', label: 'Text-to-Speech (text → audio)' },
        image:     { icon: '🖼️', label: 'Image generation' },
        video:     { icon: '🎬', label: 'Video generation' },
        audio:     { icon: '🎧', label: 'Audio understanding' },
        guard:     { icon: '🛡️', label: 'Safety / moderation' },
        agent:     { icon: '🌐', label: 'Agent (web search + tools)' },
        translate: { icon: '🌍', label: 'Translation' }
    };

    // ─── Provider + model catalog ──────────────────────────────────────────────
    // free: { rpm, rpd, tpm, tpd, note } — requests/tokens per minute/day.
    // price: { in, out } USD per 1M tokens (omitted when the model is free-only).
    // chatOk: false → not usable as a chat/coder model (info only, e.g. TTS/STT/image).
    const PROVIDERS = {

        gemini: {
            name: 'Google Gemini',
            icon: '✨',
            tagline: 'Google AI Studio — generous free tier',
            keyLink: 'https://aistudio.google.com/app/apikey',
            limitsLink: 'https://ai.google.dev/gemini-api/docs/rate-limits',
            keyPlaceholder: 'Paste your Gemini API key',
            freeNote: 'Free tier with no credit card. Google stopped publishing per-model free limits — your live quota is shown at aistudio.google.com/rate-limit. Prices below are per 1M tokens, checked against ai.google.dev/gemini-api/docs/pricing.',
            defaultModel: 'gemini-3.7-flash',
            models: [
                { id: 'gemini-3.7-flash',      label: 'Gemini 3.7 Flash ⭐',   types: ['chat','code','reasoning','vision'], ctx: '1M',  free: { note: 'free tier — live quota in AI Studio' }, price: { in: 0.75, out: 3.75 }, desc: 'Newest Flash — built for coding and agentic work. Promo pricing until 31 Dec 2026 ($1.50/$7.50 after).' },
                { id: 'gemini-3.6-flash',      label: 'Gemini 3.6 Flash',      types: ['chat','code','reasoning','vision'], ctx: '1M',  free: { note: 'free tier — live quota in AI Studio' }, price: { in: 0.75, out: 3.75 }, desc: 'Previous 3.x Flash, same price. Useful as a fallback sibling.' },
                { id: 'gemini-3.5-flash',      label: 'Gemini 3.5 Flash',      types: ['chat','code','reasoning','vision'], ctx: '1M',  free: { note: 'free tier — live quota in AI Studio' }, price: { in: 1.50, out: 9 },    desc: 'Heavier Flash — stronger, and the most expensive of the Flash line.' },
                { id: 'gemini-3.5-flash-lite', label: 'Gemini 3.5 Flash Lite', types: ['chat','vision'],                    ctx: '1M',  free: { note: 'free tier — live quota in AI Studio' }, price: { in: 0.30, out: 2.5 },  desc: 'Cheap and quick, still on the 3.5 generation.' },
                { id: 'gemini-3.1-flash-lite', label: 'Gemini 3.1 Flash Lite', types: ['chat','vision'],                    ctx: '1M',  free: { note: 'free tier — live quota in AI Studio' }, price: { in: 0.25, out: 1.5 },  desc: 'Cheapest current-generation Gemini. Audio input billed at $0.50.' },
                { id: 'gemini-3.1-pro-preview', label: 'Gemini 3.1 Pro (preview)', types: ['chat','code','reasoning','vision'], ctx: '1M', free: { note: 'no free tier' },                price: { in: 2, out: 12 },      desc: 'Strongest Gemini. Above 200k context it bills $4 in / $18 out.' },
                { id: 'gemini-2.5-pro',        label: 'Gemini 2.5 Pro',        types: ['chat','reasoning','vision'],        ctx: '1M',  free: { note: 'free tier — live quota in AI Studio' }, price: { in: 1.25, out: 10 },   desc: 'Previous flagship. Above 200k context it bills $2.50 in / $15 out.' },
                { id: 'gemini-2.5-flash',      label: 'Gemini 2.5 Flash',      types: ['chat','vision'],                    ctx: '1M',  free: { note: 'free tier — live quota in AI Studio' }, price: { in: 0.30, out: 2.5 },  desc: 'The old default. Still solid and widely available.' },
                { id: 'gemini-2.5-flash-lite', label: 'Gemini 2.5 Flash Lite', types: ['chat'],                             ctx: '1M',  free: { note: 'free tier — live quota in AI Studio' }, price: { in: 0.10, out: 0.4 },  desc: 'Cheapest Gemini of any generation.' },
                { id: 'gemma-3-27b-it',        label: 'Gemma 3 27B',           types: ['chat'],                             ctx: '128k', free: { rpm: 30, rpd: 14400 },                                                 desc: 'Open model, fully free, huge daily quota.' },
                { id: 'gemma-3-12b-it',        label: 'Gemma 3 12B',           types: ['chat'],                             ctx: '128k', free: { rpm: 30, rpd: 14400 },                                                 desc: 'Open model, fully free.' }
            ],
            // Image and video generators live here rather than in `models` so the
            // Creator Brain's model dropdown stays a list of things that can hold a
            // conversation. Nothing routes chat through these — see MEDIA_MODELS.
            mediaModels: [
                { id: 'gemini-3.1-flash-image',      label: 'Nano Banana 2',       kind: 'image', price: { perImage: 0.045, in: 0.50 }, desc: 'Current default image model. ~$0.045 per 512px image.' },
                { id: 'gemini-3.1-flash-lite-image', label: 'Nano Banana 2 Lite',  kind: 'image', price: { perImage: 0.034, in: 0.25 }, desc: 'Cheapest Google image model. ~$0.034 per 1024px image.' },
                { id: 'gemini-3-pro-image',          label: 'Nano Banana Pro',     kind: 'image', price: { perImage: 0.134, in: 2 },    desc: 'Best quality, 1K/2K output. ~$0.134 per image.' },
                { id: 'gemini-2.5-flash-image',      label: 'Nano Banana',         kind: 'image', price: { perImage: 0.039, in: 0.30 }, desc: 'Previous generation, still cheap and stable.' },
                { id: 'veo-3.1-generate-preview',    label: 'Veo 3.1',             kind: 'video', price: { perSecond: 0.40 },           desc: 'Video with sound, 720p/1080p. $0.40/sec standard, $0.10–0.30 on Fast.' },
                { id: 'veo-3.1-lite-generate-preview', label: 'Veo 3.1 Lite',      kind: 'video', price: { perSecond: 0.08 },           desc: 'Cheapest Veo — $0.05–0.08/sec. The one to use for whole videos.' }
            ]
        },

        anthropic: {
            name: 'Anthropic (Claude)',
            icon: '🅰️',
            tagline: 'Claude — the best coding models',
            keyLink: 'https://console.anthropic.com/settings/keys',
            limitsLink: 'https://docs.anthropic.com/en/api/rate-limits',
            docsLink: 'https://docs.anthropic.com',
            keyPlaceholder: 'sk-ant-...',
            freeNote: 'No free tier — prepaid credits (from $5). Works directly from the browser (CORS enabled by Anthropic). Prices are approximate — check the console.',
            defaultModel: 'claude-sonnet-5-5',
            models: [
                { id: 'claude-sonnet-5-5',          label: 'Claude Sonnet 5.5 ⭐', types: ['chat','code','reasoning','vision','agent'], ctx: '1M',   free: { note: 'no free tier' }, price: { in: 3,  out: 15 }, desc: 'Newest Sonnet — the everyday default. Web search tool supported.' },
                { id: 'claude-opus-5-5',            label: 'Claude Opus 5.5',      types: ['chat','code','reasoning','vision','agent'], ctx: '1M',   free: { note: 'no free tier' }, price: { in: 5,  out: 25 }, desc: 'Newest Opus — hardest problems, long agentic work.' },
                { id: 'claude-haiku-5-5',           label: 'Claude Haiku 5.5',     types: ['chat','code','vision'],                     ctx: '200k', free: { note: 'no free tier' }, price: { in: 1,  out: 5 },  desc: 'Fast and cheap; good for extraction and translation.' },
                { id: 'claude-fable-5-1',           label: 'Claude Fable 5.1',     types: ['chat','code','reasoning','vision','agent'], ctx: '1M',   free: { note: 'no free tier · premium tier' }, desc: 'Top tier above Opus.' },
                { id: 'claude-sonnet-5',            label: 'Claude Sonnet 5 ⭐',   types: ['chat','code','vision'],             ctx: '200k', free: { note: 'no free tier' }, price: { in: 3,  out: 15 }, desc: 'Latest Sonnet — elite coder, best value.' },
                { id: 'claude-opus-5',              label: 'Claude Opus 5',        types: ['chat','code','reasoning','vision'], ctx: '200k', free: { note: 'no free tier' }, price: { in: 5,  out: 25 }, desc: 'Most capable Opus — hardest problems.' },
                { id: 'claude-haiku-4-5-20251001',  label: 'Claude Haiku 4.5',     types: ['chat','code','vision'],             ctx: '200k', free: { note: 'no free tier' }, price: { in: 1,  out: 5 },  desc: 'Fast & cheap, still near-frontier coding.' },
                { id: 'claude-fable-5',             label: 'Claude Fable 5',       types: ['chat','code','reasoning','vision'], ctx: '200k', free: { note: 'no free tier · premium tier' }, desc: 'Mythos-class tier above Opus — most intelligent Claude.' }
            ]
        },

        openrouter: {
            name: 'OpenRouter',
            icon: '🔀',
            tagline: 'One key → hundreds of models, many free',
            keyLink: 'https://openrouter.ai/keys',
            limitsLink: 'https://openrouter.ai/docs/api-reference/limits',
            keyPlaceholder: 'Paste your OpenRouter API key',
            freeNote: 'Free models: ~20 requests/min, 50 requests/day (1000/day if you hold $10+ credits). Below is every 🆓 free model plus every paid model that lists at $1 or less per 1M tokens in and out — cheapest first, priced from the live catalog on 3 September 2026. Two auto options sit at the top: ⚡ Free Auto tries the free tier in order, and 💰 Cheapest sorts the WHOLE catalog by price at call time and takes the cheapest one that answers, so a price cut applies without an update here. The free lineup ROTATES and OpenRouter has delisted whole free tiers before, so a named free model that 404s falls back to Free Auto automatically. Batch-only variants are left out: they do not answer in real time.',
            defaultModel: '__free_auto__',
            liveList: true,
            models: [
                { id: '__free_auto__',  label: '⚡ Free Auto — best available free model', types: ['chat','code'], ctx: '—', free: { rpm: 20, rpd: 50, note: '1000/day with $10 credits' }, desc: 'Automatically tries the free models below, in order, until one answers.' },
                { id: '__cheapest__',   label: '💰 Cheapest — lowest price that answers', types: ['chat','code'], ctx: '—', free: { note: 'paid, but the least it can cost' }, desc: 'Sorts every model on your key by price and uses the cheapest one that works. Free models first, then the cheapest paid tier.' },

                /* ── free ── */
                { id: 'thinkingmachines/inkling-small:free', label: 'Thinking Machines: Inkling Small 🆓', types: ['chat','reasoning','vision'], ctx: '1M', free: { rpm: 20, rpd: 50, note: 'rotates — see note above' } },
                { id: 'thinkingmachines/inkling:free', label: 'Thinking Machines: Inkling 🆓', types: ['chat','reasoning','vision'], ctx: '1M', free: { rpm: 20, rpd: 50, note: 'rotates — see note above' } },
                { id: 'minimax/minimax-m3:free', label: 'MiniMax: MiniMax M3 🆓', types: ['chat','reasoning','vision'], ctx: '1M', free: { rpm: 20, rpd: 50, note: 'rotates — see note above' } },
                { id: 'nvidia/nemotron-3.5-lightning:free', label: 'NVIDIA: Nemotron 3.5 Lightning 🆓', types: ['chat','reasoning'], ctx: '1M', free: { rpm: 20, rpd: 50, note: 'rotates — see note above' } },
                { id: 'nvidia/nemotron-3-ultra-550b-a55b:free', label: 'NVIDIA: Nemotron 3 Ultra 🆓', types: ['chat','reasoning'], ctx: '1M', free: { rpm: 20, rpd: 50, note: 'rotates — see note above' } },
                { id: 'dots-studio/dots-3-note-preview:free', label: 'Dots Studio: Dots3-Note Preview 🆓', types: ['chat','vision'], ctx: '512k', free: { rpm: 20, rpd: 50, note: 'rotates — see note above' } },
                { id: 'inclusionai/ling-3.0-flash-fin:free', label: 'Ling 3.0 Flash Fin 🆓', types: ['chat','reasoning'], ctx: '262k', free: { rpm: 20, rpd: 50, note: 'rotates — see note above' } },
                { id: 'poolside/laguna-s-2.1:free', label: 'Poolside: Laguna S 2.1 🆓', types: ['chat','code'], ctx: '262k', free: { rpm: 20, rpd: 50, note: 'rotates — see note above' } },
                { id: 'poolside/laguna-xs-2.1:free', label: 'Poolside: Laguna XS 2.1 🆓', types: ['chat','code'], ctx: '262k', free: { rpm: 20, rpd: 50, note: 'rotates — see note above' } },
                { id: 'google/gemma-4-26b-a4b-it:free', label: 'Google: Gemma 4 26B A4B 🆓', types: ['chat','vision'], ctx: '262k', free: { rpm: 20, rpd: 50, note: 'rotates — see note above' } },
                { id: 'google/gemma-4-31b-it:free', label: 'Google: Gemma 4 31B 🆓', types: ['chat','vision'], ctx: '262k', free: { rpm: 20, rpd: 50, note: 'rotates — see note above' } },
                { id: 'nvidia/nemotron-3-super-120b-a12b:free', label: 'NVIDIA: Nemotron 3 Super 🆓', types: ['chat','reasoning'], ctx: '262k', free: { rpm: 20, rpd: 50, note: 'rotates — see note above' } },
                { id: 'cohere/north-mini-code:free', label: 'Cohere: North Mini Code 🆓', types: ['chat'], ctx: '256k', free: { rpm: 20, rpd: 50, note: 'rotates — see note above' } },
                { id: 'z-ai/glm-5.2:free', label: 'Z.ai: GLM 5.2 🆓', types: ['chat','reasoning'], ctx: '256k', free: { rpm: 20, rpd: 50, note: 'rotates — see note above' } },
                { id: 'nvidia/nemotron-3-nano-omni-30b-a3b-reasoning:free', label: 'NVIDIA: Nemotron 3 Nano Omni 🆓', types: ['chat','reasoning','vision'], ctx: '256k', free: { rpm: 20, rpd: 50, note: 'rotates — see note above' } },
                { id: 'openrouter/free', label: 'Free Models Router 🆓', types: ['chat','vision'], ctx: '200k', free: { rpm: 20, rpd: 50, note: 'rotates — see note above' } },
                { id: 'minimax/minimax-m2.7:free', label: 'MiniMax: MiniMax M2.7 🆓', types: ['chat','reasoning'], ctx: '197k', free: { rpm: 20, rpd: 50, note: 'rotates — see note above' } },
                { id: 'nvidia/nemotron-3.5-content-safety:free', label: 'NVIDIA: Nemotron 3.5 Content Safety 🆓', types: ['guard'], ctx: '128k', free: { rpm: 20, rpd: 50, note: 'rotates — see note above' }, chatOk: false },
                { id: 'liquid/lfm-2.5-2.6b:free', label: 'LiquidAI: LFM2.5-2.6B 🆓', types: ['chat'], ctx: '66k', free: { rpm: 20, rpd: 50, note: 'rotates — see note above' } },

                /* ── paid, under $1 per 1M tokens (cheapest first) ── */
                { id: 'mistralai/mistral-nemo', label: 'Mistral: Mistral Nemo', types: ['chat'], ctx: '131k', free: { note: 'paid only' }, price: { in: 0.019, out: 0.03 } },
                { id: 'sao10k/l3-lunaris-8b', label: 'Sao10K: Llama 3 8B Lunaris', types: ['chat'], ctx: '8k', free: { note: 'paid only' }, price: { in: 0.04, out: 0.05 } },
                { id: 'inclusionai/ling-3.0-flash', label: 'Ling-3.0-flash', types: ['chat'], ctx: '262k', free: { note: 'paid only' }, price: { in: 0.021, out: 0.063 } },
                { id: 'gryphe/mythomax-l2-13b', label: 'MythoMax 13B', types: ['chat'], ctx: '8k', free: { note: 'paid only' }, price: { in: 0.06, out: 0.06 } },
                { id: 'mistralai/mistral-small-24b-instruct-2501', label: 'Mistral: Mistral Small 3', types: ['chat'], ctx: '33k', free: { note: 'paid only' }, price: { in: 0.05, out: 0.08 } },
                { id: 'meta-llama/llama-3.1-8b-instruct', label: 'Meta: Llama 3.1 8B Instruct', types: ['chat'], ctx: '131k', free: { note: 'paid only' }, price: { in: 0.05, out: 0.08 } },
                { id: 'nex-agi/nex-n2-mini', label: 'Nex AGI: Nex-N2-Mini', types: ['chat','vision'], ctx: '262k', free: { note: 'paid only' }, price: { in: 0.025, out: 0.1 } },
                { id: 'ibm-granite/granite-4.1-8b', label: 'IBM: Granite 4.1 8B', types: ['chat'], ctx: '131k', free: { note: 'paid only' }, price: { in: 0.05, out: 0.1 } },
                { id: 'google/gemma-3-4b-it', label: 'Google: Gemma 3 4B', types: ['chat','vision'], ctx: '131k', free: { note: 'paid only' }, price: { in: 0.05, out: 0.1 } },
                { id: 'ibm-granite/granite-4.0-h-micro', label: 'IBM: Granite 4.0 Micro', types: ['chat'], ctx: '131k', free: { note: 'paid only' }, price: { in: 0.017, out: 0.112 } },
                { id: 'upstage/solar-pro4', label: 'Upstage: Solar Pro 4', types: ['chat'], ctx: '524k', free: { note: 'paid only' }, price: { in: 0.03, out: 0.12 } },
                { id: 'rekaai/reka-edge', label: 'Reka Edge', types: ['chat','vision'], ctx: '16k', free: { note: 'paid only' }, price: { in: 0.1, out: 0.1 } },
                { id: 'mistralai/ministral-3b-2512', label: 'Mistral: Ministral 3 3B 2512', types: ['chat','vision'], ctx: '131k', free: { note: 'paid only' }, price: { in: 0.1, out: 0.1 } },
                { id: 'poolside/laguna-xs-2.1', label: 'Poolside: Laguna XS 2.1', types: ['chat','code'], ctx: '262k', free: { note: 'paid only' }, price: { in: 0.06, out: 0.12 } },
                { id: 'qwen/qwen3.7-flash', label: 'Qwen: Qwen3.7 Flash', types: ['chat','vision'], ctx: '1M', free: { note: 'paid only' }, price: { in: 0.03, out: 0.13 } },
                { id: 'openai/gpt-oss-20b', label: 'OpenAI: gpt-oss-20b', types: ['chat','reasoning'], ctx: '131k', free: { note: 'paid only' }, price: { in: 0.03, out: 0.13 } },
                { id: 'amazon/nova-micro-v1', label: 'Amazon: Nova Micro 1.0', types: ['chat'], ctx: '128k', free: { note: 'paid only' }, price: { in: 0.035, out: 0.14 } },
                { id: 'cohere/command-r7b-12-2024', label: 'Cohere: Command R7B (12-2024)', types: ['chat'], ctx: '128k', free: { note: 'paid only' }, price: { in: 0.0375, out: 0.15 } },
                { id: 'inception/mercury-2.5-preview', label: 'Inception: Mercury 2.5 Preview', types: ['chat','reasoning'], ctx: '260k', free: { note: 'paid only' }, price: { in: 0.04, out: 0.15 } },
                { id: 'microsoft/phi-4', label: 'Microsoft: Phi 4', types: ['chat'], ctx: '16k', free: { note: 'paid only' }, price: { in: 0.07, out: 0.14 } },
                { id: 'google/gemma-3-12b-it', label: 'Google: Gemma 3 12B', types: ['chat','vision'], ctx: '131k', free: { note: 'paid only' }, price: { in: 0.05, out: 0.15 } },
                { id: 'openai/gpt-oss-120b', label: 'OpenAI: gpt-oss-120b', types: ['chat','reasoning'], ctx: '131k', free: { note: 'paid only' }, price: { in: 0.037, out: 0.17 } },
                { id: 'ibm-granite/granite-4.2-8b', label: 'IBM: Granite 4.2 8B', types: ['chat','reasoning'], ctx: '131k', free: { note: 'paid only' }, price: { in: 0.1, out: 0.15 } },
                { id: 'qwen/qwen3.5-9b', label: 'Qwen: Qwen3.5-9B', types: ['chat','vision'], ctx: '262k', free: { note: 'paid only' }, price: { in: 0.1, out: 0.15 } },
                { id: 'tencent/hy-mt2-1.8b', label: 'Tencent: Hy-MT2-1.8B', types: ['chat'], ctx: '8k', free: { note: 'paid only' }, price: { in: 0.044, out: 0.177 } },
                { id: 'mistralai/ministral-8b-2512', label: 'Mistral: Ministral 3 8B 2512', types: ['chat','vision'], ctx: '262k', free: { note: 'paid only' }, price: { in: 0.15, out: 0.15 } },
                { id: 'deepseek/deepseek-v4-flash-0731', label: 'DeepSeek: DeepSeek V4 Flash 0731', types: ['chat','reasoning'], ctx: '1.3M', free: { note: 'paid only' }, price: { in: 0.065, out: 0.18 } },
                { id: 'deepseek/deepseek-v4-flash', label: 'DeepSeek: DeepSeek V4 Flash 0423', types: ['chat','reasoning'], ctx: '1M', free: { note: 'paid only' }, price: { in: 0.088606, out: 0.177212 } },
                { id: 'qwen/qwen3-30b-a3b-instruct-2507', label: 'Qwen: Qwen3 30B A3B Instruct 2507', types: ['chat'], ctx: '262k', free: { note: 'paid only' }, price: { in: 0.04815, out: 0.19305 } },
                { id: 'poolside/laguna-s-2.1', label: 'Poolside: Laguna S 2.1', types: ['chat','code'], ctx: '1M', free: { note: 'paid only' }, price: { in: 0.09, out: 0.18 } },
                { id: 'meta-llama/llama-3.2-1b-instruct', label: 'Meta: Llama 3.2 1B Instruct', types: ['chat'], ctx: '60k', free: { note: 'paid only' }, price: { in: 0.027, out: 0.201 } },
                { id: 'nvidia/nemotron-3-nano-30b-a3b', label: 'NVIDIA: Nemotron 3 Nano 30B A3B', types: ['chat','reasoning'], ctx: '262k', free: { note: 'paid only' }, price: { in: 0.05, out: 0.2 } },
                { id: 'mistralai/mistral-small-3.2-24b-instruct', label: 'Mistral: Mistral Small 3.2 24B', types: ['chat','vision'], ctx: '131k', free: { note: 'paid only' }, price: { in: 0.075, out: 0.2 } },
                { id: 'nvidia/nemotron-3.5-lightning', label: 'NVIDIA: Nemotron 3.5 Lightning', types: ['chat','reasoning'], ctx: '262k', free: { note: 'paid only' }, price: { in: 0.08, out: 0.2 } },
                { id: 'meta/muse-spark-1.3-contributor', label: 'Meta: Muse Spark 1.3 Contributor', types: ['chat','reasoning','vision'], ctx: '1M', free: { note: 'paid only' }, price: { in: 0.1, out: 0.2 } },
                { id: 'meta/muse-spark-1.2-contributor', label: 'Meta: Muse Spark 1.2 Contributor', types: ['chat','reasoning','vision'], ctx: '1M', free: { note: 'paid only' }, price: { in: 0.1, out: 0.2 } },
                { id: 'bytedance/ui-tars-1.5-7b', label: 'ByteDance: UI-TARS 7B', types: ['chat','vision'], ctx: '128k', free: { note: 'paid only' }, price: { in: 0.1, out: 0.2 } },
                { id: 'rekaai/reka-flash-3', label: 'Reka Flash 3', types: ['chat'], ctx: '66k', free: { note: 'paid only' }, price: { in: 0.1, out: 0.2 } },
                { id: 'qwen/qwen-2.5-7b-instruct', label: 'Qwen: Qwen2.5 7B Instruct', types: ['chat'], ctx: '33k', free: { note: 'paid only' }, price: { in: 0.1, out: 0.2 } },
                { id: 'meta-llama/llama-guard-4-12b', label: 'Meta: Llama Guard 4 12B', types: ['guard'], ctx: '164k', free: { note: 'paid only' }, price: { in: 0.18, out: 0.18 } },
                { id: 'amazon/nova-lite-v1', label: 'Amazon: Nova Lite 1.0', types: ['chat','vision'], ctx: '300k', free: { note: 'paid only' }, price: { in: 0.06, out: 0.24 } },
                { id: 'mistralai/ministral-14b-2512', label: 'Mistral: Ministral 3 14B 2512', types: ['chat','vision'], ctx: '262k', free: { note: 'paid only' }, price: { in: 0.2, out: 0.2 } },
                { id: 'z-ai/glm-5.3-flash', label: 'Z.ai: GLM 5.3 Flash', types: ['chat','reasoning','vision'], ctx: '1.3M', free: { note: 'paid only' }, price: { in: 0.075, out: 0.25 } },
                { id: 'qwen/qwen3-14b', label: 'Qwen: Qwen3 14B', types: ['chat'], ctx: '131k', free: { note: 'paid only' }, price: { in: 0.12, out: 0.24 } },
                { id: 'qwen/qwen3.5-flash-02-23', label: 'Qwen: Qwen3.5-Flash', types: ['chat','vision'], ctx: '1M', free: { note: 'paid only' }, price: { in: 0.065, out: 0.26 } },
                { id: 'qwen/qwen3-coder-30b-a3b-instruct', label: 'Qwen: Qwen3 Coder 30B A3B Instruct', types: ['chat','code'], ctx: '262k', free: { note: 'paid only' }, price: { in: 0.07, out: 0.28 } },
                { id: 'qwen/qwen3-32b', label: 'Qwen: Qwen3 32B', types: ['chat'], ctx: '131k', free: { note: 'paid only' }, price: { in: 0.08, out: 0.28 } },
                { id: 'tencent/hy-mt2-30b-a3b', label: 'Tencent: Hy-MT2-30B-A3B', types: ['chat'], ctx: '8k', free: { note: 'paid only' }, price: { in: 0.074, out: 0.295 } },
                { id: 'tencent/hy-mt2-7b', label: 'Tencent: Hy-MT2-7B', types: ['chat'], ctx: '8k', free: { note: 'paid only' }, price: { in: 0.074, out: 0.295 } },
                { id: 'bytedance-seed/seed-1.6-flash', label: 'ByteDance Seed: Seed 1.6 Flash', types: ['chat','vision'], ctx: '262k', free: { note: 'paid only' }, price: { in: 0.075, out: 0.3 } },
                { id: 'openai/gpt-oss-safeguard-20b', label: 'OpenAI: gpt-oss-safeguard-20b', types: ['guard'], ctx: '131k', free: { note: 'paid only' }, price: { in: 0.075, out: 0.3 } },
                { id: 'xiaomi/mimo-v2.5', label: 'Xiaomi: MiMo-V2.5', types: ['chat','vision'], ctx: '1.1M', free: { note: 'paid only' }, price: { in: 0.14, out: 0.28 } },
                { id: 'stepfun/step-3.5-flash', label: 'StepFun: Step 3.5 Flash', types: ['chat'], ctx: '262k', free: { note: 'paid only' }, price: { in: 0.1, out: 0.3 } },
                { id: 'mistralai/voxtral-small-24b-2507', label: 'Mistral: Voxtral Small 24B 2507', types: ['chat'], ctx: '33k', free: { note: 'paid only' }, price: { in: 0.1, out: 0.3 } },
                { id: 'meta-llama/llama-4-scout', label: 'Meta: Llama 4 Scout', types: ['chat','vision'], ctx: '1.3M', free: { note: 'paid only' }, price: { in: 0.1, out: 0.3 } },
                { id: 'meta-llama/llama-3.2-3b-instruct', label: 'Meta: Llama 3.2 3B Instruct', types: ['chat'], ctx: '131k', free: { note: 'paid only' }, price: { in: 0.05, out: 0.33 } },
                { id: 'meta-llama/llama-3.3-70b-instruct', label: 'Meta: Llama 3.3 70B Instruct', types: ['chat'], ctx: '131k', free: { note: 'paid only' }, price: { in: 0.1, out: 0.32 } },
                { id: 'google/gemma-4-26b-a4b-it', label: 'Google: Gemma 4 26B A4B', types: ['chat','vision'], ctx: '262k', free: { note: 'paid only' }, price: { in: 0.07, out: 0.34 } },
                { id: 'google/gemma-4-31b-it', label: 'Google: Gemma 4 31B', types: ['chat','vision'], ctx: '262k', free: { note: 'paid only' }, price: { in: 0.09, out: 0.34 } },
                { id: 'qwen/qwen3-235b-a22b-2507', label: 'Qwen: Qwen3 235B A22B Instruct 2507', types: ['chat'], ctx: '262k', free: { note: 'paid only' }, price: { in: 0.0875, out: 0.35 } },
                { id: 'openai/gpt-5-nano', label: 'OpenAI: GPT-5 Nano', types: ['chat','vision'], ctx: '400k', free: { note: 'paid only' }, price: { in: 0.05, out: 0.4 } },
                { id: 'z-ai/glm-4.7-flash', label: 'Z.ai: GLM 4.7 Flash', types: ['chat'], ctx: '203k', free: { note: 'paid only' }, price: { in: 0.06, out: 0.4 } },
                { id: 'nvidia/nemotron-3-super-120b-a12b', label: 'NVIDIA: Nemotron 3 Super', types: ['chat','reasoning'], ctx: '1M', free: { note: 'paid only' }, price: { in: 0.085, out: 0.4 } },
                { id: 'bytedance-seed/seed-2.0-mini', label: 'ByteDance Seed: Seed-2.0-Mini', types: ['chat','vision'], ctx: '262k', free: { note: 'paid only' }, price: { in: 0.1, out: 0.4 } },
                { id: 'google/gemini-2.5-flash-lite', label: 'Google: Gemini 2.5 Flash Lite', types: ['chat','vision'], ctx: '1M', free: { note: 'paid only' }, price: { in: 0.1, out: 0.4 } },
                { id: 'openai/gpt-4.1-nano', label: 'OpenAI: GPT-4.1 Nano', types: ['chat','vision'], ctx: '1M', free: { note: 'paid only' }, price: { in: 0.1, out: 0.4 } },
                { id: 'nousresearch/hermes-4-70b', label: 'Nous: Hermes 4 70B', types: ['chat'], ctx: '131k', free: { note: 'paid only' }, price: { in: 0.13, out: 0.4 } },
                { id: 'qwen/qwen3-vl-32b-instruct', label: 'Qwen: Qwen3 VL 32B Instruct', types: ['chat','vision'], ctx: '131k', free: { note: 'paid only' }, price: { in: 0.104, out: 0.416 } },
                { id: 'google/gemma-3-27b-it', label: 'Google: Gemma 3 27B', types: ['chat','vision'], ctx: '131k', free: { note: 'paid only' }, price: { in: 0.08, out: 0.45 } },
                { id: 'deepseek/deepseek-v3.2', label: 'DeepSeek: DeepSeek V3.2', types: ['chat','reasoning'], ctx: '164k', free: { note: 'paid only' }, price: { in: 0.269, out: 0.4 } },
                { id: 'qwen/qwen3-vl-8b-instruct', label: 'Qwen: Qwen3 VL 8B Instruct', types: ['chat','vision'], ctx: '262k', free: { note: 'paid only' }, price: { in: 0.117, out: 0.455 } },
                { id: 'qwen/qwen3-8b', label: 'Qwen: Qwen3 8B', types: ['chat'], ctx: '131k', free: { note: 'paid only' }, price: { in: 0.117, out: 0.455 } },
                { id: 'deepseek/deepseek-v3.2-exp', label: 'DeepSeek: DeepSeek V3.2 Exp', types: ['chat','reasoning'], ctx: '164k', free: { note: 'paid only' }, price: { in: 0.27, out: 0.41 } },
                { id: 'qwen/qwen3.8-flash', label: 'Qwen: Qwen3.8 Flash', types: ['chat','reasoning','vision'], ctx: '1M', free: { note: 'paid only' }, price: { in: 0.15, out: 0.47 } },
                { id: 'qwen/qwen-2.5-72b-instruct', label: 'Qwen2.5 72B Instruct', types: ['chat'], ctx: '33k', free: { note: 'paid only' }, price: { in: 0.36, out: 0.4 } },
                { id: 'thedrummer/unslopnemo-12b', label: 'TheDrummer: UnslopNemo 12B', types: ['chat'], ctx: '1M', free: { note: 'paid only' }, price: { in: 0.4, out: 0.4 } },
                { id: 'meta-llama/llama-3.1-70b-instruct', label: 'Meta: Llama 3.1 70B Instruct', types: ['chat'], ctx: '131k', free: { note: 'paid only' }, price: { in: 0.4, out: 0.4 } },
                { id: 'qwen/qwen3-30b-a3b', label: 'Qwen: Qwen3 30B A3B', types: ['chat'], ctx: '131k', free: { note: 'paid only' }, price: { in: 0.12, out: 0.5 } },
                { id: 'tencent/hy3', label: 'Tencent: Hy3', types: ['chat'], ctx: '262k', free: { note: 'paid only' }, price: { in: 0.132, out: 0.528 } },
                { id: 'thedrummer/cydonia-24b-v4.1', label: 'TheDrummer: Cydonia 24B V4.1', types: ['chat'], ctx: '131k', free: { note: 'paid only' }, price: { in: 0.3, out: 0.5 } },
                { id: 'tencent/hunyuan-a13b-instruct', label: 'Tencent: Hunyuan A13B Instruct', types: ['chat'], ctx: '131k', free: { note: 'paid only' }, price: { in: 0.14, out: 0.57 } },
                { id: 'mistralai/mistral-small-2603', label: 'Mistral: Mistral Small 4', types: ['chat','vision'], ctx: '262k', free: { note: 'paid only' }, price: { in: 0.15, out: 0.6 } },
                { id: 'upstage/solar-pro-3', label: 'Upstage: Solar Pro 3', types: ['chat'], ctx: '131k', free: { note: 'paid only' }, price: { in: 0.15, out: 0.6 } },
                { id: 'qwen/qwen3-vl-30b-a3b-instruct', label: 'Qwen: Qwen3 VL 30B A3B Instruct', types: ['chat','vision'], ctx: '262k', free: { note: 'paid only' }, price: { in: 0.15, out: 0.6 } },
                { id: 'cohere/command-r-08-2024', label: 'Cohere: Command R (08-2024)', types: ['chat'], ctx: '128k', free: { note: 'paid only' }, price: { in: 0.15, out: 0.6 } },
                { id: 'openai/gpt-4o-mini', label: 'OpenAI: GPT-4o-mini', types: ['chat','vision'], ctx: '128k', free: { note: 'paid only' }, price: { in: 0.15, out: 0.6 } },
                { id: 'openai/gpt-4o-mini-2024-07-18', label: 'OpenAI: GPT-4o-mini (2024-07-18)', types: ['chat','vision'], ctx: '128k', free: { note: 'paid only' }, price: { in: 0.15, out: 0.6 } },
                { id: 'tencent/hy3-preview', label: 'Tencent: Hy3 preview', types: ['chat'], ctx: '262k', free: { note: 'paid only' }, price: { in: 0.18, out: 0.6 } },
                { id: 'mistralai/mistral-saba', label: 'Mistral: Saba', types: ['chat'], ctx: '33k', free: { note: 'paid only' }, price: { in: 0.2, out: 0.6 } },
                { id: 'mistralai/mistral-small-3.1-24b-instruct', label: 'Mistral: Mistral Small 3.1 24B', types: ['chat','vision'], ctx: '128k', free: { note: 'paid only' }, price: { in: 0.351, out: 0.555 } },
                { id: 'meta-llama/llama-4-maverick', label: 'Meta: Llama 4 Maverick', types: ['chat','vision'], ctx: '1M', free: { note: 'paid only' }, price: { in: 0.2, out: 0.696 } },
                { id: 'undi95/remm-slerp-l2-13b', label: 'ReMM SLERP 13B', types: ['chat'], ctx: '6k', free: { note: 'paid only' }, price: { in: 0.45, out: 0.65 } },
                { id: 'microsoft/wizardlm-2-8x22b', label: 'WizardLM-2 8x22B', types: ['chat'], ctx: '66k', free: { note: 'paid only' }, price: { in: 0.62, out: 0.62 } },
                { id: 'inception/mercury-2', label: 'Inception: Mercury 2', types: ['chat','code'], ctx: '128k', free: { note: 'paid only' }, price: { in: 0.25, out: 0.75 } },
                { id: 'qwen/qwen2.5-vl-72b-instruct', label: 'Qwen: Qwen2.5 VL 72B Instruct', types: ['chat','vision'], ctx: '128k', free: { note: 'paid only' }, price: { in: 0.25, out: 0.75 } },
                { id: 'qwen/qwen3-coder-next', label: 'Qwen: Qwen3 Coder Next', types: ['chat','code'], ctx: '262k', free: { note: 'paid only' }, price: { in: 0.12, out: 0.8 } },
                { id: 'qwen/qwen-plus-2025-07-28', label: 'Qwen: Qwen Plus 0728', types: ['chat'], ctx: '1M', free: { note: 'paid only' }, price: { in: 0.26, out: 0.78 } },
                { id: 'qwen/qwen-plus', label: 'Qwen: Qwen-Plus', types: ['chat'], ctx: '1M', free: { note: 'paid only' }, price: { in: 0.26, out: 0.78 } },
                { id: 'google/gemma-2-27b-it', label: 'Google: Gemma 2 27B', types: ['chat'], ctx: '8k', free: { note: 'paid only' }, price: { in: 0.65, out: 0.65 } },
                { id: 'arcee-ai/trinity-large-thinking', label: 'Arcee AI: Trinity Large Thinking', types: ['chat','reasoning'], ctx: '262k', free: { note: 'paid only' }, price: { in: 0.25, out: 0.8 } },
                { id: 'mancer/weaver', label: 'Mancer: Weaver (alpha)', types: ['chat'], ctx: '8k', free: { note: 'paid only' }, price: { in: 0.4, out: 0.75 } },
                { id: 'z-ai/glm-4.5-air', label: 'Z.ai: GLM 4.5 Air', types: ['chat'], ctx: '131k', free: { note: 'paid only' }, price: { in: 0.13, out: 0.85 } },
                { id: 'qwen/qwen3.6-35b-a3b', label: 'Qwen: Qwen3.6 35B A3B', types: ['chat','vision'], ctx: '262k', free: { note: 'paid only' }, price: { in: 0.1, out: 0.9 } },
                { id: 'nousresearch/hermes-3-llama-3.1-70b', label: 'Nous: Hermes 3 70B Instruct', types: ['chat'], ctx: '131k', free: { note: 'paid only' }, price: { in: 0.7, out: 0.7 } },
                { id: 'cognitivecomputations/dolphin-mistral-24b-venice-edition', label: 'Venice: Uncensored', types: ['chat'], ctx: '128k', free: { note: 'paid only' }, price: { in: 0.2, out: 0.9 } },
                { id: 'sao10k/l3.3-euryale-70b', label: 'Sao10K: Llama 3.3 Euryale 70B', types: ['chat'], ctx: '131k', free: { note: 'paid only' }, price: { in: 0.65, out: 0.75 } },
                { id: 'thedrummer/skyfall-36b-v2', label: 'TheDrummer: Skyfall 36B V2', types: ['chat'], ctx: '33k', free: { note: 'paid only' }, price: { in: 0.55, out: 0.8 } },
                { id: 'z-ai/glm-4.6v', label: 'Z.ai: GLM 4.6V', types: ['chat','vision'], ctx: '131k', free: { note: 'paid only' }, price: { in: 0.3, out: 0.9 } },
                { id: 'mistralai/codestral-2508', label: 'Mistral: Codestral 2508', types: ['chat','code'], ctx: '256k', free: { note: 'paid only' }, price: { in: 0.3, out: 0.9 } },
                { id: 'xiaomi/mimo-v2.5-pro', label: 'Xiaomi: MiMo-V2.5-Pro', types: ['chat'], ctx: '1.1M', free: { note: 'paid only' }, price: { in: 0.435, out: 0.87 } },
                { id: 'deepseek/deepseek-chat-v3.1', label: 'DeepSeek: DeepSeek V3.1', types: ['chat','reasoning'], ctx: '164k', free: { note: 'paid only' }, price: { in: 0.25, out: 0.95 } },
                { id: 'qwen/qwen3-coder-flash', label: 'Qwen: Qwen3 Coder Flash', types: ['chat','code'], ctx: '1M', free: { note: 'paid only' }, price: { in: 0.195, out: 0.975 } },
                { id: 'deepseek/deepseek-r1-distill-llama-70b', label: 'DeepSeek: R1 Distill Llama 70B', types: ['chat','reasoning'], ctx: '8k', free: { note: 'paid only' }, price: { in: 0.8, out: 0.8 } },
                { id: 'nex-agi/nex-n2-pro', label: 'Nex AGI: Nex-N2-Pro', types: ['chat','vision'], ctx: '262k', free: { note: 'paid only' }, price: { in: 0.25, out: 1 } },
                { id: 'deepseek/deepseek-chat-v3-0324', label: 'DeepSeek: DeepSeek V3 0324', types: ['chat'], ctx: '164k', free: { note: 'paid only' }, price: { in: 0.25, out: 1 } },
                { id: 'deepseek/deepseek-v3.1-terminus', label: 'DeepSeek: DeepSeek V3.1 Terminus', types: ['chat','reasoning'], ctx: '164k', free: { note: 'paid only' }, price: { in: 0.27, out: 1 } },
                { id: 'qwen/qwen3-coder', label: 'Qwen: Qwen3 Coder 480B A35B', types: ['chat','code'], ctx: '262k', free: { note: 'paid only' }, price: { in: 0.3, out: 1 } },
                { id: 'sao10k/l3.1-euryale-70b', label: 'Sao10K: Llama 3.1 Euryale 70B v2.2', types: ['chat'], ctx: '131k', free: { note: 'paid only' }, price: { in: 0.85, out: 0.85 } },
                { id: 'qwen/qwen-2.5-coder-32b-instruct', label: 'Qwen2.5 Coder 32B Instruct', types: ['chat','code'], ctx: '33k', free: { note: 'paid only' }, price: { in: 0.66, out: 1 } },
                { id: 'perplexity/sonar', label: 'Perplexity: Sonar', types: ['chat','vision'], ctx: '127k', free: { note: 'paid only' }, price: { in: 1, out: 1 } },
                { id: 'nousresearch/hermes-3-llama-3.1-405b', label: 'Nous: Hermes 3 405B Instruct', types: ['chat'], ctx: '131k', free: { note: 'paid only' }, price: { in: 1, out: 1 } },
            ],
            // Image generators, kept out of `models` so the Creator Brain's model
            // dropdown stays chat-only. OpenRouter lists NO video-generation model —
            // for AI video the studio uses Gemini's Veo. See MEDIA_MODELS.
            mediaModels: [
                { id: 'google/gemini-2.5-flash-image',      label: 'Nano Banana (2.5 Flash Image)',   kind: 'image', price: { in: 0.30, out: 2.5 },  desc: 'Cheapest image model on OpenRouter.' },
                { id: 'google/gemini-3.1-flash-lite-image', label: 'Nano Banana 2 Lite',              kind: 'image', price: { in: 0.25, out: 1.5 },  desc: 'Current-generation Google image model, lite tier.' },
                { id: 'google/gemini-3.1-flash-image',      label: 'Nano Banana 2',                   kind: 'image', price: { in: 0.50, out: 3 },    desc: 'The default choice — quality per dollar.' },
                { id: 'google/gemini-3-pro-image',          label: 'Nano Banana Pro',                 kind: 'image', price: { in: 2, out: 12 },      desc: 'Best quality, 1K/2K output.' },
                { id: 'openai/gpt-5-image-mini',            label: 'GPT-5 Image Mini',                kind: 'image', price: { in: 2.5, out: 2 },     desc: 'OpenAI image generation, cheaper tier.' },
                { id: 'openai/gpt-5-image',                 label: 'GPT-5 Image',                     kind: 'image', price: { in: 10, out: 10 },     desc: 'OpenAI image generation, full tier.' },
                { id: 'openai/gpt-5.4-image-2',             label: 'GPT-5.4 Image 2',                 kind: 'image', price: { in: 8, out: 15 },      desc: 'Newest OpenAI image model.' }
            ]
        },

        groq: {
            name: 'Groq',
            icon: '⚡',
            tagline: 'Ultra-fast inference (LPU), free tier',
            keyLink: 'https://console.groq.com/keys',
            limitsLink: 'https://console.groq.com/docs/rate-limits',
            docsLink: 'https://console.groq.com/docs/api-reference#chat-create',
            keyPlaceholder: 'gsk_...',
            freeNote: 'Free tier, no credit card. Limits are per model and reset daily. ⚠️ Groq is retiring llama-3.1-8b-instant and llama-3.3-70b-versatile — it now recommends openai/gpt-oss-20b, openai/gpt-oss-120b or qwen/qwen3.6-27b instead.',
            defaultModel: 'openai/gpt-oss-120b',
            liveList: true,
            models: [
                { id: 'openai/gpt-oss-120b',                        label: 'GPT-OSS 120B ⭐',            types: ['chat','reasoning'],        ctx: '131k', free: { rpm: 30, rpd: 1000,  tpm: 8000, tpd: 200000 },  desc: 'OpenAI open-weights 120B reasoning model — Groq’s recommended default.' },
                { id: 'openai/gpt-oss-20b',                         label: 'GPT-OSS 20B',               types: ['chat','reasoning'],        ctx: '131k', free: { rpm: 30, rpd: 1000,  tpm: 8000, tpd: 200000 },  desc: 'Smaller, much faster GPT-OSS — 1000+ tok/s.' },
                { id: 'openai/gpt-oss-safeguard-20b',               label: 'GPT-OSS Safeguard 20B',     types: ['guard'],                   ctx: '131k', free: { rpm: 30, rpd: 1000 },                            desc: 'Content-safety classifier, preview.', chatOk: false },
                { id: 'qwen/qwen3.6-27b',                           label: 'Qwen3.6 27B',               types: ['chat','code','vision'],    ctx: '131k', free: { rpm: 60, rpd: 1000, tpm: 6000, tpd: 500000 },   desc: 'Latest Qwen on Groq — text, image and video input.' },
                { id: 'groq/compound',                              label: 'Groq Compound',             types: ['chat','agent'],            ctx: '131k', free: { rpm: 30, rpd: 250 },                             desc: 'Agentic system — built-in web search and code execution.' },
                { id: 'groq/compound-mini',                         label: 'Groq Compound Mini',        types: ['chat','agent'],            ctx: '131k', free: { rpm: 30, rpd: 250 },                             desc: 'Faster, cheaper Compound — same tools, one model call.' },
                { id: 'llama-3.3-70b-versatile',                    label: 'Llama 3.3 70B Versatile',   types: ['chat','code'],             ctx: '131k', free: { rpm: 30, rpd: 1000,  tpm: 12000, tpd: 100000 }, desc: 'Still available — being retired, migrate to GPT-OSS.' },
                { id: 'llama-3.1-8b-instant',                       label: 'Llama 3.1 8B Instant',      types: ['chat'],                    ctx: '131k', free: { rpm: 30, rpd: 14400, tpm: 6000,  tpd: 500000 }, desc: 'Still available — being retired, migrate to GPT-OSS.' },
                { id: 'meta-llama/llama-4-maverick-17b-128e-instruct', label: 'Llama 4 Maverick 17B',   types: ['chat','vision'],           ctx: '131k', free: { rpm: 30, rpd: 1000,  tpm: 30000 },              desc: 'Llama 4, 128 experts — preview.' },
                { id: 'meta-llama/llama-guard-4-12b',               label: 'Llama Guard 4 12B',         types: ['guard'],                   ctx: '131k', free: { rpm: 30, rpd: 1000 },                            desc: 'Content-safety classifier for Llama.', chatOk: false },
                { id: 'meta-llama/llama-prompt-guard-2-22m',        label: 'Llama Prompt Guard 2 22M',  types: ['guard'],                   ctx: '512',  free: { rpm: 30, rpd: 1000 },                            desc: 'Tiny jailbreak/injection classifier.', chatOk: false },
                { id: 'meta-llama/llama-prompt-guard-2-86m',        label: 'Llama Prompt Guard 2 86M',  types: ['guard'],                   ctx: '512',  free: { rpm: 30, rpd: 1000 },                            desc: 'Larger jailbreak/injection classifier.', chatOk: false },
                { id: 'whisper-large-v3',                           label: 'Whisper Large v3',          types: ['stt'],                     ctx: '—',    free: { rpm: 20, rpd: 2000, note: '28,800 audio-sec/day' }, desc: 'Speech-to-text.', chatOk: false },
                { id: 'whisper-large-v3-turbo',                     label: 'Whisper Large v3 Turbo',    types: ['stt'],                     ctx: '—',    free: { rpm: 20, rpd: 2000, note: '28,800 audio-sec/day' }, desc: 'Faster Whisper speech-to-text.', chatOk: false },
                { id: 'playai-tts',                                 label: 'PlayAI TTS',                types: ['tts'],                     ctx: '—',    free: { rpm: 10, rpd: 100 },                             desc: 'Text-to-speech, English voices — preview.', chatOk: false },
                { id: 'playai-tts-arabic',                          label: 'PlayAI TTS Arabic',         types: ['tts'],                     ctx: '—',    free: { rpm: 10, rpd: 100 },                             desc: 'Text-to-speech, Arabic voices — preview.', chatOk: false },
                { id: 'canopylabs/orpheus-v1-english',              label: 'Orpheus TTS English',       types: ['tts'],                     ctx: '—',    free: { rpm: 10, rpd: 100 },                             desc: 'Canopy Labs expressive English TTS.', chatOk: false },
                { id: 'canopylabs/orpheus-arabic-saudi',            label: 'Orpheus TTS Arabic (Saudi)', types: ['tts'],                    ctx: '—',    free: { rpm: 10, rpd: 100 },                             desc: 'Canopy Labs Saudi Arabic TTS.', chatOk: false }
            ]
        },

        cerebras: {
            name: 'Cerebras',
            icon: '🧠',
            tagline: 'Fastest tokens/sec in the world, free tier',
            keyLink: 'https://cloud.cerebras.ai/platform/apikeys',
            limitsLink: 'https://inference-docs.cerebras.ai/support/rate-limits',
            docsLink: 'https://inference-docs.cerebras.ai/',
            keyPlaceholder: 'csk-...',
            freeNote: '⚠️ VERIFIED: free-tier keys can be limited to as few as ~5 chat requests/minute (measured directly — tighter than the published "30 rpm" for some accounts). Cerebras narrowed its public per-token catalog to these in 2026; a wider set (Llama, Qwen3, Mistral, DeepSeek, Kimi K2.x) exists only behind paid Dedicated Endpoints. GLM 4.7 is preview-only and scheduled to retire 2026-08-17.',
            defaultModel: 'gpt-oss-120b',
            liveList: true,
            models: [
                { id: 'gpt-oss-120b', label: 'GPT-OSS 120B ⭐', types: ['chat','reasoning'], ctx: '131k', free: { rpm: 5, note: 'verified: ~5 req/min on free tier' }, desc: 'OpenAI open-weights reasoning model.' },
                { id: 'zai-glm-4.7',  label: 'GLM 4.7',        types: ['chat','code'],      ctx: '128k', free: { rpm: 5, note: 'verified: ~5 req/min on free tier — preview, retiring 2026-08-17' }, desc: 'Zhipu GLM — excellent at front-end code.' },
                { id: 'gemma-4-31b',  label: 'Gemma 4 31B',    types: ['chat','vision'],    ctx: '128k', free: { rpm: 5, note: 'verified: ~5 req/min on free tier' }, desc: 'Google’s first multimodal model on Cerebras.' }
            ]
        },

        github: {
            name: 'GitHub Models',
            icon: '🐙',
            tagline: 'GPT-4o & more, free with a GitHub account',
            keyLink: 'https://github.com/settings/tokens',
            limitsLink: 'https://docs.github.com/en/github-models/prototyping-with-ai-models#rate-limits',
            docsLink: 'https://docs.github.com/en/github-models',
            keyPlaceholder: 'github_pat_... (needs the Models permission)',
            freeNote: 'Free with any GitHub account. A fine-grained PAT needs "Models: Read-only" under ACCOUNT permissions — a separate section from repo scopes, easy to miss when creating the token. Simpler: a classic PAT (github.com/settings/tokens/new) needs no scopes checked at all. Requests capped per day, ~8k in / 4-8k out tokens per request.',
            defaultModel: 'openai/gpt-5-mini',
            models: [
                { id: 'openai/gpt-5-mini',             label: 'GPT-5 Mini ⭐',          types: ['chat','code','vision'], ctx: '400k', free: { rpm: 15, rpd: 150, note: '8k in / 4k out per request' }, desc: 'Fast, free with GitHub account.' },
                { id: 'openai/gpt-4o-mini',            label: 'GPT-4o Mini',           types: ['chat','vision'],    ctx: '128k', free: { rpm: 15, rpd: 150, note: '8k in / 4k out per request' }, desc: 'Older, still solid and free.' },
                { id: 'openai/gpt-4o',                 label: 'GPT-4o',                types: ['chat','vision'],    ctx: '128k', free: { rpm: 10, rpd: 50 },  desc: 'OpenAI flagship — free but tighter limits.' },
                { id: 'deepseek/deepseek-v3-0324',     label: 'DeepSeek V3',           types: ['chat','code'],      ctx: '128k', free: { rpm: 10, rpd: 50 },  desc: 'Great open coding model.' },
                { id: 'mistral-ai/codestral-2501',     label: 'Codestral',             types: ['code'],             ctx: '256k', free: { rpm: 15, rpd: 150 }, desc: 'Mistral model built for code.' }
            ]
        },

        cloudflare: {
            name: 'Cloudflare Workers AI',
            icon: '☁️',
            tagline: '10,000 free neurons every day',
            keyLink: 'https://dash.cloudflare.com/profile/api-tokens',
            limitsLink: 'https://developers.cloudflare.com/workers-ai/platform/pricing/',
            docsLink: 'https://developers.cloudflare.com/workers-ai/',
            keyPlaceholder: 'API Token (Workers AI → Read/Edit)',
            needsAccountId: true,
            needsProxy: true,
            freeNote: '10,000 free "Neurons"/day across ALL models, then $0.011 per 1,000 Neurons. Needs your Account ID (dash.cloudflare.com → right sidebar). Blocks direct browser calls in some setups — use `proxy` if you hit a CORS error. Cloudflare ships new models weekly and retires old ones with little notice — this is the text-generation subset, check `limitsLink` for the live catalog before depending on an id.',
            defaultModel: '@cf/meta/llama-3.3-70b-instruct-fp8-fast',
            models: [
                { id: '@cf/meta/llama-3.3-70b-instruct-fp8-fast', label: 'Llama 3.3 70B Fast ⭐',  types: ['chat','code'],             ctx: '24k',  free: { note: '10k free neurons/day, then billed' }, price: { in: 0.29, out: 2.25 }, desc: 'Best free chat model on Workers AI.' },
                { id: '@cf/openai/gpt-oss-120b',                  label: 'GPT-OSS 120B',           types: ['chat','reasoning'],        ctx: '131k', free: { note: '10k free neurons/day, then billed' }, price: { in: 0.35, out: 0.75 },  desc: 'OpenAI open-weights, hosted at the edge.' },
                { id: '@cf/openai/gpt-oss-20b',                   label: 'GPT-OSS 20B',           types: ['chat','reasoning'],        ctx: '131k', free: { note: '10k free neurons/day, then billed' }, price: { in: 0.20, out: 0.30 },  desc: 'Smaller, faster GPT-OSS at the edge.' },
                { id: '@cf/meta/llama-4-scout-17b-16e-instruct',  label: 'Llama 4 Scout 17B',      types: ['chat','vision'],           ctx: '131k', free: { note: '10k free neurons/day, then billed' }, price: { in: 0.27, out: 0.85 },  desc: 'Llama 4 MoE with image understanding.' },
                { id: '@cf/google/gemma-4-26b-a4b-it',            label: 'Gemma 4 26B A4B',        types: ['chat','vision'],           ctx: '256k', free: { note: '10k free neurons/day, then billed' }, price: { in: 0.20, out: 0.40 },  desc: 'Google MoE — vision and function calling, 256K context.' },
                { id: '@cf/qwen/qwen3-30b-a3b',                   label: 'Qwen3 30B A3B',          types: ['chat','code'],             ctx: '32k',  free: { note: '10k free neurons/day, then billed' }, price: { in: 0.22, out: 0.60 },  desc: 'Alibaba MoE, fast general-purpose chat.' },
                { id: '@cf/qwen/qwen2.5-coder-32b-instruct',      label: 'Qwen2.5 Coder 32B',      types: ['code'],                    ctx: '32k',  free: { note: '10k free neurons/day, then billed' }, price: { in: 0.66, out: 1.00 },  desc: 'Dedicated coding model.' },
                { id: '@cf/mistralai/mistral-small-3.1-24b-instruct', label: 'Mistral Small 3.1 24B', types: ['chat','vision'],        ctx: '128k', free: { note: '10k free neurons/day, then billed' }, price: { in: 0.35, out: 0.55 },  desc: 'Vision + long-context Mistral.' },
                { id: '@cf/zai-org/glm-5.2',                      label: 'GLM-5.2',                types: ['chat','code','reasoning'], ctx: '200k', free: { note: '10k free neurons/day, then billed' }, price: { in: 1.40, out: 4.40 },  desc: 'Flagship coder.' },
                { id: '@cf/zai-org/glm-4.7-flash',                label: 'GLM-4.7 Flash',          types: ['chat','code'],             ctx: '131k', free: { note: '10k free neurons/day, then billed' }, price: { in: 0.10, out: 0.25 },  desc: 'Lightweight GLM, cheap on neurons.' }
            ]
        },

        alibaba: {
            name: 'Alibaba Model Studio',
            icon: '🐉',
            tagline: 'Qwen family — 1M free tokens per model',
            keyLink: 'https://bailian.console.alibabacloud.com/?apiKey=1',
            limitsLink: 'https://www.alibabacloud.com/help/en/model-studio/rate-limit',
            docsLink: 'https://www.alibabacloud.com/help/en/model-studio/',
            keyPlaceholder: 'sk-... (DashScope API key, Singapore region)',
            needsProxy: true,
            freeNote: 'New users get 1,000,000 free tokens PER MODEL, valid for 90 days. Uses the international (Singapore) endpoint. Blocks direct browser calls in some setups — use `proxy` if you hit a CORS error.',
            defaultModel: 'qwen-plus',
            models: [
                { id: 'qwen3.7-max',       label: 'Qwen3.7 Max',      types: ['chat','code','reasoning'], ctx: '1M', free: { note: '1M free tokens / 90 days' }, price: { in: 2.5, out: 7.5 }, desc: 'Newest flagship — native extended thinking, top benchmarks.' },
                { id: 'qwen3.6-plus',      label: 'Qwen3.6 Plus',     types: ['chat','code','vision'],    ctx: '1M', free: { note: '1M free tokens / 90 days' }, price: { in: 0.8, out: 2.4 }, desc: 'Multimodal agent — text, image and video input.' },
                { id: 'qwen-plus',         label: 'Qwen Plus ⭐',     types: ['chat','code'],             ctx: '128k', free: { note: '1M free tokens / 90 days' }, price: { in: 0.4, out: 1.2 }, desc: 'Best balance of quality & price.' },
                { id: 'qwen-turbo',        label: 'Qwen Turbo',       types: ['chat'],                    ctx: '1M',   free: { note: '1M free tokens / 90 days' }, price: { in: 0.05, out: 0.2 }, desc: 'Fastest & cheapest.' },
                { id: 'qwen3-coder-plus',  label: 'Qwen3 Coder Plus', types: ['code'],                    ctx: '1M',   free: { note: '1M free tokens / 90 days' }, price: { in: 1.0, out: 5.0 }, desc: 'Dedicated coding model.' }
            ]
        },

        mistral: {
            name: 'Mistral AI',
            icon: '🌬️',
            tagline: 'French frontier lab — big free tier',
            keyLink: 'https://console.mistral.ai/api-keys',
            limitsLink: 'https://docs.mistral.ai/deployment/laplateforme/tier/',
            docsLink: 'https://docs.mistral.ai/api',
            keyPlaceholder: 'Paste your Mistral API key',
            freeNote: 'Free "Experiment" tier (needs phone verification): ~1 request/sec, 500k tokens/min, 1 BILLION tokens/month — covers all models below. The "-latest" ids always point at Mistral’s current release, so they stay correct as new versions ship.',
            defaultModel: 'mistral-small-latest',
            liveList: true,
            models: [
                { id: 'mistral-large-latest',   label: 'Mistral Large ⭐', types: ['chat','code'],             ctx: '256k', free: { rpm: 60, note: '1B tokens/month free' }, price: { in: 2, out: 6 },   desc: 'Flagship MoE (Large 3) — free to use on the Experiment tier.' },
                { id: 'mistral-medium-latest',  label: 'Mistral Medium',  types: ['chat','vision'],           ctx: '128k', free: { rpm: 60, note: '1B tokens/month free' }, price: { in: 0.4, out: 2 }, desc: 'Mid-tier — strong quality/price, vision built in.' },
                { id: 'mistral-small-latest',   label: 'Mistral Small',   types: ['chat','vision','code'],    ctx: '131k', free: { rpm: 60, note: '1B tokens/month free' }, price: { in: 0.1, out: 0.3 }, desc: 'Unifies reasoning, vision and agentic coding in one small MoE.' },
                { id: 'magistral-medium-latest', label: 'Magistral Medium', types: ['chat','reasoning'],      ctx: '128k', free: { rpm: 60, note: '1B tokens/month free' }, price: { in: 2, out: 5 },   desc: 'Dedicated reasoning model — transparent multilingual chain-of-thought.' },
                { id: 'codestral-latest',       label: 'Codestral',       types: ['code'],                    ctx: '256k', free: { rpm: 60, note: '1B tokens/month free' }, price: { in: 0.3, out: 0.9 }, desc: 'Dedicated coding model.' }
            ]
        },

        zai: {
            name: 'Z.ai (GLM)',
            icon: '🇿',
            tagline: 'GLM — top coder, Flash model free',
            keyLink: 'https://z.ai/manage-apikey/apikey-list',
            limitsLink: 'https://docs.z.ai/guides/overview/rate-limits',
            docsLink: 'https://docs.z.ai',
            keyPlaceholder: 'Paste your Z.ai API key',
            freeNote: 'GLM-4.5-Flash and GLM-4.7-Flash are COMPLETELY FREE (rate-limited) for any registered account. Bigger GLM models are pay-as-you-go and cheap next to GPT-5.x.',
            defaultModel: 'glm-4.5-flash',
            models: [
                { id: 'glm-4.5-flash', label: 'GLM-4.5 Flash 🆓⭐', types: ['chat','code'],             ctx: '128k', free: { rpm: 10, note: 'fully free model' }, desc: 'Free GLM — excellent free coder.' },
                { id: 'glm-4.7-flash', label: 'GLM-4.7 Flash 🆓',  types: ['chat','code'],             ctx: '203k', free: { rpm: 10, note: 'fully free model' }, desc: 'Newer free tier — bigger context than 4.5 Flash.' },
                { id: 'glm-4.7',       label: 'GLM-4.7',           types: ['chat','code','reasoning'], ctx: '200k', free: { note: 'pay-as-you-go' }, price: { in: 0.6, out: 2.2 },  desc: 'Balanced cost/performance — strong coding.' },
                { id: 'glm-5.2',       label: 'GLM-5.2',           types: ['chat','code','reasoning'], ctx: '1M',   free: { note: 'pay-as-you-go' }, price: { in: 1.4, out: 4.4 },  desc: 'Flagship — unifies reasoning, coding and agentic tasks, 1M context.' }
            ]
        },

        cohere: {
            name: 'Cohere',
            icon: '🪸',
            tagline: 'Command models — free trial key',
            keyLink: 'https://dashboard.cohere.com/api-keys',
            limitsLink: 'https://docs.cohere.com/docs/rate-limits',
            docsLink: 'https://docs.cohere.com',
            keyPlaceholder: 'Paste your Cohere trial API key',
            freeNote: 'Free TRIAL key: 20 requests/min and 1,000 requests/MONTH shared across all models.',
            defaultModel: 'command-a-03-2025',
            models: [
                { id: 'command-a-03-2025',   label: 'Command A ⭐',  types: ['chat','code'], ctx: '256k', free: { rpm: 20, note: '1,000 req/month trial total' }, price: { in: 2.5,   out: 10 },   desc: 'Cohere flagship — business/enterprise focus.' },
                { id: 'command-r-plus-08-2024', label: 'Command R+', types: ['chat','code'], ctx: '128k', free: { rpm: 20, note: '1,000 req/month trial total' }, price: { in: 2.5,   out: 10 },   desc: 'Complex RAG and multi-step tool use.' },
                { id: 'command-r-08-2024',   label: 'Command R',    types: ['chat'],         ctx: '128k', free: { rpm: 20, note: '1,000 req/month trial total' }, price: { in: 0.15,  out: 0.6 },  desc: 'Fast mid-size model.' },
                { id: 'command-r7b-12-2024', label: 'Command R7B',  types: ['chat'],         ctx: '128k', free: { rpm: 20, note: '1,000 req/month trial total' }, price: { in: 0.0375, out: 0.15 }, desc: 'Smallest, fastest, cheapest Command — chatbots and code assist.' }
            ]
        },

        huggingface: {
            name: 'Hugging Face',
            icon: '🤗',
            tagline: 'Any Hub model via one router',
            keyLink: 'https://huggingface.co/settings/tokens',
            limitsLink: 'https://huggingface.co/docs/inference-providers/pricing',
            docsLink: 'https://huggingface.co/docs',
            keyPlaceholder: 'hf_... (read token)',
            freeNote: 'Free accounts get small monthly inference credits. The model id is just the Hub repo name — you can use ANY model from huggingface.co, routed to whichever Inference Provider (Cerebras, Together, Fireworks, Featherless…) currently hosts it.',
            defaultModel: 'deepseek-ai/DeepSeek-V4-Flash',
            liveList: true,
            models: [
                { id: 'deepseek-ai/DeepSeek-V4-Flash',            label: 'DeepSeek V4 Flash ⭐',   types: ['chat','code','reasoning'], ctx: '1M',   free: { note: 'uses monthly free credits' }, desc: '284B MoE — DeepSeek’s fast, cheap V4, 1M context.' },
                { id: 'deepseek-ai/DeepSeek-V4-Pro',               label: 'DeepSeek V4 Pro',       types: ['chat','code','reasoning'], ctx: '1M',   free: { note: 'uses monthly free credits' }, desc: '1.6T MoE — DeepSeek’s flagship, hardest problems.' },
                { id: 'deepseek-ai/DeepSeek-R1',                   label: 'DeepSeek R1',           types: ['chat','reasoning'],        ctx: '164k', free: { note: 'uses monthly free credits' }, desc: 'The reasoning model that started the R1 series.' },
                { id: 'deepseek-ai/DeepSeek-R1-0528',              label: 'DeepSeek R1 0528',      types: ['chat','reasoning'],        ctx: '164k', free: { note: 'uses monthly free credits' }, desc: 'Updated R1 checkpoint, stronger benchmarks.' },
                { id: 'Qwen/Qwen3.5-397B-A17B',                    label: 'Qwen3.5 397B A17B',     types: ['chat','code','reasoning'], ctx: '1M',   free: { note: 'uses monthly free credits' }, desc: 'Qwen’s newest flagship MoE — multimodal, adaptive tool use.' },
                { id: 'Qwen/Qwen3.5-35B-A3B',                      label: 'Qwen3.5 35B A3B',       types: ['chat','code'],             ctx: '256k', free: { note: 'uses monthly free credits' }, desc: 'Mid-size Qwen3.5 MoE — cheap and fast.' },
                { id: 'Qwen/Qwen3.5-27B',                          label: 'Qwen3.5 27B',           types: ['chat','code'],             ctx: '128k', free: { note: 'uses monthly free credits' }, desc: 'Dense Qwen3.5, good single-GPU size.' },
                { id: 'meta-llama/Llama-3.3-70B-Instruct',         label: 'Llama 3.3 70B',         types: ['chat','code'],             ctx: '128k', free: { note: 'uses monthly free credits' }, desc: 'Great all-rounder.' },
                { id: 'meta-llama/Llama-4-Scout-17B-16E-Instruct', label: 'Llama 4 Scout 17B',     types: ['chat','vision'],           ctx: '10M',  free: { note: 'uses monthly free credits' }, desc: 'Natively multimodal MoE, huge context window.' },
                { id: 'Qwen/Qwen2.5-Coder-32B-Instruct',           label: 'Qwen2.5 Coder 32B',     types: ['code'],                    ctx: '128k', free: { note: 'uses monthly free credits' }, desc: 'Dedicated coder.' },
                { id: 'moonshotai/Kimi-K2.6',                      label: 'Kimi K2.6',             types: ['chat','code','vision'],    ctx: '256k', free: { note: 'uses monthly free credits' }, desc: 'Moonshot AI MoE, long-horizon agentic coding.' },
                { id: 'zai-org/GLM-5.1',                           label: 'GLM-5.1',               types: ['chat','code','reasoning'], ctx: '200k', free: { note: 'uses monthly free credits' }, desc: 'Zhipu’s flagship — long-horizon agentic tasks.' },
                { id: 'zai-org/GLM-4.7-Flash',                     label: 'GLM-4.7 Flash',         types: ['chat','code'],             ctx: '131k', free: { note: 'uses monthly free credits' }, desc: 'Lightweight GLM, cheap to run.' },
                { id: 'mistralai/Mistral-Small-3.2-24B-Instruct-2506', label: 'Mistral Small 3.2 24B', types: ['chat','vision'],       ctx: '128k', free: { note: 'uses monthly free credits' }, desc: 'Open Mistral with vision.' },
                { id: 'google/gemma-3-27b-it',                     label: 'Gemma 3 27B',           types: ['chat'],                    ctx: '128k', free: { note: 'uses monthly free credits' }, desc: 'Google open model.' },
                { id: 'microsoft/Phi-4',                           label: 'Phi-4',                 types: ['chat','reasoning'],        ctx: '16k',  free: { note: 'uses monthly free credits' }, desc: 'Small dense model, strong reasoning for its size.' },
                { id: 'openai/gpt-oss-120b',                       label: 'GPT-OSS 120B',          types: ['chat','reasoning'],        ctx: '131k', free: { note: 'uses monthly free credits' }, desc: 'OpenAI open-weights reasoning model.' },
                { id: 'ibm-granite/granite-4.0-h-small',           label: 'Granite 4.0 H Small',   types: ['chat','code'],             ctx: '128k', free: { note: 'uses monthly free credits' }, desc: 'IBM enterprise-oriented open model.' },
                { id: 'tencent/Hunyuan-A13B-Instruct',             label: 'Hunyuan A13B',          types: ['chat','code'],             ctx: '256k', free: { note: 'uses monthly free credits' }, desc: 'Tencent MoE, competitive at a small activated size.' }
            ]
        },

        siliconflow: {
            name: 'SiliconFlow',
            icon: '🌊',
            tagline: 'Open models — several permanently free',
            keyLink: 'https://cloud.siliconflow.com/account/ak',
            limitsLink: 'https://docs.siliconflow.com/en/userguide/rate-limits/rate-limit-and-upgradation',
            docsLink: 'https://docs.siliconflow.com/en/api-reference/chat-completions/chat-completions',
            keyPlaceholder: 'sk-... (international account)',
            freeNote: 'Models marked 🆓 are permanently free (rate-limited): Qwen3-8B, DeepSeek-R1-Distill-Qwen-7B and DeepSeek-OCR. Uses the international endpoint api.siliconflow.com.',
            defaultModel: 'Qwen/Qwen3-8B',
            liveList: true,
            models: [
                { id: 'Qwen/Qwen3-8B',                          label: 'Qwen3 8B 🆓⭐',           types: ['chat','code'],             ctx: '128k', free: { rpm: 1000, note: 'permanently free' },       desc: 'Free fast Qwen3.' },
                { id: 'deepseek-ai/DeepSeek-R1-Distill-Qwen-7B', label: 'DeepSeek R1 Distill 7B 🆓', types: ['chat','reasoning'],      ctx: '32k',  free: { rpm: 1000, note: 'permanently free' },       desc: 'Free distilled reasoning model.' },
                { id: 'deepseek-ai/DeepSeek-V4-Pro',            label: 'DeepSeek V4 Pro (max)',   types: ['chat','code','reasoning'], ctx: '1M',   free: { note: 'paid, FP8' }, price: { in: 0.6,  out: 2 },   desc: 'DeepSeek’s flagship MoE.' },
                { id: 'deepseek-ai/DeepSeek-V4-Flash',          label: 'DeepSeek V4 Flash (max)', types: ['chat','code'],             ctx: '1M',   free: { note: 'paid, FP8' }, price: { in: 0.09, out: 0.3 }, desc: 'Cheap, fast DeepSeek — 1M context.' },
                { id: 'zai-org/GLM-5.2',                        label: 'GLM-5.2 (max)',           types: ['chat','code','reasoning'], ctx: '1M',   free: { note: 'paid, FP8' }, price: { in: 1.4,  out: 4.4 }, desc: 'Flagship coder, hosted on SiliconFlow.' },
                { id: 'moonshotai/Kimi-K2.6',                   label: 'Kimi K2.6',               types: ['chat','code','vision'],    ctx: '256k', free: { note: 'paid, FP8' }, price: { in: 0.6,  out: 2.5 }, desc: 'Moonshot AI long-horizon agentic MoE.' },
                { id: 'Qwen/Qwen3.6-27B',                       label: 'Qwen3.6 27B',             types: ['chat','code','vision'],    ctx: '131k', free: { note: 'paid, FP8' }, price: { in: 0.2,  out: 0.6 }, desc: 'Latest dense Qwen — text, image, video.' }
            ]
        },

        nvidia: {
            name: 'NVIDIA NIM',
            icon: '💚',
            tagline: 'Free dev credits on build.nvidia.com',
            keyLink: 'https://build.nvidia.com/settings/api-keys',
            limitsLink: 'https://docs.api.nvidia.com/nim/docs/api-quickstart',
            docsLink: 'https://docs.api.nvidia.com/nim/docs/api-quickstart',
            keyPlaceholder: 'nvapi-...',
            needsProxy: true,
            freeNote: 'Free developer credits (~40 req/min) for every hosted model. ⚠️ VERIFIED: NVIDIA blocks direct browser calls (no CORS headers) — `proxy` (e.g. your own Cloudflare Worker) is REQUIRED.',
            defaultModel: 'z-ai/glm-5.2',
            liveList: true,
            models: [
                { id: 'z-ai/glm-5.2',                 label: 'GLM-5.2 ⭐',     types: ['chat','code','reasoning'], ctx: '200k', free: { rpm: 40, note: 'free dev credits' }, desc: 'Flagship coder on NIM.' },
                { id: 'deepseek-ai/deepseek-v4-flash', label: 'DeepSeek V4 Flash', types: ['chat','code','reasoning'], ctx: '1M', free: { rpm: 40, note: 'free dev credits' }, desc: '284B MoE, fast coding and agents, 1M context.' },
                { id: 'deepseek-ai/deepseek-v4-pro',  label: 'DeepSeek V4 Pro', types: ['chat','code','reasoning'], ctx: '1M',   free: { rpm: 40, note: 'free dev credits' }, desc: '1.6T MoE — DeepSeek’s flagship on NIM.' },
                { id: 'moonshotai/kimi-k2.6',         label: 'Kimi K2.6',     types: ['chat','code','vision'],    ctx: '256k', free: { rpm: 40, note: 'free dev credits' }, desc: 'MoE, long-horizon coding.' },
                { id: 'qwen/qwen3-coder-480b-a35b-instruct', label: 'Qwen3 Coder 480B', types: ['code'],          ctx: '262k', free: { rpm: 40, note: 'free dev credits' }, desc: 'Huge dedicated coding MoE.' },
                { id: 'meta/llama-3.3-70b-instruct',  label: 'Llama 3.3 70B', types: ['chat','code'],             ctx: '128k', free: { rpm: 40, note: 'free dev credits' }, desc: 'Reliable open all-rounder.' }
            ]
        },

        openai: {
            name: 'OpenAI (ChatGPT)',
            icon: '🌀',
            tagline: 'GPT-5 family — pay-as-you-go',
            keyLink: 'https://platform.openai.com/api-keys',
            limitsLink: 'https://platform.openai.com/docs/guides/rate-limits',
            docsLink: 'https://platform.openai.com/docs',
            keyPlaceholder: 'sk-...',
            freeNote: 'No permanent free tier — pay-as-you-go, separate from ChatGPT Plus. Prices per 1M tokens are approximate. GPT-5.6 (Sol/Terra/Luna) is the current generation as of July 2026; the bare "gpt-5.6" alias always resolves to Sol.',
            defaultModel: 'gpt-5.6-terra',
            liveList: true,
            models: [
                { id: 'gpt-5.6-sol',   label: 'GPT-5.6 Sol',    types: ['chat','code','reasoning','vision'], ctx: '400k', free: { note: 'no free tier' }, price: { in: 5,    out: 30 }, desc: 'Deepest reasoning — the flagship of the 5.6 family.' },
                { id: 'gpt-5.6-terra', label: 'GPT-5.6 Terra ⭐', types: ['chat','code','vision'],            ctx: '400k', free: { note: 'no free tier' }, price: { in: 2.5,  out: 15 }, desc: 'Balanced — GPT-5.5-class quality for less. Recommended.' },
                { id: 'gpt-5.6-luna',  label: 'GPT-5.6 Luna',   types: ['chat','code','vision'],            ctx: '400k', free: { note: 'no free tier' }, price: { in: 1,    out: 6 },  desc: 'Fastest and cheapest of the three — high-volume workloads.' },
                { id: 'gpt-4o-mini',   label: 'GPT-4o Mini',    types: ['chat','vision'],                   ctx: '128k', free: { note: 'no free tier' }, price: { in: 0.15, out: 0.6 }, desc: 'Older legacy model — cheap & fast.' }
            ]
        }
    };

    // ─── Endpoints ──────────────────────────────────────────────────────────────
    // OpenAI-compatible chat endpoints per provider (gemini/anthropic are native).
    const PROVIDER_ENDPOINTS = {
        openrouter:  'https://openrouter.ai/api/v1',
        groq:        'https://api.groq.com/openai/v1',
        cerebras:    'https://api.cerebras.ai/v1',
        github:      'https://models.github.ai/inference',
        alibaba:     'https://dashscope-intl.aliyuncs.com/compatible-mode/v1',
        mistral:     'https://api.mistral.ai/v1',
        zai:         'https://api.z.ai/api/paas/v4',
        cohere:      'https://api.cohere.ai/compatibility/v1',
        huggingface: 'https://router.huggingface.co/v1',
        siliconflow: 'https://api.siliconflow.com/v1',
        nvidia:      'https://integrate.api.nvidia.com/v1',
        openai:      'https://api.openai.com/v1',
        cloudflare:  accountId => `https://api.cloudflare.com/client/v4/accounts/${accountId}/ai/v1`
    };
    const ANTHROPIC_COMPAT_ENDPOINT = 'https://api.anthropic.com/v1';
    const GEMINI_COMPAT_ENDPOINT = 'https://generativelanguage.googleapis.com/v1beta/openai';

    // ─── Provider logos (inline SVG, 24×24 viewBox) ────────────────────────────
    const PROVIDER_LOGOS = {
        gemini: `<svg viewBox="0 0 24 24"><defs><linearGradient id="lg-gem" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#4E8CFF"/><stop offset="1" stop-color="#9B72F9"/></linearGradient></defs><path d="M12 1c.6 6 5 10.4 11 11-6 .6-10.4 5-11 11-.6-6-5-10.4-11-11 6-.6 10.4-5 11-11z" fill="url(#lg-gem)"/></svg>`,
        anthropic: `<svg viewBox="0 0 24 24"><rect width="24" height="24" rx="5" fill="#D97757"/><path d="M10.3 5.5h3.4L19.2 18.5h-3.3l-1.1-2.9H9.2l-1.1 2.9H4.8L10.3 5.5zm-.1 7.5h3.6L12 8.2l-1.8 4.8z" fill="#fff"/></svg>`,
        openrouter: `<svg viewBox="0 0 24 24"><path d="M2 8h5l4 4 4-4h4" stroke="#8B7CF6" stroke-width="2.3" fill="none"/><path d="M2 16h5l4-4 4 4h4" stroke="#61DAFB" stroke-width="2.3" fill="none"/><path d="M17.5 5l4.5 3-4.5 3M17.5 13l4.5 3-4.5 3" stroke="#8B7CF6" stroke-width="1.8" fill="none" stroke-linejoin="round"/></svg>`,
        groq: `<svg viewBox="0 0 24 24"><rect width="24" height="24" rx="12" fill="#F55036"/><path d="M13.2 3.5L5.5 14h4.6l-1.3 6.5L16.5 10h-4.6l1.3-6.5z" fill="#fff"/></svg>`,
        cerebras: `<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="11" fill="#F26D21"/><g fill="#fff"><circle cx="8" cy="8" r="1.4"/><circle cx="12" cy="8" r="1.4"/><circle cx="16" cy="8" r="1.4"/><circle cx="8" cy="12" r="1.4"/><circle cx="12" cy="12" r="1.4"/><circle cx="16" cy="12" r="1.4"/><circle cx="8" cy="16" r="1.4"/><circle cx="12" cy="16" r="1.4"/><circle cx="16" cy="16" r="1.4"/></g></svg>`,
        github: `<svg viewBox="0 0 24 24"><rect width="24" height="24" rx="12" fill="#181717"/><path transform="translate(4.2 4.2) scale(0.65)" d="M12 .297c-6.63 0-12 5.373-12 12 0 5.303 3.438 9.8 8.205 11.385.6.113.82-.258.82-.577 0-.285-.01-1.04-.015-2.04-3.338.724-4.042-1.61-4.042-1.61C4.422 18.07 3.633 17.7 3.633 17.7c-1.087-.744.084-.729.084-.729 1.205.084 1.838 1.236 1.838 1.236 1.07 1.835 2.809 1.305 3.495.998.108-.776.417-1.305.76-1.605-2.665-.3-5.466-1.332-5.466-5.93 0-1.31.465-2.38 1.235-3.22-.135-.303-.54-1.523.105-3.176 0 0 1.005-.322 3.3 1.23.96-.267 1.98-.399 3-.405 1.02.006 2.04.138 3 .405 2.28-1.552 3.285-1.23 3.285-1.23.645 1.653.24 2.873.12 3.176.765.84 1.23 1.91 1.23 3.22 0 4.61-2.805 5.625-5.475 5.92.42.36.81 1.096.81 2.22 0 1.606-.015 2.896-.015 3.286 0 .315.21.69.825.57C20.565 22.092 24 17.592 24 12.297c0-6.627-5.373-12-12-12" fill="#fff"/></svg>`,
        cloudflare: `<svg viewBox="0 0 24 24"><path d="M16.8 17H5.3A3.3 3.3 0 0 1 4.9 10.4a5.6 5.6 0 0 1 10.8-1.6A4.1 4.1 0 0 1 16.8 17z" fill="#F6821F"/><path d="M19.3 17h-1.6a4.1 4.1 0 0 0-1.2-7.9 4.8 4.8 0 0 1 6.4 3.7A3.4 3.4 0 0 1 19.3 17z" fill="#FBAD41"/></svg>`,
        alibaba: `<svg viewBox="0 0 24 24"><rect width="24" height="24" rx="6" fill="#FF6A00"/><path d="M7.5 7.5C5.5 7.8 4.5 9.5 4.5 12s1 4.2 3 4.5M16.5 7.5c2 .3 3 2 3 4.5s-1 4.2-3 4.5M9 12h6" stroke="#fff" stroke-width="1.9" fill="none" stroke-linecap="round"/></svg>`,
        mistral: `<svg viewBox="0 0 24 24"><rect x="2" y="4" width="4" height="4" fill="#FFD800"/><rect x="18" y="4" width="4" height="4" fill="#FFD800"/><rect x="2" y="8" width="4" height="4" fill="#FFAF00"/><rect x="6" y="8" width="4" height="4" fill="#FFAF00"/><rect x="14" y="8" width="4" height="4" fill="#FFAF00"/><rect x="18" y="8" width="4" height="4" fill="#FFAF00"/><rect x="2" y="12" width="4" height="4" fill="#FF8205"/><rect x="10" y="12" width="4" height="4" fill="#FF8205"/><rect x="18" y="12" width="4" height="4" fill="#FF8205"/><rect x="2" y="16" width="4" height="4" fill="#FA500F"/><rect x="18" y="16" width="4" height="4" fill="#FA500F"/></svg>`,
        zai: `<svg viewBox="0 0 24 24"><rect width="24" height="24" rx="6" fill="#0F0F0F"/><path d="M7 7.5h10L7 16.5h10" stroke="#fff" stroke-width="2.4" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
        cohere: `<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="10.5" fill="none" stroke="#E8E3DA" stroke-width="1"/><path d="M12 2.5a9.5 9.5 0 0 1 0 19" stroke="#39594D" stroke-width="3.2" fill="none" stroke-linecap="round"/><path d="M12 21.5a9.5 9.5 0 0 1-9.5-9.5" stroke="#D18EE2" stroke-width="3.2" fill="none" stroke-linecap="round"/><path d="M2.5 12A9.5 9.5 0 0 1 12 2.5" stroke="#FF7759" stroke-width="3.2" fill="none" stroke-linecap="round"/></svg>`,
        huggingface: `<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="11" fill="#FFD21E"/><circle cx="8.3" cy="9.7" r="1.5" fill="#32343D"/><circle cx="15.7" cy="9.7" r="1.5" fill="#32343D"/><path d="M7.3 13.2c1.3 2.3 2.9 3.4 4.7 3.4s3.4-1.1 4.7-3.4" stroke="#32343D" stroke-width="1.7" fill="none" stroke-linecap="round"/></svg>`,
        siliconflow: `<svg viewBox="0 0 24 24"><rect width="24" height="24" rx="6" fill="#7C3AED"/><path d="M5 9.2c3.5-3.5 10.5 3.5 14-1M5 15.8c3.5-3.5 10.5 3.5 14-1" stroke="#fff" stroke-width="2" fill="none" stroke-linecap="round"/></svg>`,
        nvidia: `<svg viewBox="0 0 24 24"><rect width="24" height="24" rx="5" fill="#76B900"/><path d="M12 7.2c-3.4 0-5.9 2-6.9 4.8 1 2.8 3.5 4.8 6.9 4.8s5.9-2 6.9-4.8c-1-2.8-3.5-4.8-6.9-4.8zm0 7.6a2.8 2.8 0 1 1 0-5.6 2.8 2.8 0 0 1 0 5.6z" fill="#fff"/></svg>`,
        openai: `<svg viewBox="0 0 24 24"><rect width="24" height="24" rx="12" fill="#10A37F"/><g stroke="#fff" stroke-width="1.5" fill="none" stroke-linejoin="round"><path d="M12 4.6l6.4 3.7v7.4L12 19.4l-6.4-3.7V8.3z"/><path d="M12 8.1l3.4 2v3.8l-3.4 2-3.4-2v-3.8z"/></g></svg>`
    };

    // ─── Internal helpers ───────────────────────────────────────────────────────
    function proxied(url, proxy) {
        return proxy ? proxy.trim() + encodeURIComponent(url) : url;
    }

    /**
     * Hand the caller the token counts the provider reported.
     *
     * Every provider returns these and this client used to throw all of them
     * away, which made "what did that video cost?" unanswerable. It is a
     * callback rather than a property on the client because a compile runs
     * several scenes at once — a shared `lastUsage` field would be a race, and
     * the numbers it lost would be the ones you were trying to add up.
     *
     * The field names differ per provider, so every shape is accepted and
     * missing counts come back as 0 rather than undefined: a provider that
     * declines to report is worth showing as "unknown 0", not as NaN.
     */
    function reportUsage(opts, providerId, model, raw) {
        if (!opts || typeof opts.onUsage !== 'function' || !raw) return;
        const inTok = raw.prompt_tokens ?? raw.input_tokens ?? raw.promptTokenCount ?? 0;
        const outTok = raw.completion_tokens ?? raw.output_tokens ?? raw.candidatesTokenCount ?? 0;
        try {
            opts.onUsage({
                provider: providerId,
                model,
                inputTokens: Number(inTok) || 0,
                outputTokens: Number(outTok) || 0,
            });
        } catch {
            /* accounting must never break the generation it is measuring */
        }
    }

    function rateLimitError(providerName, res, fallbackSeconds) {
        const retryAfter = res && res.headers && res.headers.get ? res.headers.get('retry-after') : null;
        const seconds = retryAfter ? parseInt(retryAfter, 10) : fallbackSeconds;
        const err = new Error(providerName + ' is rate-limiting you (HTTP 429). Wait ~' + seconds + 's and try again.');
        err.rateLimited = true;
        err.retryAfter = seconds;
        return err;
    }

    // ─── Gemini (native API) ────────────────────────────────────────────────────
    async function callGemini(opts) {
        const { apiKey, model, messages, system } = opts;
        if (!apiKey) throw new Error('Gemini: apiKey is required.');
        const contents = messages.map(m => ({
            role: m.role === 'assistant' ? 'model' : 'user',
            parts: [{ text: m.content }]
        }));
        const res = await fetch(
            `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`,
            {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    system_instruction: system ? { parts: [{ text: system }] } : undefined,
                    contents,
                    generationConfig: { temperature: 0.7, maxOutputTokens: 32768 }
                })
            }
        );
        const data = await res.json();
        if (data.error) {
            if (data.error.code === 429 || data.error.status === 'RESOURCE_EXHAUSTED') {
                const err = new Error('Gemini is rate-limiting you (429/RESOURCE_EXHAUSTED). Wait ~30-60s and try again.');
                err.rateLimited = true;
                throw err;
            }
            throw new Error('Gemini error: ' + data.error.message);
        }
        const cand = data.candidates && data.candidates[0];
        if (!cand) {
            const blocked = data.promptFeedback && data.promptFeedback.blockReason;
            throw new Error(blocked ? `Gemini blocked the request (${blocked})` : 'Gemini returned no response');
        }
        const text = (cand.content && cand.content.parts || []).map(p => p.text || '').join('').trim();
        if (!text) throw new Error('Gemini returned an empty response (finishReason: ' + (cand.finishReason || 'unknown') + ')');
        reportUsage(opts, 'gemini', model, data.usageMetadata);
        return text;
    }

    // ─── Anthropic (native Messages API, browser-CORS opt-in) ──────────────────
    async function callAnthropic(opts) {
        const { apiKey, model, messages, system } = opts;
        if (!apiKey) throw new Error('Anthropic: apiKey is required.');
        const res = await fetch('https://api.anthropic.com/v1/messages', {
            method: 'POST',
            headers: {
                'x-api-key': apiKey,
                'anthropic-version': '2023-06-01',
                'anthropic-dangerous-direct-browser-access': 'true',
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({ model, max_tokens: 16384, system, messages })
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok || data.error) {
            if (res.status === 429) throw rateLimitError('Anthropic', res, 30);
            throw new Error('Anthropic error: ' + ((data.error && data.error.message) || 'HTTP ' + res.status));
        }
        const text = (data.content || []).map(b => b.text || '').join('').trim();
        if (!text) throw new Error('Anthropic returned an empty response');
        reportUsage(opts, 'anthropic', model, data.usage);
        return text;
    }

    // ─── Generic OpenAI-compatible caller (most providers) ─────────────────────
    async function callOpenAICompat(providerId, opts) {
        const provider = PROVIDERS[providerId];
        const { apiKey, model, messages, system, accountId, proxy, appTitle } = opts;
        if (!apiKey) throw new Error(provider.name + ': apiKey is required.');

        let base = PROVIDER_ENDPOINTS[providerId];
        if (typeof base === 'function') {
            if (!accountId) throw new Error(provider.name + ': accountId is required.');
            base = base(accountId.trim());
        }

        const headers = { 'Authorization': 'Bearer ' + apiKey, 'Content-Type': 'application/json' };
        if (providerId === 'openrouter') {
            headers['X-Title'] = appTitle || 'API Client';
            if (typeof location !== 'undefined') headers['HTTP-Referer'] = location.href;
        }

        let res;
        try {
            res = await fetch(proxied(base + '/chat/completions', proxy), {
                method: 'POST',
                headers,
                body: JSON.stringify({
                    model,
                    messages: system ? [{ role: 'system', content: system }, ...messages] : messages
                })
            });
        } catch (netErr) {
            throw new Error(provider.name + ' request was blocked (CORS or network). ' +
                (provider.needsProxy
                    ? 'This provider blocks direct browser calls — pass a `proxy` URL (e.g. your own Cloudflare Worker).'
                    : 'Check your internet connection.'));
        }
        const data = await res.json().catch(() => ({}));
        if (!res.ok || data.error) {
            if (res.status === 429) throw rateLimitError(provider.name, res, 60);
            // A token that authenticates fine but can't reach any model is GitHub
            // Models' single most common footgun: the "Models" permission is a
            // separate checkbox from every repo scope, tucked under "Account
            // permissions" on a fine-grained PAT, and it is easy to create a token
            // and never see it. The generic "no_access" error explains none of that.
            if (providerId === 'github' && res.status === 403 && data.error && data.error.code === 'no_access') {
                throw new Error(
                    'GitHub Models: this token authenticates but has no Models access. Fix: create a new token at ' +
                    'github.com/settings/personal-access-tokens/new — under "Account permissions" (NOT "Repository ' +
                    'permissions") set "Models" to Read-only, then use that token here. A classic PAT ' +
                    '(github.com/settings/tokens/new) needs no scopes at all and works immediately.'
                );
            }
            const msg = (data.error && data.error.message) || (data.errors && data.errors[0] && data.errors[0].message) || `HTTP ${res.status}`;
            throw new Error(provider.name + ' error: ' + msg);
        }
        const content = data.choices && data.choices[0] && data.choices[0].message && data.choices[0].message.content;
        if (!content) throw new Error(provider.name + ' returned an empty response');
        reportUsage(opts, providerId, model, data.usage);
        return content;
    }

    // ─── OpenRouter: single model, or Free-Auto fallback across free models ────
    const FREE_CODING_MODELS_RANKED = [
        'nvidia/nemotron-3-ultra-550b-a55b:free',
        'thinkingmachines/inkling:free',
        'minimax/minimax-m3:free',
        'z-ai/glm-5.2:free',
        'nvidia/nemotron-3-super-120b-a12b:free',
        'poolside/laguna-s-2.1:free',
        'google/gemma-4-31b-it:free',
        'google/gemma-4-26b-a4b-it:free',
        'nvidia/nemotron-3.5-lightning:free',
        'thinkingmachines/inkling-small:free',
        'cohere/north-mini-code:free',
        'openrouter/free'
    ];

    /**
     * The cheapest models that can still write a script, in ascending price.
     *
     * Ranked by 25% of the input price plus 75% of the output price, because a
     * blueprint request is a short brief and a long JSON answer — ranking on the
     * input price alone puts models at the top that are cheap to ask and
     * expensive to hear back from.
     *
     * This is the fallback order for '__cheapest__'; the live list is consulted
     * first (see fetchCheapestModels) so a price drop is picked up without an
     * edit here, and this only has to hold up when that fetch fails.
     */
    const CHEAPEST_MODELS_RANKED = [
        'mistralai/mistral-nemo',
        'inclusionai/ling-3.0-flash',
        'meta-llama/llama-3.1-8b-instruct',
        'meta/muse-spark-1.3-contributor',
        'upstage/solar-pro4',
        'qwen/qwen3.7-flash',
        'openai/gpt-oss-120b',
        'deepseek/deepseek-v4-flash'
    ];

    /** Text-out models that still cannot hold a conversation — mirrors `chatOk: false`. */
    const NOT_A_CHAT_MODEL = /content-safety|guard|moderation|whisper|tts|embed|lyria|rerank/i;

    function isModelUnavailable(msg) {
        return /not found|no endpoints|not a valid model|does not exist|no allowed providers|unavailable|404|400/i.test(msg || '');
    }

    async function fetchLiveModels() {
        try {
            const res = await fetch('https://openrouter.ai/api/v1/models');
            const data = await res.json();
            return data.data || [];
        } catch { return []; }
    }

    async function fetchLiveFreeModels() {
        return (await fetchLiveModels()).filter(m => m.id.endsWith(':free')).map(m => m.id);
    }

    /**
     * Every model on OpenRouter that can hold a conversation, cheapest first.
     *
     * Prices move — models get cheaper, tiers get retired — so the order is taken
     * from the live catalog rather than from the table in this file, which is
     * only ever a snapshot of the day it was written. Batch variants are dropped:
     * they are cheaper precisely because they do not answer in real time.
     */
    async function fetchCheapestModels() {
        const live = await fetchLiveModels();
        const M = 1e6;
        return live
            .filter(m => {
                const out = (m.architecture && m.architecture.output_modalities) || [];
                if (!out.includes('text') || m.id.includes(':batch') || m.id.startsWith('~')) return false;
                // Classifiers, translators and transcribers are text-out and often
                // free, so price alone ranks them near the top — and they answer
                // without erroring, so a failed call would not skip them either.
                // What comes back is a safety verdict, not a script.
                if (NOT_A_CHAT_MODEL.test(m.id)) return false;
                // A NEGATIVE price means "variable" — the meta-routers (openrouter/auto,
                // fusion, pareto-code) quote -1 because the bill depends on whichever
                // model they route to. Sorted numerically those land ahead of the free
                // tier and would make "cheapest" pick the one model whose cost nobody
                // can predict. Unknown is not cheap. (openrouter/free quotes a real 0
                // and is kept.)
                return +m.pricing.prompt >= 0 && +m.pricing.completion >= 0;
            })
            .map(m => ({
                id: m.id,
                cost: (+m.pricing.prompt * M) * 0.25 + (+m.pricing.completion * M) * 0.75
            }))
            .filter(m => Number.isFinite(m.cost))
            .sort((a, b) => a.cost - b.cost)
            .map(m => m.id);
    }

    async function tryFreeModels(modelList, opts, onProgress) {
        let lastError;
        for (const m of modelList) {
            try {
                if (onProgress) onProgress(m);
                return await callOpenAICompat('openrouter', { ...opts, model: m });
            } catch (err) {
                lastError = err;
            }
        }
        return { error: lastError };
    }

    async function callOpenRouter(opts) {
        if (!opts.apiKey) throw new Error('OpenRouter: apiKey is required.');
        const model = opts.model;

        /**
         * '__cheapest__' — spend as little as possible on this call.
         *
         * The live catalog decides the order, so a price cut takes effect without
         * anyone editing this file; the hand-written ranking is only the fallback
         * for when that fetch fails. Free models sort to the front on price alone,
         * which is the right answer — the cheapest thing that works IS free — and
         * a model that will not answer is skipped rather than failing the call.
         */
        if (model === '__cheapest__') {
            const live = await fetchCheapestModels();
            const order = live.length ? live : CHEAPEST_MODELS_RANKED;
            // A long tail of models that all fail would be a very slow way to
            // discover the key is out of credit, so only the cheapest few are tried.
            const result = await tryFreeModels(order.slice(0, 12), opts, opts.onProgress);
            if (typeof result === 'string') return result;
            throw new Error('No OpenRouter model answered. Last error: ' + ((result.error && result.error.message) || 'unknown'));
        }

        if (model && model !== '__free_auto__') {
            try {
                return await callOpenAICompat('openrouter', opts);
            } catch (err) {
                if (!isModelUnavailable(err.message)) throw err;
            }
        }
        let result = await tryFreeModels(FREE_CODING_MODELS_RANKED, opts, opts.onProgress);
        if (typeof result === 'string') return result;
        const live = await fetchLiveFreeModels();
        const known = new Set(FREE_CODING_MODELS_RANKED);
        const fresh = live.filter(id => !known.has(id));
        if (fresh.length) {
            result = await tryFreeModels(fresh, opts, opts.onProgress);
            if (typeof result === 'string') return result;
        }
        throw new Error('No free OpenRouter model worked. Last error: ' + (result.error && result.error.message || 'unknown'));
    }

    // ─── Public entry point ─────────────────────────────────────────────────────
    async function chat(providerId, opts) {
        // Rich options go through chatEx; plain calls keep the original path.
        if (opts && (opts.images || opts.files || opts.json || opts.webSearch || opts.maps)) {
            return (await chatEx(providerId, opts)).text;
        }
        const provider = PROVIDERS[providerId];
        if (!provider) throw new Error('Unknown provider id: "' + providerId + '". See API.PROVIDERS for the supported list.');
        if (!opts || !Array.isArray(opts.messages) || !opts.messages.length) {
            throw new Error('chat(providerId, opts): opts.messages must be a non-empty array of { role, content }.');
        }
        const callOpts = { ...opts, model: opts.model || provider.defaultModel };

        if (providerId === 'gemini') return callGemini(callOpts);
        if (providerId === 'anthropic') return callAnthropic(callOpts);
        if (providerId === 'openrouter') return callOpenRouter(callOpts);
        return callOpenAICompat(providerId, callOpts);
    }

    function listModels(providerId) {
        const p = PROVIDERS[providerId];
        return p ? p.models : [];
    }

    /**
     * Every image/video generator in the catalog, flattened.
     *
     * These are deliberately NOT in PROVIDERS[id].models. A generator cannot hold a
     * conversation, so leaving it in the same list as the chat models meant the
     * Creator Brain's dropdown offered Veo as a scriptwriter and the fallback chain
     * would happily route a blueprint request to it. They live in `mediaModels` and
     * surface here, keyed by kind, so the media picker and the chat picker read from
     * separate lists and can never be confused for one another.
     */
    function listMediaModels(kind) {
        const out = [];
        for (const [providerId, p] of Object.entries(PROVIDERS)) {
            for (const m of p.mediaModels || []) {
                if (!kind || m.kind === kind) out.push({ ...m, provider: providerId, providerName: p.name });
            }
        }
        return out;
    }

    // ═══════════════════════════════════════════════════════════════════════════
    // v2 (November 2026): richer calls, image generation, per-task routing.
    //
    // Everything above keeps working exactly as before: chat() still returns a
    // string. The additions are opt-in:
    //
    //   API.chatEx(providerId, opts) -> Promise<{ text, sources, provider, model, json? }>
    //     opts.images     [{ mime, data }]  base64 (no data: prefix) or { url } — vision input
    //     opts.files      [{ mime, data }]  PDFs and audio (Gemini; PDFs also on Anthropic)
    //     opts.json       true  -> ask for a JSON answer; parsed into result.json
    //     opts.webSearch  true  -> let the model search the web (Gemini google_search,
    //                              Anthropic web_search tool, OpenRouter web plugin,
    //                              Groq Compound has it built in)
    //     opts.maps       true  -> Gemini only: ground on Google Maps places
    //     opts.location   { lat, lng }  bias for maps/search grounding
    //     opts.temperature, opts.maxTokens
    //
    //   API.generateImage(providerId, { apiKey, model, prompt, images }) -> Promise<{ mime, data }[]>
    //     gemini (Nano Banana models), openai (gpt-image), openrouter (image models)
    //
    //   API.TASKS — catalog of jobs an app hands to a model (see below)
    //   API.runTask(taskId, opts, settings) -> chatEx result, trying the assigned
    //     provider/model first and then each fallback, moving on after a 429 or
    //     an error. settings = { keys: { gemini: '...', ... }, assign: { [taskId]:
    //     { provider, model, fallback: [{ provider, model }] } } }
    //   API.defaultAssignments(keys) — a sensible assignment from whichever keys exist
    //   API.extractJSON(text) — first JSON object/array in a model reply, or null
    // ═══════════════════════════════════════════════════════════════════════════

    function extractJSON(text) {
        if (text == null) return null;
        const raw = String(text).trim();
        const fenced = raw.match(/```(?:json)?\s*([\s\S]*?)```/i);
        const candidates = [];
        if (fenced) candidates.push(fenced[1]);
        candidates.push(raw);
        for (const c of candidates) {
            try { return JSON.parse(c); } catch { /* keep looking */ }
            const start = c.search(/[\[{]/);
            if (start < 0) continue;
            const open = c[start], close = open === '{' ? '}' : ']';
            let depth = 0, inStr = false, esc = false;
            for (let i = start; i < c.length; i++) {
                const ch = c[i];
                if (inStr) { if (esc) esc = false; else if (ch === '\\') esc = true; else if (ch === '"') inStr = false; continue; }
                if (ch === '"') inStr = true;
                else if (ch === open) depth++;
                else if (ch === close && --depth === 0) {
                    try { return JSON.parse(c.slice(start, i + 1)); } catch { break; }
                }
            }
        }
        return null;
    }

    const JSON_HINT = '\n\nAnswer with valid JSON only: no prose before or after it, no markdown fence.';

    function lastUserIndex(messages) {
        for (let i = messages.length - 1; i >= 0; i--) if (messages[i].role === 'user') return i;
        return -1;
    }

    function stripDataPrefix(img) {
        if (img && typeof img.data === 'string' && img.data.startsWith('data:')) {
            const m = img.data.match(/^data:([^;]+);base64,(.*)$/);
            if (m) return { mime: m[1], data: m[2] };
        }
        return img;
    }

    function dedupeSources(list) {
        const seen = new Set(), out = [];
        for (const s of list) {
            if (!s || !s.url || seen.has(s.url)) continue;
            seen.add(s.url);
            out.push(s);
        }
        return out;
    }

    async function geminiEx(opts) {
        const { apiKey, model, messages, system } = opts;
        if (!apiKey) throw new Error('Gemini: apiKey is required.');
        const ui = lastUserIndex(messages);
        const contents = messages.map((m, i) => {
            const parts = [{ text: String(m.content || '') + (i === ui && opts.json && (opts.webSearch || opts.maps) ? JSON_HINT : '') }];
            if (i === ui) {
                for (const raw of [...(opts.images || []), ...(opts.files || [])]) {
                    const f = stripDataPrefix(raw);
                    if (f && f.data) parts.push({ inline_data: { mime_type: f.mime || 'image/jpeg', data: f.data } });
                    else if (f && f.url) parts.push({ file_data: { file_uri: f.url, mime_type: f.mime || 'image/jpeg' } });
                }
            }
            return { role: m.role === 'assistant' ? 'model' : 'user', parts };
        });
        const tools = [];
        if (opts.webSearch) tools.push({ google_search: {} });
        if (opts.maps) tools.push({ google_maps: {} });
        const generationConfig = { temperature: opts.temperature ?? 0.6, maxOutputTokens: opts.maxTokens || 32768 };
        // Gemini refuses a JSON mime type together with grounding tools, so in
        // that case the prompt asks for JSON and extractJSON reads it back.
        if (opts.json && !tools.length) generationConfig.responseMimeType = 'application/json';
        const body = {
            system_instruction: system ? { parts: [{ text: system }] } : undefined,
            contents,
            generationConfig,
            tools: tools.length ? tools : undefined,
            toolConfig: opts.location && tools.length
                ? { retrievalConfig: { latLng: { latitude: opts.location.lat, longitude: opts.location.lng } } }
                : undefined
        };
        const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
            body: JSON.stringify(body),
            signal: opts.signal
        });
        const data = await res.json().catch(() => ({}));
        if (data.error || !res.ok) {
            const e = data.error || {};
            if (e.code === 429 || e.status === 'RESOURCE_EXHAUSTED' || res.status === 429) {
                const err = new Error('Gemini is rate-limiting you (429). Wait a minute and try again.');
                err.rateLimited = true;
                throw err;
            }
            throw new Error('Gemini error: ' + (e.message || 'HTTP ' + res.status));
        }
        const cand = data.candidates && data.candidates[0];
        if (!cand) {
            const blocked = data.promptFeedback && data.promptFeedback.blockReason;
            throw new Error(blocked ? `Gemini blocked the request (${blocked})` : 'Gemini returned no response');
        }
        const text = ((cand.content && cand.content.parts) || []).map(p => p.text || '').join('').trim();
        const gm = cand.groundingMetadata || {};
        const sources = dedupeSources((gm.groundingChunks || []).map(ch => {
            if (ch.web) return { url: ch.web.uri, title: ch.web.title || ch.web.domain || '' };
            if (ch.maps) return { url: ch.maps.uri, title: ch.maps.title || '', placeId: ch.maps.placeId, kind: 'maps' };
            return null;
        }));
        reportUsage(opts, 'gemini', model, data.usageMetadata);
        if (!text) throw new Error('Gemini returned an empty response (finishReason: ' + (cand.finishReason || 'unknown') + ')');
        return { text, sources, searchQueries: gm.webSearchQueries || [] };
    }

    async function anthropicEx(opts) {
        const { apiKey, model, messages, system } = opts;
        if (!apiKey) throw new Error('Anthropic: apiKey is required.');
        const ui = lastUserIndex(messages);
        const msgs = messages.map((m, i) => {
            if (i !== ui) return { role: m.role, content: String(m.content || '') };
            const content = [];
            for (const raw of opts.images || []) {
                const f = stripDataPrefix(raw);
                if (f && f.data) content.push({ type: 'image', source: { type: 'base64', media_type: f.mime || 'image/jpeg', data: f.data } });
                else if (f && f.url) content.push({ type: 'image', source: { type: 'url', url: f.url } });
            }
            for (const raw of opts.files || []) {
                const f = stripDataPrefix(raw);
                if (f && f.data && /pdf/.test(f.mime || '')) content.push({ type: 'document', source: { type: 'base64', media_type: 'application/pdf', data: f.data } });
            }
            content.push({ type: 'text', text: String(m.content || '') + (opts.json ? JSON_HINT : '') });
            return { role: m.role, content };
        });
        const body = { model, max_tokens: opts.maxTokens || 16384, system, messages: msgs };
        if (opts.temperature != null) body.temperature = opts.temperature;
        if (opts.webSearch || opts.maps) {
            const tool = { type: 'web_search_20250305', name: 'web_search', max_uses: 8 };
            if (opts.location) tool.user_location = { type: 'approximate', country: opts.location.country || undefined, city: opts.location.city || undefined };
            body.tools = [tool];
        }
        const res = await fetch('https://api.anthropic.com/v1/messages', {
            method: 'POST',
            headers: {
                'x-api-key': apiKey,
                'anthropic-version': '2023-06-01',
                'anthropic-dangerous-direct-browser-access': 'true',
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(body),
            signal: opts.signal
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok || data.error) {
            if (res.status === 429) throw rateLimitError('Anthropic', res, 30);
            throw new Error('Anthropic error: ' + ((data.error && data.error.message) || 'HTTP ' + res.status));
        }
        const blocks = data.content || [];
        const text = blocks.filter(b => b.type === 'text').map(b => b.text || '').join('').trim();
        const sources = [];
        for (const b of blocks) {
            if (b.type === 'web_search_tool_result' && Array.isArray(b.content)) {
                for (const r of b.content) if (r.url) sources.push({ url: r.url, title: r.title || '' });
            }
            if (b.type === 'text' && Array.isArray(b.citations)) {
                for (const c of b.citations) if (c.url) sources.push({ url: c.url, title: c.title || '' });
            }
        }
        reportUsage(opts, 'anthropic', model, data.usage);
        if (!text) throw new Error('Anthropic returned an empty response');
        return { text, sources: dedupeSources(sources) };
    }

    async function openAICompatEx(providerId, opts) {
        const provider = PROVIDERS[providerId];
        const { apiKey, messages, system, accountId, proxy, appTitle } = opts;
        let model = opts.model;
        if (!apiKey) throw new Error(provider.name + ': apiKey is required.');
        if (providerId === 'openrouter' && (model === '__free_auto__' || model === '__cheapest__')) {
            model = FREE_CODING_MODELS_RANKED[0];
        }
        let base = PROVIDER_ENDPOINTS[providerId];
        if (providerId === 'gemini') base = GEMINI_COMPAT_ENDPOINT;
        if (typeof base === 'function') {
            if (!accountId) throw new Error(provider.name + ': accountId is required.');
            base = base(accountId.trim());
        }
        const ui = lastUserIndex(messages);
        const msgs = messages.map((m, i) => {
            const imgs = i === ui ? (opts.images || []) : [];
            const textPart = String(m.content || '') + (i === ui && opts.json && opts.webSearch ? JSON_HINT : '');
            if (!imgs.length) return { role: m.role, content: textPart };
            return {
                role: m.role,
                content: [
                    { type: 'text', text: textPart },
                    ...imgs.map(raw => {
                        const f = stripDataPrefix(raw);
                        const url = f.url || `data:${f.mime || 'image/jpeg'};base64,${f.data}`;
                        return { type: 'image_url', image_url: { url } };
                    })
                ]
            };
        });
        const headers = { 'Authorization': 'Bearer ' + apiKey, 'Content-Type': 'application/json' };
        if (providerId === 'openrouter') {
            headers['X-Title'] = appTitle || 'API Client';
            if (typeof location !== 'undefined') headers['HTTP-Referer'] = location.href;
        }
        const body = { model, messages: system ? [{ role: 'system', content: system }, ...msgs] : msgs };
        if (opts.temperature != null) body.temperature = opts.temperature;
        if (opts.maxTokens) body.max_tokens = opts.maxTokens;
        if (opts.json && !opts.webSearch) body.response_format = { type: 'json_object' };
        if (opts.webSearch && providerId === 'openrouter') body.plugins = [{ id: 'web', max_results: 8 }];
        const res = await fetch(proxied(base + '/chat/completions', proxy), {
            method: 'POST', headers, body: JSON.stringify(body), signal: opts.signal
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok || data.error) {
            if (res.status === 429) throw rateLimitError(provider.name, res, 60);
            // Some providers reject response_format; ask once more without it.
            if (body.response_format && res.status === 400) {
                return openAICompatEx(providerId, { ...opts, json: false, _jsonByPrompt: true, messages: messages.map((m, i) => i === ui ? { ...m, content: m.content + JSON_HINT } : m) });
            }
            const msg = (data.error && data.error.message) || (data.errors && data.errors[0] && data.errors[0].message) || `HTTP ${res.status}`;
            throw new Error(provider.name + ' error: ' + msg);
        }
        const msg = data.choices && data.choices[0] && data.choices[0].message;
        const text = String((msg && msg.content) || '').trim();
        const sources = [];
        for (const a of (msg && msg.annotations) || []) {
            if (a.type === 'url_citation' && a.url_citation) sources.push({ url: a.url_citation.url, title: a.url_citation.title || '' });
        }
        reportUsage(opts, providerId, model, data.usage);
        if (!text) throw new Error(provider.name + ' returned an empty response');
        return { text, sources: dedupeSources(sources) };
    }

    async function chatEx(providerId, opts) {
        const provider = PROVIDERS[providerId];
        if (!provider) throw new Error('Unknown provider id: "' + providerId + '".');
        if (!opts || !Array.isArray(opts.messages) || !opts.messages.length) {
            throw new Error('chatEx(providerId, opts): opts.messages must be a non-empty array.');
        }
        const callOpts = { ...opts, model: opts.model || provider.defaultModel };
        let out;
        if (providerId === 'gemini') out = await geminiEx(callOpts);
        else if (providerId === 'anthropic') out = await anthropicEx(callOpts);
        else out = await openAICompatEx(providerId, callOpts);
        const result = { text: out.text, sources: out.sources || [], searchQueries: out.searchQueries || [], provider: providerId, model: callOpts.model };
        if (opts.json) result.json = extractJSON(out.text);
        return result;
    }

    // ─── Image generation ───────────────────────────────────────────────────────
    async function generateImage(providerId, opts) {
        const { apiKey, prompt } = opts || {};
        if (!apiKey) throw new Error('generateImage: apiKey is required.');
        if (!prompt) throw new Error('generateImage: prompt is required.');
        const refs = (opts.images || []).map(stripDataPrefix).filter(f => f && f.data);
        if (providerId === 'gemini') {
            const model = opts.model || 'gemini-3.1-flash-image';
            const parts = [{ text: prompt }, ...refs.map(f => ({ inline_data: { mime_type: f.mime || 'image/png', data: f.data } }))];
            const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
                body: JSON.stringify({ contents: [{ role: 'user', parts }], generationConfig: { responseModalities: ['TEXT', 'IMAGE'] } }),
                signal: opts.signal
            });
            const data = await res.json().catch(() => ({}));
            if (data.error || !res.ok) {
                const e = data.error || {};
                const err = new Error('Gemini image error: ' + (e.message || 'HTTP ' + res.status));
                if (e.code === 429 || res.status === 429) err.rateLimited = true;
                throw err;
            }
            const out = [];
            for (const p of (data.candidates && data.candidates[0] && data.candidates[0].content && data.candidates[0].content.parts) || []) {
                const d = p.inline_data || p.inlineData;
                if (d && d.data) out.push({ mime: d.mime_type || d.mimeType || 'image/png', data: d.data });
            }
            if (!out.length) throw new Error('Gemini returned no image');
            return out;
        }
        if (providerId === 'openai') {
            const model = opts.model || 'gpt-image-1';
            const res = await fetch('https://api.openai.com/v1/images/generations', {
                method: 'POST',
                headers: { 'Authorization': 'Bearer ' + apiKey, 'Content-Type': 'application/json' },
                body: JSON.stringify({ model, prompt, size: opts.size || '1024x1024', n: 1 }),
                signal: opts.signal
            });
            const data = await res.json().catch(() => ({}));
            if (!res.ok || data.error) throw new Error('OpenAI image error: ' + ((data.error && data.error.message) || 'HTTP ' + res.status));
            return (data.data || []).map(d => ({ mime: 'image/png', data: d.b64_json })).filter(d => d.data);
        }
        if (providerId === 'openrouter') {
            const model = opts.model || 'google/gemini-3-pro-image';
            const content = [{ type: 'text', text: prompt }, ...refs.map(f => ({ type: 'image_url', image_url: { url: `data:${f.mime || 'image/png'};base64,${f.data}` } }))];
            const res = await fetch('https://openrouter.ai/api/v1/chat/completions', {
                method: 'POST',
                headers: { 'Authorization': 'Bearer ' + apiKey, 'Content-Type': 'application/json' },
                body: JSON.stringify({ model, messages: [{ role: 'user', content }], modalities: ['image', 'text'] }),
                signal: opts.signal
            });
            const data = await res.json().catch(() => ({}));
            if (!res.ok || data.error) throw new Error('OpenRouter image error: ' + ((data.error && data.error.message) || 'HTTP ' + res.status));
            const imgs = (data.choices && data.choices[0] && data.choices[0].message && data.choices[0].message.images) || [];
            return imgs.map(im => stripDataPrefix({ data: im.image_url && im.image_url.url })).filter(d => d && d.data);
        }
        throw new Error('generateImage: provider "' + providerId + '" is not supported (use gemini, openai or openrouter).');
    }

    // ─── Tasks: which model does which job ──────────────────────────────────────
    // `needs` lists what the job cannot do without; the settings screen uses it to
    // warn when a task is assigned a model that lacks it.
    const TASKS = {
        assistant:     { label: { he: 'עוזר הפרויקט', en: 'Project assistant' },            needs: ['chat'],            desc: 'Answers questions about the whole project.' },
        pro_search:    { label: { he: 'חיפוש אנשי מקצוע', en: 'Professional search' },      needs: ['web'],             desc: 'Searches Google Maps and directories, ranks and recommends.' },
        quote_reader:  { label: { he: 'קריאת הצעות מחיר', en: 'Quote reader' },             needs: ['vision', 'json'],  desc: 'Reads a photographed or PDF quote into line items.' },
        price_check:   { label: { he: 'בדיקת מחיר הוגן', en: 'Fair-price check' },          needs: ['web'],             desc: 'Compares prices with the local market.' },
        writer:        { label: { he: 'כתיבת הודעות ובקשות', en: 'Messages and requests' }, needs: ['chat'],            desc: 'Requests for quotes, WhatsApp messages, reports.' },
        translator:    { label: { he: 'תרגום', en: 'Translation' },                         needs: ['chat'],            desc: 'Greek, English and Hebrew.' },
        planner:       { label: { he: 'תזמון וסדר פעולות', en: 'Scheduling and order' },    needs: ['json'],            desc: 'Work order, durations, DIY guides.' },
        research:      { label: { he: 'היתרים, חנויות ומחקר', en: 'Permits, shops, research' }, needs: ['web'],          desc: 'Anything that needs fresh facts from the web.' },
        vision:        { label: { he: 'ניתוח תמונות', en: 'Image analysis' },               needs: ['vision'],          desc: 'Inspiration boards, room photos, defects.' },
        speech:        { label: { he: 'דיבור לטקסט', en: 'Speech to text' },                 needs: ['audio'],           desc: 'Voice notes to text (Gemini).' },
        image:         { label: { he: 'יצירת תמונות', en: 'Image generation' },             needs: ['image'], media: true, desc: 'Room "after" renders.' },
        workspace_text:  { label: { he: 'קנבסים: טקסט', en: 'Canvases: text' },             needs: ['chat'], openaiCompat: true, desc: 'CAD, PPT, Diagram and Canvas workspaces.' },
        workspace_image: { label: { he: 'קנבסים: תמונות', en: 'Canvases: images' },         needs: ['image'], openaiCompat: true, media: true, desc: 'Renders inside the workspaces.' }
    };

    /** What each provider can do, for matching tasks to providers. */
    const PROVIDER_CAPS = {
        gemini:     ['chat', 'json', 'vision', 'web', 'maps', 'audio', 'image'],
        anthropic:  ['chat', 'json', 'vision', 'web'],
        openrouter: ['chat', 'json', 'vision', 'web', 'image'],
        openai:     ['chat', 'json', 'vision', 'image'],
        groq:       ['chat', 'json', 'web'],
        mistral:    ['chat', 'json', 'vision'],
        github:     ['chat', 'json', 'vision'],
        cerebras:   ['chat', 'json'],
        cohere:     ['chat'],
        huggingface:['chat'],
        siliconflow:['chat'],
        zai:        ['chat', 'json'],
        nvidia:     ['chat'],
        alibaba:    ['chat', 'vision'],
        cloudflare: ['chat']
    };

    const DEFAULT_MODEL_FOR = {
        gemini:     { chat: 'gemini-3.7-flash', image: 'gemini-3.1-flash-image' },
        anthropic:  { chat: 'claude-sonnet-5-5' },
        openrouter: { chat: '__free_auto__', image: 'google/gemini-3-pro-image' },
        openai:     { chat: 'gpt-5.6-terra', image: 'gpt-image-1' },
        groq:       { chat: 'openai/gpt-oss-120b', web: 'groq/compound' }
    };

    // Backups on the same key, tried when the main model is busy ("high demand")
    // or retired. Without these, someone with a single Gemini key has no fallback.
    const SIBLING_MODELS = {
        gemini: { chat: ['gemini-3.6-flash', 'gemini-3.5-flash-lite', 'gemini-3.1-flash-lite'], image: ['gemini-3.1-flash-lite-image'] }
    };

    /** A first assignment for every task from whichever keys are present. */
    function defaultAssignments(keys) {
        const have = Object.keys(keys || {}).filter(k => keys[k]);
        const order = ['gemini', 'anthropic', 'openrouter', 'openai', 'groq', 'mistral', 'github', 'cerebras'];
        const assign = {};
        for (const [taskId, task] of Object.entries(TASKS)) {
            const need = task.media ? ['image'] : task.needs;
            const fits = order.filter(p => have.includes(p) && need.every(n => (PROVIDER_CAPS[p] || []).includes(n)));
            const pick = p => {
                const d = DEFAULT_MODEL_FOR[p] || {};
                const model = task.media ? d.image : (need.includes('web') && d.web) || d.chat || (PROVIDERS[p] && PROVIDERS[p].defaultModel);
                return { provider: p, model };
            };
            if (!fits.length) { assign[taskId] = null; continue; }
            const first = pick(fits[0]);
            const sib = ((SIBLING_MODELS[fits[0]] || {})[task.media ? 'image' : 'chat'] || [])
                .map(m => ({ provider: fits[0], model: m }));
            assign[taskId] = { ...first, fallback: [...sib.slice(0, 2), ...fits.slice(1, 3).map(pick)] };
        }
        return assign;
    }

    async function runTask(taskId, opts, settings) {
        const task = TASKS[taskId];
        if (!task) throw new Error('Unknown task "' + taskId + '".');
        const keys = (settings && settings.keys) || {};
        const assigned = (settings && settings.assign && settings.assign[taskId]) || defaultAssignments(keys)[taskId];
        if (!assigned) throw new Error('No model is assigned to "' + taskId + '" and no key can do it. Add an API key in Settings.');
        const chain = [assigned, ...(assigned.fallback || [])].filter(c => c && c.provider && keys[c.provider]);
        if (!chain.length) throw new Error('The model assigned to "' + taskId + '" has no API key. Add one in Settings.');
        const errors = [];
        for (const step of chain) {
            try {
                if (task.media) {
                    const images = await generateImage(step.provider, { ...opts, apiKey: keys[step.provider], model: step.model });
                    return { images, provider: step.provider, model: step.model, text: '', sources: [] };
                }
                const caps = PROVIDER_CAPS[step.provider] || [];
                const callOpts = {
                    ...opts,
                    apiKey: keys[step.provider],
                    model: step.model,
                    accountId: settings && settings.accountIds && settings.accountIds[step.provider],
                    maps: opts.maps && caps.includes('maps'),
                    webSearch: (opts.webSearch || (opts.maps && !caps.includes('maps'))) && caps.includes('web')
                };
                const result = await chatEx(step.provider, callOpts);
                if (errors.length) result.fellBackFrom = errors.map(e => e.provider);
                return result;
            } catch (err) {
                errors.push({ provider: step.provider, model: step.model, message: err.message, rateLimited: !!err.rateLimited });
                if (opts.signal && opts.signal.aborted) throw err;
            }
        }
        const err = new Error('Every model for "' + taskId + '" failed: ' + errors.map(e => `${e.provider}/${e.model}: ${e.message}`).join(' | '));
        err.attempts = errors;
        err.rateLimited = errors.every(e => e.rateLimited);
        throw err;
    }

    // ─── Export ─────────────────────────────────────────────────────────────────
    const API = {
        MODEL_TYPES,
        MEDIA_MODELS: listMediaModels(),
        PROVIDERS,
        PROVIDER_ENDPOINTS,
        PROVIDER_LOGOS,
        ANTHROPIC_COMPAT_ENDPOINT,
        GEMINI_COMPAT_ENDPOINT,
        chat,
        chatEx,
        generateImage,
        extractJSON,
        TASKS,
        PROVIDER_CAPS,
        defaultAssignments,
        runTask,
        listModels,
        listMediaModels,
        VERSION: '2.0.0'
    };

    if (typeof module !== 'undefined' && module.exports) module.exports = API; // CommonJS / Node
    global.API = API; // <script> tag in a browser
})(typeof window !== 'undefined' ? window : globalThis);
