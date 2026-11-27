# Tarefas automáticas (servidor da VisualDesign, Contabo)

Cada tarefa é um pedido ao endereço do site com o cabeçalho `Authorization: Bearer <CRON_SECRET>`.
Este documento não cria os agendamentos: têm de estar configurados no servidor.
Horas em UTC (Maputo = UTC+2).

| Caminho | Frequência pretendida | Cron (UTC) |
|---|---|---|
| /api/cron/sincronizar-redaccao | Diária, 07:00 de Maputo | `0 5 * * *` |
| /api/cron/noticias-email | De 3 em 3 horas | `0 */3 * * *` |
| /api/cron/newsletter | Diária, 20:00 de Maputo | `0 18 * * *` |
| /api/cron/newsletter-agenda | De poucos em poucos minutos (sugestão: 5) | `*/5 * * * *` |
| /api/cron/limpar-cache | Sábados, 06:00 de Maputo | `0 4 * * 6` |
