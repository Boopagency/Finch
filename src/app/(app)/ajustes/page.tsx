import { PageHeader } from "@/components/ui/page-header";
import { serverEnv } from "@/lib/env";
import { createClient, requireViewer } from "@/lib/supabase/server";
import { isFuture } from "@/lib/time";
import { CoupleSection } from "./couple-section";
import { LogoutButton } from "./logout-button";
import { NewUserForm, PasswordForm, ProfileForm, QuietForm } from "./forms";
import { getFaces } from "@/features/core/server/faces";
import { headers } from "next/headers";
import { ClaudeSection } from "./claude-section";
import { NotifyPrefs } from "./notify-prefs";
import { AvatarEditor, CoverEditor } from "./photos";
import { PushManager } from "./push-manager";

export const metadata = { title: "Ajustes" };

function Section({ id, title, children }: { id: string; title: string; children: React.ReactNode }) {
  return (
    <section id={id} aria-labelledby={`${id}-t`} className="flex scroll-mt-6 flex-col gap-4 rounded-[24px] bg-surface p-5">
      <h2 id={`${id}-t`} className="font-display text-[22px] font-bold tracking-tight">
        {title}
      </h2>
      {children}
    </section>
  );
}

export default async function SettingsPage() {
  const viewer = await requireViewer();
  const supabase = await createClient();
  const [{ data: settings }, { data: shared }, { data: devices }, { data: prefs }] = await Promise.all([
    supabase.from("user_settings").select("quiet_start, quiet_end, water_reminders").eq("user_id", viewer.id).single(),
    supabase
      .from("workspaces")
      .select("id, name, workspace_members(user_id, role, profiles(display_name)), invitations(id, invited_email, expires_at, accepted_at, revoked_at)")
      .eq("kind", "shared")
      .limit(1)
      .maybeSingle(),
    supabase
      .from("push_subscriptions")
      .select("id, device_label, created_at, last_success_at")
      .is("revoked_at", null)
      .order("created_at", { ascending: false }),
    supabase.from("notification_preferences").select("category, enabled").eq("user_id", viewer.id),
  ]);
  const [faces, { data: grants, error: mcpOff }] = await Promise.all([getFaces(viewer), supabase.rpc("mcp_my_grants")]);
  const h = await headers();
  const appUrl = `${h.get("x-forwarded-proto") ?? "https"}://${h.get("x-forwarded-host") ?? h.get("host")}`;
  const notify: Record<string, boolean> = { water: settings?.water_reminders ?? true };
  for (const p of prefs ?? []) notify[p.category] = p.enabled;

  const space = shared && {
    id: shared.id,
    name: shared.name,
    members: shared.workspace_members.map((m) => ({
      id: m.user_id,
      name: (m.profiles as { display_name: string } | null)?.display_name ?? "",
      me: m.user_id === viewer.id,
    })),
    pending: shared.invitations
      .filter((i) => !i.accepted_at && !i.revoked_at && isFuture(i.expires_at))
      .map((i) => ({ id: i.id, email: i.invited_email, expires_at: i.expires_at })),
  };

  return (
    <main className="mx-auto flex max-w-2xl flex-col gap-4 px-gutter pt-safe">
      <PageHeader back="/" title="Ajustes" meta={viewer.email} />
      <Section id="perfil" title="Você">
        <AvatarEditor name={viewer.name} url={faces.me.url} spaceId={faces.avatarSpace} />
        <ProfileForm name={viewer.name} tz={viewer.tz} />
        <PasswordForm />
      </Section>
      <Section id="lembretes" title="Lembretes">
        <PushManager devices={devices ?? []} />
        <div className="flex flex-col gap-1">
          <h3 className="text-[13px] font-semibold text-ink-2">O que receber</h3>
          <NotifyPrefs initial={notify} />
        </div>
        <QuietForm start={settings?.quiet_start.slice(0, 5) ?? "22:00"} end={settings?.quiet_end.slice(0, 5) ?? "07:30"} />
      </Section>
      <Section id="casal" title="Nós dois">
        {faces.sharedId && <CoverEditor url={faces.cover} spaceId={faces.sharedId} />}
        <CoupleSection space={space ?? null} />
      </Section>
      {serverEnv.isAdmin(viewer.email) && (
        <Section id="contas" title="Criar conta para alguém">
          <NewUserForm />
        </Section>
      )}
      {!mcpOff && (
        <Section id="claude" title="Claude">
          <ClaudeSection url={`${appUrl}/api/mcp`} grants={grants ?? []} />
        </Section>
      )}
      <LogoutButton />
    </main>
  );
}
