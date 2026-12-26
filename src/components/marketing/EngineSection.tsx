"use client";

// The Removal Test as a switchboard. Every Sarvam product is a switch; turn
// one off and the card loses what that product did.

import { useState } from "react";
import { HOLDERS, PRODUCTS, rawCapture } from "./content";
import { SCRIPT_FAMILY } from "./fonts";

const HOLDER = HOLDERS[1];

export default function EngineSection() {
  const [off, setOff] = useState<ReadonlySet<string>>(new Set());
  const isOn = (id: string) => !off.has(id);
  const toggle = (id: string) =>
    setOff((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const allOff = off.size === PRODUCTS.length;
  const heard = isOn("saaras") || isOn("docai");
  const raw = rawCapture(isOn("saaras"), isOn("docai"));
  const lost = PRODUCTS.filter((p) => off.has(p.id));

  return (
    <section id="engine" className="pm-engine" aria-labelledby="pm-engine-title">
      <div className="pm-engine-head">
        <h2 id="pm-engine-title">Eleven Sarvam products, each doing one job</h2>
        <p>
          Switch any of them off and see what the card loses. Switch all of them off and you are
          left with a layout and a QR.
        </p>
        <button
          type="button"
          className="pm-btn pm-btn-quiet pm-btn-small"
          onClick={() => setOff(allOff ? new Set() : new Set(PRODUCTS.map((p) => p.id)))}
        >
          {allOff ? "Switch everything back on" : "Switch everything off"}
        </button>
      </div>

      <div className="pm-board">
        {(["core", "addon"] as const).map((group) => (
          <fieldset key={group}>
            <legend>{group === "core" ? "Core six" : "Add-on five"}</legend>
            {PRODUCTS.filter((p) => p.group === group).map((p) => (
              <button
                key={p.id}
                type="button"
                role="switch"
                aria-checked={isOn(p.id)}
                className="pm-switch"
                onClick={() => toggle(p.id)}
              >
                <span className="pm-switch-track" aria-hidden="true">
                  <span className="pm-switch-thumb" />
                </span>
                <span className="pm-switch-name">{p.name}</span>
                <span className="pm-switch-does">{isOn(p.id) ? p.does : p.without}</span>
              </button>
            ))}
          </fieldset>
        ))}
      </div>

      <div className="pm-result" aria-live="polite">
        <div className={allOff ? "pm-mini pm-mini-bare" : "pm-mini"}>
          <div className="pm-mini-head">Hack Sangam 2026</div>
          {heard && isOn("105b") ? (
            <>
              {isOn("mayura") ? (
                <div className="pm-mini-native" lang="ta" style={{ fontFamily: SCRIPT_FAMILY.ta }}>
                  {HOLDER.nameNative}
                </div>
              ) : null}
              <div className="pm-mini-name">{isOn("saaras") ? HOLDER.nameEn : "Tamilselvi Murugan"}</div>
              <div className="pm-mini-field">{HOLDER.college}</div>
            </>
          ) : raw ? (
            <div className={isOn("saaras") ? "pm-mini-raw" : "pm-mini-raw pm-mini-letter"}>{raw}</div>
          ) : (
            <div className="pm-mini-empty">Nothing captured. Name typed by hand.</div>
          )}
          <div className="pm-mini-foot">
            <span className="pm-mini-qr" aria-hidden="true" />
            <span>
              {isOn("prism") ? "Checked against the letter" : "Not checked"}
              <br />
              {isOn("bulbul") ? "Read back aloud" : "Never read back"}
            </span>
          </div>
        </div>
        <div className="pm-losses">
          {lost.length === 0 ? (
            <p>Everything is on. This is the card a participant gets.</p>
          ) : allOff ? (
            <p>
              Without Sarvam nothing hears, reads, structures, transliterates, checks or speaks.
              A static card layout and a QR code remain.
            </p>
          ) : (
            <ul>
              {lost.map((p) => (
                <li key={p.id}>
                  <b>{p.name} off.</b> {p.without}
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </section>
  );
}
