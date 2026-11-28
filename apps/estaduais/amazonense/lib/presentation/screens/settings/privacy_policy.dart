part of '../screens.dart';

class PrivacyPolicyScreen extends StatelessWidget {
  const PrivacyPolicyScreen({super.key});

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        title: Text(
          'privacy_policy'.tr(context),
          style: GoogleFonts.urbanist(fontWeight: FontWeight.bold),
        ),
        centerTitle: true,
      ),
      body: SingleChildScrollView(
        padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 16),
        child: Container(
          padding: const EdgeInsets.all(16),
          decoration: BoxDecoration(
            color: Theme.of(context).cardColor,
            borderRadius: BorderRadius.circular(16),
          ),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                '${AppConfig.appName} (com.zapscore.estadualamazonense)',
                style: GoogleFonts.urbanist(
                  textStyle: context.textTheme.titleMedium!.copyWith(
                    fontWeight: FontWeight.bold,
                    color: AppColor.accent,
                  ),
                ),
              ),
              const Gap(4),
              Text(
                'POLÍTICA DE PRIVACIDADE',
                style: GoogleFonts.urbanist(
                  textStyle: context.textTheme.labelMedium!.copyWith(
                    fontWeight: FontWeight.bold,
                    color: Theme.of(context).colorScheme.onSurface,
                  ),
                ),
              ),
              const Gap(12),
              const Divider(),
              const Gap(12),
              Text(
                '''1. INTRODUÇÃO E ESCOPO
O aplicativo ${AppConfig.appName} (pacote com.zapscore.estadualamazonense), desenvolvido por Prolaser Dev no ecossistema ZapScore, está comprometido com a transparência e a proteção rigorosa da privacidade dos torcedores e usuários.

2. INFORMAÇÕES PROCESSADAS E TRATADAS
O aplicativo NÃO exige cadastro, criação de conta ou inserção de dados pessoais identificáveis (como nome completo, CPF, telefone ou e-mail). Os únicos dados técnicos tratados são:
- Token de Notificação Push (FCM Registration Token): Identificador técnico exclusivo para envio de notificações de gols, início de partidas e notícias.
- Identificador de Publicidade do Android (Google Advertising ID / AAID): Utilizado pelo SDK do Google AdMob para exibição de anúncios relevantes, controle de frequência e conformidade com o consentimento do usuário.
- Dados Técnicos e Diagnóstico: Modelo do aparelho, versão do sistema operacional e métricas de conectividade processadas sob criptografia HTTPS/TLS.
- Preferências Locais: Clubes favoritos e configurações de alertas salvas exclusivamente no dispositivo (SharedPreferences).

3. DADOS QUE NÃO COLETAMOS
O aplicativo NÃO solicita e NÃO coleta permissões intrusivas, como câmera, microfone, lista de contatos, galeria de fotos, localização geográfica por GPS, Bluetooth ou registros de chamadas.

4. PERMISSÕES DECLARADAS NO ANDROID
- INTERNET e ACCESS_NETWORK_STATE: Para sincronização da tabela oficial, placares em tempo real e chaveamento para o modo offline.
- POST_NOTIFICATIONS: Para exibição de notificações de partidas no Android 13+.

5. SERVIÇOS DE TERCEIROS E MONETIZAÇÃO
- Google AdMob (Google LLC): Exibição de anúncios de acordo com as políticas da Google Play e LGPD.
- Firebase Cloud Messaging (Google LLC): Infraestrutura para envio seguro de notificações push.

6. SEUS DIREITOS E GERENCIAMENTO (LGPD)
O usuário pode a qualquer momento revogar permissões de notificações nas configurações do sistema operacional, redefinir ou apagar seu Advertising ID, ou gerenciar preferências de consentimento através do formulário de privacidade UMP integrado ao app.

7. CONTATO
Prolaser Dev (Ecossistema ZapScore)
E-mail: contato@prolaserdev.com''',
                style: GoogleFonts.urbanist(
                  textStyle: context.textTheme.bodySmall!.copyWith(
                    color: Theme.of(context).colorScheme.onSurface.withValues(alpha: 0.85),
                    fontSize: 12,
                    height: 1.55,
                  ),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
