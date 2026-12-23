import Label from "@/components/form/Label";
import { PLANS, PLAN_KEYS, type Plan } from "@/lib/payments/plans";

/** Packs sur lesquels un code promo s'applique (au moins un). */
export default function PromoPlansField({ value, onChange, error }: { value: Plan[]; onChange: (plans: Plan[]) => void; error?: string }) {
  return (
    <fieldset>
      <legend>
        <Label>Packs concernes *</Label>
      </legend>
      <div className="flex flex-wrap gap-x-5 gap-y-2">
        {PLAN_KEYS.map((plan) => (
          <label key={plan} className="flex items-center gap-2 text-sm text-gray-700 dark:text-gray-300">
            <input
              type="checkbox"
              checked={value.includes(plan)}
              onChange={(e) => onChange(PLAN_KEYS.filter((key) => (key === plan ? e.target.checked : value.includes(key))))}
              className="h-4 w-4 rounded border-gray-300"
            />
            {PLANS[plan].name}
          </label>
        ))}
      </div>
      <p className={`mt-1.5 text-xs ${error ? "text-error-500" : "text-gray-500 dark:text-gray-400"}`}>{error || "Le code est refuse sur les packs non coches."}</p>
    </fieldset>
  );
}
