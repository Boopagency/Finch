"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { serverEnv } from "@/lib/env";
import { createClient, createServiceClient, requireViewer } from "@/lib/supabase/server";
import { hashInviteToken, newInviteToken } from "../invite-token";

type Result = { ok: boolean; message: string; link?: string };

const profileSchema = z.object({
  display_name: z.string().trim().min(1, "Diga seu nome.").max(60),
  tz: z.string().refine((tz) => Intl.supportedValuesOf("timeZone").includes(tz), "Fuso inválido."),
});

export async function updateProfile(_prev: Result | null, form: FormData): Promise<Result> {
  const viewer = await requireViewer();
  const parsed = profileSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0]?.message ?? "Confira os dados." };
  const supabase = await createClient();
  const { error } = await supabase.from("profiles").update(parsed.data).eq("id", viewer.id);
  revalidatePath("/", "layout");
  return error ? { ok: false, message: "Não consegui salvar." } : { ok: true, message: "Salvo." };
}

const quietSchema = z.object({
  quiet_start: z.string().regex(/^\d{2}:\d{2}$/),
  quiet_end: z.string().regex(/^\d{2}:\d{2}$/),
});

export async function updateQuietHours(_prev: Result | null, form: FormData): Promise<Result> {
  const viewer = await requireViewer();
  const parsed = quietSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { ok: false, message: "Horário inválido." };
  const supabase = await createClient();
  const { error } = await supabase.from("user_settings").update(parsed.data).eq("user_id", viewer.id);
  revalidatePath("/ajustes");
  return error ? { ok: false, message: "Não consegui salvar." } : { ok: true, message: "Salvo." };
}

export async function createSharedSpace(): Promise<Result> {
  await requireViewer();
  const supabase = await createClient();
  const { error } = await supabase.rpc("create_shared_workspace", { p_name: "Nós" });
  revalidatePath("/", "layout");
  return error ? { ok: false, message: "Não consegui criar o espaço." } : { ok: true, message: "Espaço Nós criado." };
}

const passwordSchema = z.object({
  password: z.string().min(8, "A senha precisa de pelo menos 8 caracteres.").max(72),
});

/** Troca a própria senha (quem entrou com senha temporária troca aqui). */
export async function updatePassword(_prev: Result | null, form: FormData): Promise<Result> {
  await requireViewer();
  const parsed = passwordSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0]?.message ?? "Confira a senha." };
  const supabase = await createClient();
  const { error } = await supabase.auth.updateUser({ password: parsed.data.password });
  return error ? { ok: false, message: "Não consegui trocar a senha." } : { ok: true, message: "Senha trocada." };
}

const newUserSchema = z.object({
  email: z.email("E-mail inválido.").transform((e) => e.trim().toLowerCase()),
  password: z.string().min(8, "A senha precisa de pelo menos 8 caracteres.").max(72),
  name: z.string().trim().max(60).optional(),
});

/**
 * Cria a conta de outra pessoa com e-mail e senha (sem convite e sem vínculo:
 * o gatilho do banco dá a ela perfil, configurações e espaço pessoal próprios).
 * Só quem está em ADMIN_EMAILS pode; usa service role, então a checagem vem antes.
 */
export async function createUserAccount(_prev: Result | null, form: FormData): Promise<Result> {
  const viewer = await requireViewer();
  if (!serverEnv.isAdmin(viewer.email)) return { ok: false, message: "Você não pode criar contas." };
  const parsed = newUserSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0]?.message ?? "Confira os dados." };
  const { email, password, name } = parsed.data;

  const admin = createServiceClient();
  const { error } = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: name ? { display_name: name } : {},
  });
  if (error) {
    return {
      ok: false,
      message: error.code === "email_exists" ? "Esse e-mail já tem conta no Finch." : "Não consegui criar a conta.",
    };
  }
  return { ok: true, message: `Conta criada para ${email}. Passe o e-mail e a senha: ela já entra.` };
}

const inviteSchema = z.object({
  workspace_id: z.uuid(),
  email: z.email("E-mail inválido.").transform((e) => e.trim().toLowerCase()),
});

export async function createInvite(_prev: Result | null, form: FormData): Promise<Result> {
  const viewer = await requireViewer();
  const parsed = inviteSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0]?.message ?? "Confira os dados." };
  if (parsed.data.email === viewer.email.toLowerCase()) return { ok: false, message: "Esse é o seu próprio e-mail." };
  const token = newInviteToken();
  const supabase = await createClient();
  const { error } = await supabase.from("invitations").insert({
    workspace_id: parsed.data.workspace_id,
    invited_email: parsed.data.email,
    token_hash: hashInviteToken(token),
    created_by: viewer.id,
  });
  if (error) return { ok: false, message: "Não consegui criar o convite." };
  revalidatePath("/ajustes");
  return { ok: true, message: "Convite criado. Vale por 7 dias e só uma vez.", link: `${serverEnv.appUrl()}/convite/${token}` };
}

export async function revokeInvite(id: string) {
  await requireViewer();
  const supabase = await createClient();
  await supabase.from("invitations").update({ revoked_at: new Date().toISOString() }).eq("id", z.uuid().parse(id));
  revalidatePath("/ajustes");
}

// ---------- fotos de perfil e do casal ----------
const photoPath = z.string().regex(/^[0-9a-f-]{36}\/[0-9a-f-]{36}\.(jpg|png|webp)$/);

export async function setAvatar(path: string | null): Promise<{ ok: boolean; message: string }> {
  const viewer = await requireViewer();
  const supabase = await createClient();
  const p = path === null ? null : photoPath.parse(path);
  const { data: before } = await supabase.from("profiles").select("avatar_path").eq("id", viewer.id).single();
  const { error } = await supabase.rpc("set_avatar", { p_path: p as string });
  if (error) return { ok: false, message: "Não consegui salvar a foto." };
  if (before?.avatar_path && before.avatar_path !== p) await supabase.storage.from("photos").remove([before.avatar_path]);
  revalidatePath("/", "layout");
  return { ok: true, message: p ? "Foto de perfil atualizada." : "Foto removida." };
}

export async function setCover(spaceId: string, path: string | null): Promise<{ ok: boolean; message: string }> {
  await requireViewer();
  const supabase = await createClient();
  const id = z.uuid().parse(spaceId);
  const p = path === null ? null : photoPath.parse(path);
  const { data: before } = await supabase.from("workspaces").select("cover_path").eq("id", id).single();
  const { error } = await supabase.rpc("set_space_cover", { p_space: id, p_path: p as string });
  if (error) return { ok: false, message: "Não consegui salvar a foto." };
  if (before?.cover_path && before.cover_path !== p) await supabase.storage.from("photos").remove([before.cover_path]);
  revalidatePath("/", "layout");
  return { ok: true, message: p ? "Foto do casal atualizada." : "Foto removida." };
}
