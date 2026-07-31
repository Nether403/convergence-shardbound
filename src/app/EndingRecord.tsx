import type { EndingRecap } from "../domain/ending-recap";

import "./ending-record.css";

export interface EndingRecordProps {
  recap: EndingRecap;
  onOpenDossier: () => void;
  onRestart: () => void;
  onReturnToTitle: () => void;
  onOpenSaveManager: () => void;
}

function displayId(value: string): string {
  const readable = value.replaceAll("-", " ");
  return readable.charAt(0).toUpperCase() + readable.slice(1);
}

function signedValue(value: number): string {
  return value > 0 ? `+${value}` : String(value);
}

export function EndingRecord({
  recap,
  onOpenDossier,
  onRestart,
  onReturnToTitle,
  onOpenSaveManager,
}: EndingRecordProps) {
  const attributes = [
    ["Force", recap.playerSummary.attributes.force],
    ["Finesse", recap.playerSummary.attributes.finesse],
    ["Insight", recap.playerSummary.attributes.insight],
    ["Spirit", recap.playerSummary.attributes.spirit],
  ] as const;

  return (
    <article className="ending-coda" aria-labelledby="ending-coda-title">
      <header className="ending-coda__masthead">
        <div className="ending-coda__folio" aria-label="Archive classification">
          <p>Final record</p>
          <span>{displayId(recap.ending)}</span>
          <span>{recap.imageId}</span>
        </div>
        <h2 id="ending-coda-title">{recap.title}</h2>
        <p className="ending-coda__subtitle">{recap.subtitle}</p>
        <p className="ending-coda__intro">{recap.intro}</p>
      </header>

      <div className="ending-coda__paired-records">
        <section className="ending-coda__section ending-coda__anchor" aria-labelledby="ending-anchor-heading">
          <header className="ending-coda__section-heading">
            <span aria-hidden="true">01</span>
            <h3 id="ending-anchor-heading">Anchor summary</h3>
          </header>
          <dl className="ending-coda__identity">
            <div><dt>Name</dt><dd>{recap.playerSummary.name}</dd></div>
            <div><dt>Pronouns</dt><dd>{recap.playerSummary.pronouns}</dd></div>
            <div><dt>Origin</dt><dd>{recap.playerSummary.origin}</dd></div>
            <div><dt>Role</dt><dd>{recap.playerSummary.role}</dd></div>
            <div><dt>Vitality</dt><dd>{recap.playerSummary.vitality}</dd></div>
          </dl>
          <dl className="ending-coda__attributes" aria-label="Final attributes">
            {attributes.map(([label, value]) => (
              <div key={label}><dt>{label}</dt><dd>{value}</dd></div>
            ))}
          </dl>
        </section>

        <section className="ending-coda__section ending-coda__strain" aria-labelledby="ending-strain-heading">
          <header className="ending-coda__section-heading">
            <span aria-hidden="true">02</span>
            <h3 id="ending-strain-heading">Strain</h3>
          </header>
          <div className="ending-coda__strain-reading">
            <strong>{recap.finalStrain.value}</strong>
            <div>
              <span>{recap.finalStrain.label}</span>
              <p>{recap.finalStrain.summary}</p>
            </div>
          </div>
        </section>
      </div>

      <section className="ending-coda__section" aria-labelledby="ending-regions-heading">
        <header className="ending-coda__section-heading">
          <span aria-hidden="true">03</span>
          <h3 id="ending-regions-heading">Regional dispositions</h3>
        </header>
        {recap.regionRecaps.length > 0 ? (
          <div className="ending-coda__region-grid">
            {recap.regionRecaps.map((region, index) => {
              const headingId = `ending-region-${region.id}`;
              return (
                <article className="ending-coda__region" key={region.id} aria-labelledby={headingId}>
                  <header>
                    <span>{String(index + 1).padStart(2, "0")}</span>
                    <p>{region.status}</p>
                  </header>
                  <h4 id={headingId}>{region.title}</h4>
                  <p className="ending-coda__outcome">{region.outcome}</p>
                  {region.details.length > 0 ? (
                    <ul>
                      {region.details.map((detail) => <li key={detail}>{detail}</li>)}
                    </ul>
                  ) : (
                    <p className="ending-coda__empty">No further regional details recorded.</p>
                  )}
                </article>
              );
            })}
          </div>
        ) : (
          <p className="ending-coda__empty">No regional outcomes entered in the final record.</p>
        )}
      </section>

      <section className="ending-coda__section" aria-labelledby="ending-companions-heading">
        <header className="ending-coda__section-heading">
          <span aria-hidden="true">04</span>
          <h3 id="ending-companions-heading">Companion accounts</h3>
        </header>
        {recap.companionRecaps.length > 0 ? (
          <div className="ending-coda__companion-list">
            {recap.companionRecaps.map((companion, index) => {
              const headingId = `ending-companion-${companion.id}`;
              return (
                <article className="ending-coda__companion" key={companion.id} aria-labelledby={headingId}>
                  <span className="ending-coda__index" aria-hidden="true">C-{String(index + 1).padStart(2, "0")}</span>
                  <div>
                    <h4 id={headingId}>{companion.name}</h4>
                    <p>{companion.arc}</p>
                    <p>{companion.summary}</p>
                  </div>
                  <dl>
                    <div><dt>Standing</dt><dd>{companion.standing}</dd></div>
                    <div><dt>Loyalty</dt><dd>{companion.loyalty}</dd></div>
                  </dl>
                </article>
              );
            })}
          </div>
        ) : (
          <p className="ending-coda__empty">No companion accounts entered in the final record.</p>
        )}
      </section>

      <section className="ending-coda__section" aria-labelledby="ending-factions-heading">
        <header className="ending-coda__section-heading">
          <span aria-hidden="true">05</span>
          <h3 id="ending-factions-heading">Faction ledger</h3>
        </header>
        {recap.factionStandings.length > 0 ? (
          <ol className="ending-coda__factions">
            {recap.factionStandings.map((faction) => (
              <li key={faction.id} aria-label={faction.name}>
                <strong>{faction.name}</strong>
                <span>{faction.standing}</span>
                <b>{signedValue(faction.value)}</b>
                <p>{faction.summary}</p>
              </li>
            ))}
          </ol>
        ) : (
          <p className="ending-coda__empty">No faction standings entered in the final record.</p>
        )}
      </section>

      <section className="ending-coda__section" aria-labelledby="ending-encounters-heading">
        <header className="ending-coda__section-heading">
          <span aria-hidden="true">06</span>
          <h3 id="ending-encounters-heading">Encounter record</h3>
        </header>
        <dl className="ending-coda__counts">
          <div><dt>Total</dt><dd>{recap.encounterHistory.counts.total}</dd></div>
          <div><dt>Guard broken</dt><dd>{recap.encounterHistory.counts.guardWins}</dd></div>
          <div><dt>Resolved</dt><dd>{recap.encounterHistory.counts.resolveWins}</dd></div>
          <div><dt>Defeats</dt><dd>{recap.encounterHistory.counts.defeats}</dd></div>
        </dl>
        {recap.encounterHistory.entries.length > 0 ? (
          <ol className="ending-coda__encounters">
            {recap.encounterHistory.entries.map((entry, index) => (
              <li key={entry.id}>
                <span aria-hidden="true">{String(index + 1).padStart(2, "0")}</span>
                <div>
                  <h4>{entry.name}</h4>
                  <p>{entry.summary}</p>
                </div>
                <strong>{entry.outcomeLabel}</strong>
              </li>
            ))}
          </ol>
        ) : (
          <p className="ending-coda__empty">No encounters entered in the final record.</p>
        )}
      </section>

      <div className="ending-coda__closing-ledgers">
        <section className="ending-coda__section" aria-labelledby="ending-promises-heading">
          <header className="ending-coda__section-heading">
            <span aria-hidden="true">07</span>
            <h3 id="ending-promises-heading">Outstanding promises</h3>
          </header>
          {recap.outstandingPromises.length > 0 ? (
            <ul className="ending-coda__promises">
              {recap.outstandingPromises.map((promise) => <li key={promise.id}>{promise.label}</li>)}
            </ul>
          ) : (
            <p className="ending-coda__empty">No outstanding promises.</p>
          )}
        </section>

        <section className="ending-coda__section" aria-labelledby="ending-decisions-heading">
          <header className="ending-coda__section-heading">
            <span aria-hidden="true">08</span>
            <h3 id="ending-decisions-heading">Major decisions</h3>
          </header>
          {recap.majorDecisions.length > 0 ? (
            <ol className="ending-coda__decisions">
              {recap.majorDecisions.map((decision) => <li key={decision}>{decision}</li>)}
            </ol>
          ) : (
            <p className="ending-coda__empty">No major decisions entered in the final record.</p>
          )}
        </section>
      </div>

      <blockquote className="ending-coda__closing">
        <p>{recap.closing}</p>
        <footer>Record closed / consequence remains</footer>
      </blockquote>

      <nav className="ending-coda__actions" aria-label="Final record actions">
        <button type="button" onClick={onOpenDossier}>Review Anchor dossier</button>
        <button type="button" onClick={onRestart}>Begin a new Anchor</button>
        <button type="button" onClick={onOpenSaveManager}>Open save manager</button>
        <button type="button" onClick={onReturnToTitle}>Return to title</button>
      </nav>
    </article>
  );
}
