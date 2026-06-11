import { getModelConfig } from "@/lib/model-config";
import { SettingsPage } from "@/features/settings/settings-page";

export const dynamic = "force-dynamic";

export default function SettingsRoute() {
  return <SettingsPage config={getModelConfig()} />;
}
