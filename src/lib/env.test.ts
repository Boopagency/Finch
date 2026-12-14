import { describe, expect, it } from "vitest";
import { serverEnv } from "./env";

describe("quem pode criar conta", () => {
  it("só os e-mails da lista, sem ligar para espaço e maiúscula", () => {
    process.env.ADMIN_EMAILS = " Jabez@Exemplo.com , duda@exemplo.com ";
    expect(serverEnv.isAdmin("jabez@exemplo.com")).toBe(true);
    expect(serverEnv.isAdmin(" DUDA@exemplo.com ")).toBe(true);
    expect(serverEnv.isAdmin("outro@exemplo.com")).toBe(false);
  });

  it("sem a variável, ninguém cria conta", () => {
    delete process.env.ADMIN_EMAILS;
    expect(serverEnv.isAdmin("jabez@exemplo.com")).toBe(false);
    process.env.ADMIN_EMAILS = "";
    expect(serverEnv.isAdmin("")).toBe(false);
  });
});
