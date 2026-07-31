import {
  useEffect,
  useRef,
  type KeyboardEvent as ReactKeyboardEvent,
  type ReactNode,
} from "react";

import type { Dossier } from "../domain/dossier";
import "./dossier-overlay.css";

interface DossierOverlayProps {
  dossier: Dossier;
  returnFocusTo: HTMLElement | null;
  onClose: () => void;
}

const FOCUSABLE_SELECTOR = [
  "a[href]",
  "button:not(:disabled)",
  "input:not(:disabled)",
  "select:not(:disabled)",
  "textarea:not(:disabled)",
  "[tabindex]:not([tabindex='-1'])",
].join(",");

function EmptyRecord({ children }: { children: ReactNode }) {
  return <p className="dossier-empty">{children}</p>;
}

export function DossierOverlay({ dossier, returnFocusTo, onClose }: DossierOverlayProps) {
  const dialogRef = useRef<HTMLElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    closeRef.current?.focus();
    return () => returnFocusTo?.focus();
  }, [returnFocusTo]);

  useEffect(() => {
    function closeOnEscape(event: KeyboardEvent): void {
      if (event.key !== "Escape") return;
      event.preventDefault();
      onClose();
    }

    document.addEventListener("keydown", closeOnEscape);
    return () => document.removeEventListener("keydown", closeOnEscape);
  }, [onClose]);

  function trapFocus(event: ReactKeyboardEvent<HTMLElement>): void {
    if (event.key !== "Tab") return;
    const focusable = [...(dialogRef.current?.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR) ?? [])];
    if (focusable.length === 0) {
      event.preventDefault();
      dialogRef.current?.focus();
      return;
    }

    const first = focusable[0];
    const last = focusable.at(-1);
    if (!first || !last) return;
    if (event.shiftKey && (document.activeElement === first || !dialogRef.current?.contains(document.activeElement))) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && (document.activeElement === last || !dialogRef.current?.contains(document.activeElement))) {
      event.preventDefault();
      first.focus();
    }
  }

  const { identity } = dossier;

  return (
    <div className="dossier-overlay">
      <section
        className="dossier-sheet"
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="dossier-title"
        tabIndex={-1}
        onKeyDown={trapFocus}
      >
        <header className="dossier-masthead">
          <div>
            <p className="dossier-kicker">Convergence archive / living field copy</p>
            <h2 id="dossier-title">Anchor dossier</h2>
          </div>
          <button ref={closeRef} className="dossier-close" type="button" onClick={onClose}>
            Close dossier <span aria-hidden="true">X</span>
          </button>
        </header>

        <div className="dossier-folio">
          <aside className="dossier-sidebar" aria-label="Anchor identity and attributes">
            <section className="dossier-identity" aria-labelledby="dossier-identity-title">
              <div className="dossier-portrait-frame">
                <img
                  src={`/assets/images/${identity.portraitId}.webp`}
                  alt={`${identity.name}, ${identity.origin} origin portrait`}
                />
                <span aria-hidden="true">ORIGIN / {identity.originId.toUpperCase()}</span>
              </div>
              <p className="dossier-section-number">File 00 / identity</p>
              <h3 id="dossier-identity-title">{identity.name}</h3>
              <p className="dossier-byline">{identity.pronouns} / {identity.origin} / {identity.role}</p>
            </section>

            <section className="dossier-section dossier-attributes" aria-labelledby="dossier-attributes-title">
              <h3 id="dossier-attributes-title">Anchor attributes</h3>
              <dl>
                {dossier.attributes.map((attribute) => (
                  <div key={attribute.id}>
                    <dt>{attribute.name}</dt>
                    <dd>
                      <strong>{String(attribute.value).padStart(2, "0")}</strong>
                      <span>{attribute.description}</span>
                    </dd>
                  </div>
                ))}
              </dl>
            </section>

            <section className="dossier-section dossier-tags" aria-labelledby="dossier-tags-title">
              <h3 id="dossier-tags-title">Filed capabilities</h3>
              {dossier.tags.length > 0 ? (
                <ul>
                  {dossier.tags.map((tag) => <li key={tag.id}>{tag.label}</li>)}
                </ul>
              ) : <EmptyRecord>No tags entered into the record.</EmptyRecord>}
            </section>
          </aside>

          <article className="dossier-record">
            <section className="dossier-section dossier-companions" aria-labelledby="dossier-companions-title">
              <div className="dossier-section-heading">
                <p className="dossier-section-number">File 01 / attached witnesses</p>
                <h3 id="dossier-companions-title">Companion records</h3>
              </div>
              {dossier.companions.length > 0 ? (
                <ol>
                  {dossier.companions.map((companion, index) => (
                    <li key={companion.id}>
                      <span className="dossier-companion-index" aria-hidden="true">
                        {String(index + 1).padStart(2, "0")}
                      </span>
                      <img src={`/assets/images/${companion.portraitId}.webp`} alt={`${companion.name} portrait`} />
                      <div className="dossier-companion-copy">
                        <h4>{companion.name}</h4>
                        <p>{companion.arcNote}</p>
                      </div>
                      <dl className="dossier-companion-status">
                        <div><dt>Loyalty</dt><dd>{companion.loyalty}</dd></div>
                        <div><dt>Standing</dt><dd>Standing: {companion.state}</dd></div>
                        <div>
                          <dt>Arc</dt>
                          <dd>{companion.interludeCompleted ? "Interlude complete" : "Interlude pending"}</dd>
                        </div>
                      </dl>
                    </li>
                  ))}
                </ol>
              ) : <EmptyRecord>No companions attached to this record.</EmptyRecord>}
            </section>

            <div className="dossier-columns">
              <div>
                <section className="dossier-section dossier-ledger" aria-labelledby="dossier-factions-title">
                  <p className="dossier-section-number">File 02 / political index</p>
                  <h3 id="dossier-factions-title">Faction standings</h3>
                  {dossier.factions.length > 0 ? (
                    <dl>
                      {dossier.factions.map((faction) => (
                        <div key={faction.id}>
                          <dt>{faction.name}</dt>
                          <dd>
                            <strong>Standing: {faction.standing} / reputation {faction.reputation}</strong>
                            <span>{faction.philosophy}</span>
                          </dd>
                        </div>
                      ))}
                    </dl>
                  ) : <EmptyRecord>No faction standing has been recorded.</EmptyRecord>}
                </section>

                <section className="dossier-section dossier-regions" aria-labelledby="dossier-regions-title">
                  <p className="dossier-section-number">File 03 / collision routes</p>
                  <h3 id="dossier-regions-title">Region records</h3>
                  <ol>
                    {dossier.regions.map((region) => (
                      <li key={region.id} data-complete={region.completed}>
                        <div>
                          <h4>{region.name}</h4>
                          <strong>{region.completed ? "Record complete" : "Record incomplete"}</strong>
                        </div>
                        <p>{region.outcome}</p>
                      </li>
                    ))}
                  </ol>
                </section>

                <section className="dossier-section dossier-outcomes" aria-labelledby="dossier-outcomes-title">
                  <p className="dossier-section-number">File 04 / confrontation log</p>
                  <h3 id="dossier-outcomes-title">Encounter outcomes</h3>
                  {dossier.encounterOutcomes.length > 0 ? (
                    <ul>
                      {dossier.encounterOutcomes.map((encounter) => (
                        <li key={encounter.id}>
                          <span>{encounter.name}</span>
                          <strong>{encounter.label}</strong>
                        </li>
                      ))}
                    </ul>
                  ) : <EmptyRecord>No confrontations resolved.</EmptyRecord>}
                </section>
              </div>

              <div>
                <section className="dossier-section dossier-finales" aria-labelledby="dossier-finales-title">
                  <p className="dossier-section-number">File 05 / terminal patterns</p>
                  <h3 id="dossier-finales-title">Finale eligibility</h3>
                  <ol>
                    {dossier.finaleEligibility.map((finale) => (
                      <li key={finale.id} data-unlocked={finale.unlocked}>
                        <div>
                          <h4>{finale.name}</h4>
                          <strong>{finale.unlocked ? "Ending unlocked" : "Ending locked"}</strong>
                        </div>
                        {!finale.unlocked && (
                          <div className="dossier-requirements">
                            <p>Unmet requirements</p>
                            <ul>
                              {finale.unmetRequirements.map((requirement) => (
                                <li key={requirement}>{requirement}</li>
                              ))}
                            </ul>
                          </div>
                        )}
                      </li>
                    ))}
                  </ol>
                </section>

                <section className="dossier-section dossier-notes" aria-labelledby="dossier-knowledge-title">
                  <p className="dossier-section-number">File 06 / recovered truths</p>
                  <h3 id="dossier-knowledge-title">Knowledge</h3>
                  {dossier.knowledge.length > 0 ? (
                    <ul>
                      {dossier.knowledge.map((item) => (
                        <li key={item.id}><strong>{item.label}</strong><p>{item.description}</p></li>
                      ))}
                    </ul>
                  ) : <EmptyRecord>No recovered knowledge entered.</EmptyRecord>}
                </section>

                <section className="dossier-section dossier-notes dossier-promises" aria-labelledby="dossier-promises-title">
                  <p className="dossier-section-number">File 07 / obligations</p>
                  <h3 id="dossier-promises-title">Outstanding promises</h3>
                  {dossier.promises.length > 0 ? (
                    <ul>
                      {dossier.promises.map((promise) => (
                        <li key={promise.id}>
                          <strong>{promise.label}</strong>
                          <span>Status: outstanding</span>
                          <p>{promise.description}</p>
                        </li>
                      ))}
                    </ul>
                  ) : <EmptyRecord>No outstanding promises.</EmptyRecord>}
                </section>
              </div>
            </div>
          </article>
        </div>

        <footer className="dossier-footer">
          <span>Axis archive / Anchor copy</span>
          <span>Contradictions retained</span>
        </footer>
      </section>
    </div>
  );
}
