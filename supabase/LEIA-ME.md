# Banco de dados do Conexões (Supabase)

- `migrations/` — arquivos SQL em ordem. Rodar no SQL Editor do Supabase, um por vez, primeiro no projeto **Conexões Desenvolvimento**. Só depois de validado, no **Conexões Produção**.
- `testes/00-imitacao-supabase.sql` — só para testes locais; imita papéis, `auth.uid()` e extensões do Supabase. **Nunca rodar no Supabase.**
- `testes/testar_banco.py` — testa a migração e as regras de segurança como cada tipo de usuário (anônimo, responsável, profissional, segundo responsável, estranho, administrador). Precisa de um Postgres 16 local (socket em /tmp/pgsb, porta 54329).

## Regras que o banco garante
- Sem login: nenhum acesso a nenhuma tabela ou função.
- Ninguém pesquisa crianças; só vê quem tem vínculo.
- Cadastrar criança exige o consentimento "dados_de_criancas_na_nuvem".
- Fotos, áudios e vídeos embutidos (data:…;base64) são recusados.
- Só sobem as chaves marcadas "nuvem" no `Esquema` do app.
- Convite: código de 10 caracteres, mostrado uma vez; o banco guarda só o hash; vale até 30 dias; uso único; 10 tentativas erradas por hora.
- Anotações do profissional: só o autor vê, a não ser que marque como compartilhada.
- Administrador vê contas e histórico de acesso, não os dados das crianças.
- Apagar uma conta: o cadastro passa para outro responsável; sem ninguém, a criança e todos os dados dela são excluídos.
- Chave secreta (sb_secret_ / service_role) nunca vai para o app.
