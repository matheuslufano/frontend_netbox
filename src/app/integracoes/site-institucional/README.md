# Editor do site institucional

Em **PÁGINAS**, o controle **Nosso site está passando por melhorias** ativa ou desativa o modo global de manutenção. A mudança entra no site somente depois de **Publicar no site**; desativado, `/` volta à página inicial normal.

O editor inclui, abaixo do título do carrossel, uma prévia incorporada da seção `#inicio` do site. Ela usa `NEXT_PUBLIC_INSTITUTIONAL_SITE_URL`; sem essa variável, reutiliza `NEXT_PUBLIC_BLOG_SITE_URL` e, por último, `https://netbox.net.br`. A prévia mostra a versão publicada, não as alterações ainda em rascunho.

A página `/integracoes/site-institucional`, acessada em **Integrações → Site institucional**, organiza as nove rotas do site institucional: início, sobre, serviços, estrutura, contatos, baixar app, central do cliente, página em desenvolvimento e `/site`.

Na página inicial, o editor altera título, texto, imagem desktop/mobile, texto alternativo, posição e vídeo opcional de até 20 slides. Os slides podem ser adicionados, removidos e reordenados. Nas páginas, podem ser adicionadas seções de texto, imagem ou vídeo, reordenadas, ocultadas ou removidas. Seções gerenciadas são renderizadas depois do conteúdo existente da página.

Upload aceita JPG, PNG, WebP e GIF até 8 MB e reutiliza `/admin/blog/media`. Links de vídeo aceitos: YouTube, Vimeo e MP4/WebM em HTTPS. A interface oferece visualização da imagem enviada antes de salvar.

**Salvar rascunho** grava um snapshot editável. **Publicar no site** salva as alterações pendentes e publica a revisão para o site institucional consumir. ADMIN e MANAGER podem editar e publicar; o backend mantém a proteção e rejeita gravações sobre revisões concorrentes. A aplicação precisa da migration `20261125120000_institutional_site_content` no backend e de `BLOG_API_URL` apontando para esse backend no site institucional.
