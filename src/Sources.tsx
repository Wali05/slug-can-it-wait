import { MODELS, modelUrl, READ_ON, SITE } from './models.ts'

export function Sources() {
  return (
    <section className="band sources" aria-labelledby="sources">
      <div>
        <h2 id="sources">Where the numbers come from</h2>
        <p className="lede">
          The waits, prices and discounts are the ones Slug publishes on <a href={SITE}>slugllm.com</a>, read {READ_ON}.
          The sample team, its jobs and its spend are made up.
        </p>
      </div>
      <div>
        <table>
          <thead>
            <tr>
              <th scope="col">Model</th>
              <th scope="col">Wait</th>
              <th scope="col">Price</th>
              <th scope="col">Less</th>
            </tr>
          </thead>
          <tbody>
            {MODELS.map((m) => (
              <tr key={m.id}>
                <th scope="row">
                  <a href={modelUrl(m)}>{m.name}</a>
                  <small>
                    {m.kind}, {m.unit}
                  </small>
                </th>
                <td>~{m.waitMin} min</td>
                <td>
                  {m.slugPrice}
                  <small>
                    {m.comparePrice} at {m.compareWith}
                  </small>
                </td>
                <td>{m.savingPct}%</td>
              </tr>
            ))}
          </tbody>
        </table>
        <ul className="notes">
          <li>Waits are approximate. Slug writes each one with a ~.</li>
          <li>The wait is per request. An agent that makes one call after another waits for each of them.</li>
          <li>
            For text, ~10 min is the time to first token. The answer then arrives at 10+ tokens a second, so 600 tokens
            take up to a minute more.
          </li>
          <li>
            Each discount is against the provider price shown in the table. If you use another model or pay a different
            price today, you’ll save a different amount.
          </li>
          <li>
            Slug’s own <a href={`${SITE}#wait`}>wait slider</a> goes model by model. This page goes job by job.
          </li>
        </ul>
      </div>
    </section>
  )
}
