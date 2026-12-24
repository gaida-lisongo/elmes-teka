"use client";

import { useId } from "react";
import { RDC_PROVINCES, localitiesOf } from "@/lib/geo/rdc";

/**
 * Province puis commune / ville / territoire (référentiel RDC, src/lib/geo/rdc.ts).
 * Changer de province vide le lieu choisi. Partagé par le formulaire d'événement (admin)
 * et le formulaire public de demande d'invitation.
 */
export default function LocalitySelect({
  province,
  locality,
  onProvince,
  onLocality,
  selectClass,
  labelClass = "mb-1.5 block text-sm font-medium text-gray-700 dark:text-gray-400",
  provinceLabel = "Province *",
  localityLabel = "Commune, ville ou territoire *",
  error,
  disabledLocality = false,
}: {
  province: string;
  locality: string;
  onProvince: (value: string) => void;
  onLocality: (value: string) => void;
  selectClass: string;
  labelClass?: string;
  provinceLabel?: string;
  localityLabel?: string;
  error?: string;
  /** Webinaire : seule la province est demandée. */
  disabledLocality?: boolean;
}) {
  const id = useId();
  const options = localitiesOf(province);
  const groups = [...new Set(options.map((o) => o.group))];

  return (
    <div className={disabledLocality ? "" : "grid gap-4 sm:grid-cols-2"}>
      <div>
        <label htmlFor={`${id}-province`} className={labelClass}>{provinceLabel}</label>
        <select
          id={`${id}-province`}
          className={selectClass}
          value={province}
          onChange={(e) => {
            onProvince(e.target.value);
            onLocality("");
          }}
        >
          <option value="">Choisir…</option>
          {RDC_PROVINCES.map((p) => (
            <option key={p.name} value={p.name}>
              {p.name}
            </option>
          ))}
        </select>
      </div>
      {!disabledLocality && (
        <div>
          <label htmlFor={`${id}-lieu`} className={labelClass}>{localityLabel}</label>
          <select id={`${id}-lieu`} className={selectClass} value={locality} onChange={(e) => onLocality(e.target.value)} disabled={!province}>
            <option value="">{province ? "Choisir…" : "Choisissez d'abord la province"}</option>
            {groups.map((g) => (
              <optgroup key={g} label={g}>
                {options
                  .filter((o) => o.group === g)
                  .map((o) => (
                    <option key={o.value} value={o.value}>
                      {o.label}
                    </option>
                  ))}
              </optgroup>
            ))}
          </select>
          {error && <p className="mt-1.5 text-xs text-error-500">{error}</p>}
        </div>
      )}
    </div>
  );
}
