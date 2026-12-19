import { connection } from "next/server";

import { FormAlert } from "@/components/ui/form-alert";
import { cardClassName } from "@/components/ui/field";
import { hasKeysSecret } from "@/lib/ai/keys";
import { AI_FEATURES, type AiFeature } from "@/lib/ai/open";
import {
  getAiSettings,
  getN8nKey,
  getUsageThisMonth,
  listSavedKeys,
  listSharedRollNumbers,
} from "@/lib/dal/ai";

import { AiSettingsForm } from "./ai-settings-form";
import { N8nCard } from "./n8n-card";

export const instant = false;
// Testing three models can take up to a minute.
export const maxDuration = 120;

const usd = (value: number) =>
  `$${value.toFixed(value > 0 && value < 1 ? 4 : 2)}`;

export default async function AiSettingsPage() {
  await connection(); // "This month" depends on when the page is opened.
  const [settings, keys, usage, sharedRolls, n8nKey] = await Promise.all([
    getAiSettings(),
    listSavedKeys(),
    getUsageThisMonth(),
    listSharedRollNumbers(),
    getN8nKey(),
  ]);

  return (
    <div className="space-y-6">
      <p className="text-sm text-zinc-500">
        Choose which AI the school uses and where. With AI off, everything works
        by hand as before.
      </p>

      {hasKeysSecret() ? null : (
        <FormAlert error="The server has no AI_KEYS_SECRET yet, so API keys cannot be saved. Add it to the server settings (at least 32 random characters) and restart the app." />
      )}

      {settings.parentChat && sharedRolls.length > 0 ? (
        <FormAlert
          error={`Some students share a roll number, so their parents cannot get a code for the parent chat. Please give each student their own: ${sharedRolls.slice(0, 20).join(", ")}${sharedRolls.length > 20 ? " and others" : ""}.`}
        />
      ) : null}

      <AiSettingsForm settings={settings} savedKeys={keys} />

      <N8nCard
        lastFour={n8nKey?.last_four}
        lastUsed={
          n8nKey?.last_used_at
            ? new Date(n8nKey.last_used_at).toLocaleString("en-GB", {
                dateStyle: "medium",
                timeStyle: "short",
              })
            : undefined
        }
        site={process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000"}
      />

      <section className={cardClassName} aria-labelledby="ai-usage">
        <h2 id="ai-usage" className="text-base font-semibold">
          Use this month
        </h2>
        <p className="mt-2 text-2xl font-semibold">{usd(usage.cost)}</p>
        <p className="text-sm text-zinc-500">
          Estimated cost of {usage.requests} requests. Your provider&apos;s bill
          is the exact figure.
        </p>
        {usage.perFeature.length > 0 ? (
          <div className="mt-4 overflow-x-auto">
            <table className="min-w-full text-left text-sm">
              <thead className="border-b border-zinc-200 text-zinc-500 dark:border-zinc-800">
                <tr>
                  <th className="py-2 pr-4 font-medium">Used for</th>
                  <th className="py-2 pr-4 font-medium">Requests</th>
                  <th className="py-2 pr-4 font-medium">Tokens</th>
                  <th className="py-2 font-medium">Cost</th>
                </tr>
              </thead>
              <tbody>
                {usage.perFeature.map((row) => (
                  <tr
                    key={row.feature}
                    className="border-b border-zinc-100 dark:border-zinc-900"
                  >
                    <td className="py-2 pr-4">
                      {AI_FEATURES[row.feature as AiFeature] ?? row.feature}
                    </td>
                    <td className="py-2 pr-4">{row.requests}</td>
                    <td className="py-2 pr-4">{row.tokens.toLocaleString("en")}</td>
                    <td className="py-2">{usd(row.cost)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : null}
      </section>
    </div>
  );
}
