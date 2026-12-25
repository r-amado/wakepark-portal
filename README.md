# Wake Park de Setúbal — arquivo documental

Portal reservado com a linha temporal e os documentos do processo do Wake Park de Setúbal (2016–2026), destinado aos parceiros da Mir Veika, Lda. e à Câmara Municipal de Setúbal.

## Acesso

O portal pede um endereço de correio eletrónico autorizado e um código de 6 dígitos, de utilização única, válido durante 10 minutos. Os códigos são guardados apenas sob a forma de hash. A sessão fica num cookie `HttpOnly`.

Administradores iniciais:

- `ricardo.amado@tyurama.com`
- `ricardo@amado.com.pt`

O envio do código usa Resend (`RESEND_API_KEY`, e opcionalmente `OTP_FROM_EMAIL`) ou SMTP (`SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `OTP_FROM_EMAIL`). Enquanto o envio não estiver configurado, um administrador entra em `/entrar` com a chave de arranque (`PORTAL_BOOTSTRAP_KEY`) e, no painel de administração, acrescenta endereços autorizados e gera um código de 6 dígitos para copiar e enviar por Outlook. Os códigos nunca aparecem no ecrã público de entrada. Quando Resend ou SMTP ficam configurados, o pedido de código volta a enviar o correio automaticamente.

## Documentos

Os PDF estão em `private/documents/` e só são servidos depois de uma sessão válida. Para o arquivo publicado caber no limite de envio, P25, P32, D02, D08 e D23 foram reamostrados a 140 ppp, mantendo o texto legível. Os restantes documentos são os ficheiros originais.

## Explorar em 3D

A vista lê `private/explore3d/zones.json` em cada pedido. O palco mostra `overview.aerial_video` em ciclo, com `overview.poster_file` como imagem inicial, num contentor com a proporção 1920/1086. Cada zona tem um pin em `aerial_pin.x` e `aerial_pin.y`, em percentagem da imagem. O norte fica no topo quando `orientation.north_deg` é 0. Os renders WebP e o vídeo de fundo ficam em `private/explore3d/renders/` e só saem por `/api/explore3d/` com sessão válida. O vídeo promocional completo fica em `private/explore3d/wakepark-drone-promo.mp4` e é servido em `/api/explore3d/wakepark-drone-promo.mp4?v=5`. A página `/video` e o atalho **Vídeo** na navegação mostram o leitor completo. Os vídeos aceitam pedidos `Range`.

## Desenvolvimento

```bash
npm install
npm run dev
```

Sem `DATABASE_URL`, a aplicação usa PGlite em `.pglite/`.
