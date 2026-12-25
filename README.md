# Can it wait?

A one-page, unofficial sketch inspired by [slugllm.com](https://www.slugllm.com/) (YC W27).

Slug runs AI models for less if you can wait about 5 to 20 minutes. So which of a team's jobs can actually wait? Give
each one some time, and it sorts itself into **Can wait** or **Needs it now**.

> Unofficial sketch on sample data. Not made by or affiliated with Slug.

## What to try

1. Let the slug crawl, or drag it. Each waiting job is ticked off when its model's published wait has passed.
2. Drag **PR review comments** from 5 minutes to 10. It moves up, and the total goes from $1,209.60 to $1,153.80.
3. Give **Launch clips** 20 minutes. The total drops to $1,003.80.
4. Try to slow down **Support chat replies**. It goes straight back: "Someone is waiting on this one."
5. Add a job of your own, then copy the plan as plain text.

## The math

```
fits         = no one is watching for it, and the time it has >= the model's published wait
cost if fits = spend today x (100% - the model's published discount)
```

| Sample job | Model | Wait | Has | Today | With Slug |
| --- | --- | --- | --- | --- | --- |
| Article audio | Qwen3-TTS 1.7B | ~5 min | 15 min | $120.00 | $60.00 |
| Overnight ticket tagging | DeepSeek V4.1 Flash | ~10 min | 30+ min | $240.00 | $91.20 |
| Release evals | DeepSeek V4.1 Flash | ~10 min | 30+ min | $180.00 | $68.40 |
| Product photo clean-up | Qwen Image Edit 2511 | ~15 min | 25 min | $300.00 | $30.00 |
| PR review comments | DeepSeek V4.1 Flash | ~10 min | 5 min | $90.00 | $90.00 |
| Launch clips | MiniMax H3 | ~20 min | 15 min | $300.00 | $300.00 |
| Support chat replies | DeepSeek V4.1 Flash | ~10 min | live | $420.00 | $420.00 |
| Search answers | DeepSeek V4.1 Flash | ~10 min | live | $150.00 | $150.00 |
| **Total** | | | | **$1,800.00** | **$1,209.60** |

Money is kept in whole cents and rounded once per job.

## What comes from slugllm.com, and what doesn't

- **From Slug** (read 25 Dec 2026): all six models, their waits, prices and discounts, the providers they are compared
  with, the API and credit details in the plan, and the idea of a slug. The colors and typefaces follow the site.
- **Made up for this sketch**: the team, its jobs, how long each can wait, and what each costs.
- **Drawn from scratch**: the ASCII slug. `src/slug.ts` draws it from a curve, with a ripple that runs from tail to head.

Worth knowing: waits are approximate and apply to each request. For text, ~10 min is the time to first token, and the
answer then arrives at 10+ tokens a second. Discounts are against the provider prices Slug lists, so a team paying a
different price today would save a different amount.

## Run it

```
npm install
npm run dev
npm test
npm run build
```

`dist/` uses relative paths, so it works from any folder on a static host, GitHub Pages included.

Built by Wali Ahed Hussain · [wali.codes](https://wali.codes)
