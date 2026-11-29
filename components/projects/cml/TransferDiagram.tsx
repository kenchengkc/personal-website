import { useState } from "react";
import styles from "./transfer-diagram.module.css";

function Lock({ locked }: { locked: boolean }) {
  return <svg className={styles.lock} data-locked={locked} viewBox="0 0 16 16" aria-hidden="true">
    <path className={styles.shackle} d="M5 7.5V5a3 3 0 0 1 6 0v2.5" />
    <rect x="3" y="7.5" width="10" height="7" rx="1.6" />
  </svg>;
}

function Link() {
  return <svg className={styles.link} viewBox="0 0 24 8" preserveAspectRatio="none" aria-hidden="true">
    <path d="M0 4H22M18.5 1 22 4l-3.5 3" />
  </svg>;
}

export function TransferDiagram({ model, running }: { model: "Llama" | "Qwen"; running: boolean }) {
  const [entering] = useState(running);
  const source = model === "Llama";
  const layers = source ? 32 : 36;

  return <div className={styles.transfer} data-entering={entering}>
    <div className={styles.flow} aria-hidden="true">
      <div className={styles.node}>
        <span key={model} className={styles.name}>{model}</span>
        <span className={styles.meta}>{layers} layers</span>
      </div>
      <Link />
      <div className={styles.node} data-trains="true">
        <span key={model} className={styles.name}>{model} adapter</span>
        <span className={styles.meta}><Lock locked={false} />trains</span>
      </div>
      <Link />
      <div className={styles.node} data-trains={source}>
        <span className={styles.name}>Shared classifier</span>
        <span className={styles.meta}><Lock locked={!source} /><span key={String(source)} className={styles.state}>{source ? "trains" : "frozen"}</span></span>
      </div>
      <Link />
      <span className={styles.output}>score</span>
    </div>
    <table className={styles.config} aria-label={source ? "Proposed Llama training configuration" : "Proposed Qwen transfer configuration"}>
      <thead>
        <tr>
          <th scope="col">Parameter</th>
          <th scope="col">{model} <span className={styles.role}>· {source ? "source" : "target"}</span></th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <th scope="row">Layer compression</th>
          <td><abbr title="Principal component analysis">PCA</abbr> × {layers} layers</td>
        </tr>
        <tr>
          <th scope="row">Train {model} adapter</th>
          <td><code className={styles.trainable}>True</code></td>
        </tr>
        <tr>
          <th scope="row">Train shared classifier</th>
          <td><code key={model} className={`${styles.changed} ${source ? styles.trainable : styles.fixed}`}>{source ? "True" : "False"}</code></td>
        </tr>
        <tr>
          <th scope="row">Evaluate on</th>
          <td>New scenarios</td>
        </tr>
      </tbody>
    </table>
  </div>;
}
