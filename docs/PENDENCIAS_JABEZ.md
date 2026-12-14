# O que depende de você

_Atualizado em 14/12/2026. Em ordem de prioridade. Tudo o que não está aqui eu consigo fazer sozinho._

## 1. Testar no iPhone (30 min)
Siga o [roteiro de testes no iPhone](TESTES_IPHONE.md). Me conte o que falhou ou ficou estranho (print ajuda).

## 1b. Conectar o Claude ao Finch (3 min)
1. No Finch: **Ajustes → Claude** → copie o endereço (`https://finch-ecru.vercel.app/api/mcp`).
2. No Claude (app ou claude.ai): **Configurações → Conectores → Adicionar conector personalizado** → cole o endereço.
3. O Finch abre pedindo sua senha → **Permitir**. Pronto: peça "como está meu dia no Finch?".
4. Para cortar o acesso: **Ajustes → Claude → Desconectar** (dois toques).

## 2. Convidar a Duda (5 min, quando ela puder)
1. No seu iPhone: **Ajustes → Nós dois → Criar espaço Nós** (se ainda não existe).
2. **Gerar convite** com o e-mail dela → mande o link pelo WhatsApp.
3. Ela abre no **Safari**, cria a senha (ou usa a que você criou para ela no painel), adiciona à Tela de Início, entra e ativa os lembretes em Ajustes.
4. Os dois em **Finanças → Contas → Renda de referência** (só se quiserem dividir despesas proporcionalmente; o número é a única coisa compartilhada).

## 2b. Criar conta para mais alguém, sem vínculo com vocês (2 min por pessoa)
No painel do Supabase: **Authentication → Users → Add user**.
1. E-mail da pessoa + uma senha temporária; marque **Auto Confirm User** (senão ela não entra).
2. Em **User Metadata**, opcional: `display_name` com o nome dela (sem isso, o nome vira o começo do e-mail).
3. Mande o endereço do Finch e a senha temporária. Ela entra e vai em **Ajustes → Você → Nova senha** para trocar.
4. Não convide essa pessoa para o Nós: sem espaço compartilhado, a RLS isola tudo — vocês não veem nada dela e ela não vê nada de vocês (nem o nome).

Não mexa em "Allow new users to sign up" (item 5): criar pelo painel funciona com o cadastro público desligado.

## 3. Cadastrar suas contas e cartões (10 min)
**Vida → Finanças → Contas e cartões**. Para cartão: limite, dia de fechamento e vencimento. Contas pessoais ficam só suas; marque "Do casal" só no que for conjunto.

## 4. Decisões pendentes
| Decisão | Recomendação | Por quê |
|---|---|---|
| **Backup** (D-009) | Agora que há dados financeiros reais: **Supabase Pro** (~US$ 25/mês, backup diário) | O plano grátis não faz backup e pausa após ~7 dias sem uso |
| **IA** (D-012, D-035) | **O assistente já está pronto**, só falta a chave. Em console.anthropic.com → API Keys → criar; na Vercel → Settings → Environment Variables: `AI_API_KEY` (**Sensitive**). Opcionais (config): `AI_MODEL` (padrão `claude-opus-5-5`), `AI_DAILY_LIMIT` (padrão 60 conversas/pessoa/dia). Depois, Redeploy. Defina também um limite de gasto mensal no console da Anthropic. | Sem a chave, a aba Finch explica e o resto do app funciona normal |
| **Domínio próprio** | Opcional. Se quiser, configure na Vercel e me avise para trocar a URL no Supabase (README → "Trocar URL") | Hoje `finch-ecru.vercel.app` funciona |

## 5. Opcionais de segurança (2 min cada, no painel do Supabase)
- **Authentication → Providers → Email**: confirme que "Allow new users to sign up" está **desligado**.
- **Authentication → Password security**: ligar "Leaked password protection" (exige plano Pro).

## 6. O que eu não consigo fazer daqui
- Criar/alterar o projeto na Vercel (sem permissão no time "Boop") e ver os deploys.
- Testar push e "Adicionar à Tela de Início" num iPhone real.
- Usar segredos (chaves) — por segurança eles nunca passam pela conversa.
