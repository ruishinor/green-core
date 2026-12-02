import { useEffect, useState } from "react";
import { storageEstimateSummary, type StorageEstimateSummary } from "./storage-estimate.ts";
import { t } from "./i18n.ts";

export function StorageStatus({ persistence, hasItems, exercise=false }: { persistence: string; hasItems: boolean; exercise?:boolean }) {
  const [estimate, setEstimate] = useState<StorageEstimateSummary | null | "checking">("checking");
  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const summary = navigator.storage?.estimate ? storageEstimateSummary(await navigator.storage.estimate()) : null;
        if (active) setEstimate(summary);
      } catch { if (active) setEstimate(null); }
    })();
    return () => { active = false; };
  }, []);
  return <>
    <p>{persistence === "persisted" ? t.storagePersisted :
      persistence === "best-effort" || persistence === "unsupported" ? t.storageBestEffort : t.storageUnknown}</p>
    <details className="storage-estimate"><summary>{t.storageDetails}</summary>
      <p>{estimate === "checking" ? t.storageEstimateChecking : estimate === null ?
      t.storageEstimateUnavailable : t.storageEstimate(estimate.usedMiB, estimate.quotaMiB)}</p>
    </details>
    {hasItems && <p>{exercise?t.exerciseStorageReminder:t.storageBackupReminder}</p>}
  </>;
}
