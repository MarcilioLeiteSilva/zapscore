part of 'helpers.dart';

extension QueryBuilder on BuildContext {
  double get width => MediaQuery.sizeOf(this).width;
  double get height => MediaQuery.sizeOf(this).height;
  EdgeInsets get padding => MediaQuery.paddingOf(this);

  TextTheme get textTheme => Theme.of(this).textTheme;
}

abstract class Toast {
  static showLoading() async {
    _customize();
    await EasyLoading.show(
      status: 'loading...',
      maskType: EasyLoadingMaskType.custom,
      dismissOnTap: false,
    );
  }

  static dismiss() async {
    EasyLoading.dismiss(animation: true);
  }

  static _customize() async {
    EasyLoading.instance
      ..backgroundColor = AppColor.primary
      ..maskColor = AppColor.dialogBack
      ..displayDuration = const Duration(milliseconds: 2000)
      ..indicatorType = EasyLoadingIndicatorType.fadingCircle
      ..animationStyle = EasyLoadingAnimationStyle.opacity
      ..indicatorSize = 45.0
      ..radius = 10.0
      ..dismissOnTap = false;
  }
}

int toInt(dynamic value) {
  if (value == null) return 0;
  if (value is int) return value;
  if (value is double) return value.toInt();
  if (value is String) return int.tryParse(value) ?? 0;
  return 0;
}

bool isLive(String? status) {
  if (status == null) return false;
  const liveStatuses = ['1H', '2H', 'HT', 'ET', 'P', 'LIVE', 'LIVE '];
  return liveStatuses.contains(status.toUpperCase().trim());
}

String getShortStatus(
    String? statusShort, String? statusLong, BuildContext context, {DateTime? date}) {
  if (statusShort == null) return 'TBD';

  if (statusShort.toUpperCase().trim() == 'HT') {
    return 'status_halftime'.tr(context);
  }

  // Status Vivo (Live)
  if (isLive(statusShort)) return 'status_live'.tr(context);

  switch (statusShort.toUpperCase().trim()) {
    case 'FT':
    case 'AET':
      return 'status_finished'.tr(context);
    case 'PEN':
      return 'status_penalties'.tr(context);
    case 'INT':
    case 'ABD':
    case 'SUSP':
      return 'status_interrupted'.tr(context);
    case 'PST':
      return 'status_postponed'.tr(context);
    case 'NS':
      if (date != null) {
        return DateFormat('HH:mm').format(date.toLocal());
      }
      // Se for NS e tiver hora, exibe a hora. Se não, exibe 'Fut'
      return statusLong?.contains(':') == true
          ? statusLong!
          : 'status_future'.tr(context);
    default:
      return statusShort;
  }
}
String getStatTranslation(String type, BuildContext context) {
  final normalized = type.toLowerCase().trim();

  final Map<String, String> typeToKey = {
    'shots on goal': 'stat_shots_on_goal',
    'shots off goal': 'stat_shots_off_goal',
    'total shots': 'stat_total_shots',
    'blocked shots': 'stat_blocked_shots',
    'shots insidebox': 'stat_shots_insidebox',
    'shots outsidebox': 'stat_shots_outsidebox',
    'fouls': 'stat_fouls',
    'corner kicks': 'stat_corner_kicks',
    'offsides': 'stat_offsides',
    'ball possession': 'stat_ball_possession',
    'yellow cards': 'stat_yellow_cards',
    'red cards': 'stat_red_cards',
    'goalkeeper saves': 'stat_goalkeeper_saves',
    'total passes': 'stat_total_passes',
    'passes accurate': 'stat_passes_accurate',
    'passes %': 'stat_passes_percent',
    'expected_goals': 'stat_expected_goals',
  };

  final key = typeToKey[normalized];
  if (key != null) return key.tr(context);

  return type; // Retorna o original se não encontrar tradução
}

String proxyImage(String? url) {
  if (url == null || url.isEmpty) return '';
  if (url.contains('media.api-sports.io')) {
    final path = url.split('media.api-sports.io/').last;
    return 'https://wsrv.nl/?url=media.api-sports.io/$path';
  }
  return url;
}

String getTranslatedRound(String? round) {
  if (round == null || round.trim().isEmpty) return '';
  final trimmed = round.trim();

  // Se já estiver em formato ordinal ou português, preserva
  if (trimmed.contains('ª Rodada') || trimmed.contains('º') || trimmed.contains('ª')) {
    return trimmed;
  }

  final lower = trimmed.toLowerCase();

  // Mapeamentos diretos de mata-mata e eliminatórias (Copas)
  if (lower == 'final' || lower == 'finals') return 'Final';
  if (lower == 'semi-finals' || lower == 'semi-final' || lower == 'semifinals') return 'Semifinais';
  if (lower == 'quarter-finals' || lower == 'quarter-final' || lower == 'quarterfinals' || lower == 'round of 8') {
    return 'Quartas de Final';
  }
  if (lower == 'round of 16' || lower == '1/8-finals' || lower == '1/8-final' || lower == 'eighth-finals') {
    return 'Oitavas de Final';
  }
  if (lower == 'round of 32' || lower == '1/16-finals' || lower == '1/16-final' || lower == '1/32-finals') {
    return '3ª Fase (16 avos)';
  }
  if (lower == 'round of 64' || lower == '1/64-finals' || lower == '1/64-final') {
    return '2ª Fase (32 avos)';
  }
  if (lower == 'round of 128' || lower == '1/128-finals' || lower == '1/128-final') {
    return '1ª Fase (64 avos)';
  }
  if (lower == 'round of 256' || lower == '1/256-finals' || lower == '1/256-final') {
    return 'Fase Preliminar';
  }
  if (lower == '3rd place' || lower == '3rd place final' || lower == '3rd-place') {
    return 'Disputa de 3º Lugar';
  }
  if (lower == 'play offs' || lower == 'play-offs' || lower == 'playoffs') {
    return 'Playoffs';
  }

  // Regex para 'Qualification Round X' ou 'Xst/nd/rd/th Qualifying Round'
  final qualMatch = RegExp(r'^(?:Qualification Round\s*(\d+)|(\d+)(?:st|nd|rd|th)\s*Qualifying Round)$', caseSensitive: false).firstMatch(trimmed);
  if (qualMatch != null) {
    final num = qualMatch.group(1) ?? qualMatch.group(2);
    return '$numª Fase Preliminar';
  }

  // Regex para 'League Stage - X'
  final leagueMatch = RegExp(r'^League Stage\s*-\s*(\d+)$', caseSensitive: false).firstMatch(trimmed);
  if (leagueMatch != null) {
    return 'Fase de Liga - ${leagueMatch.group(1)}ª Rodada';
  }

  // Regex para 'Group Stage - X'
  final groupMatch = RegExp(r'^Group Stage\s*-\s*(\d+)$', caseSensitive: false).firstMatch(trimmed);
  if (groupMatch != null) {
    return 'Fase de Grupos - ${groupMatch.group(1)}ª Rodada';
  }

  // Regex para 'Regular Season - X'
  final regMatch = RegExp(r'^Regular Season\s*-\s*(\d+)$', caseSensitive: false).firstMatch(trimmed);
  if (regMatch != null) {
    return '${regMatch.group(1)}ª Rodada';
  }

  // Regex para '1st Phase - X'
  final phase1Match = RegExp(r'^1st Phase\s*-\s*(\d+)$', caseSensitive: false).firstMatch(trimmed);
  if (phase1Match != null) {
    return '1ª Fase - ${phase1Match.group(1)}ª Rodada';
  }

  // Regex para '2nd Phase - X'
  final phase2Match = RegExp(r'^2nd Phase\s*-\s*(\d+)$', caseSensitive: false).firstMatch(trimmed);
  if (phase2Match != null) {
    return '2ª Fase - ${phase2Match.group(1)}ª Rodada';
  }

  // Regex para 'Relegation Round - X' ou 'Relegation Group - X'
  final relMatch = RegExp(r'^Relegation (?:Round|Group)\s*-\s*(\d+)$', caseSensitive: false).firstMatch(trimmed);
  if (relMatch != null) {
    return 'Rebaixamento - ${relMatch.group(1)}ª Rodada';
  }

  return trimmed;
}

int compareRounds(String a, String b) {
  int getPhaseWeight(String s) {
    final lower = s.trim().toLowerCase();
    if (lower.contains('qualif') || lower.contains('256') || lower.contains('preliminar')) return 10;
    if (lower.contains('128')) return 20;
    if (lower.contains('64')) return 30;
    if (lower.contains('1st phase') || lower.contains('1ª fase')) return 40;
    if (lower.contains('2nd phase') || lower.contains('2ª fase')) return 50;
    if (lower.contains('group stage') || lower.contains('fase de grupos') || lower.contains('league stage') || lower.contains('fase de liga')) return 60;
    if (lower.contains('regular') || lower.contains('rodada')) return 70;
    if (lower.contains('relegation') || lower.contains('rebaixamento')) return 80;
    if (lower.contains('round of 32') || lower.contains('16 avos') || lower.contains('32-final') || lower.contains('16-final')) return 90;
    if (lower.contains('round of 16') || lower.contains('oitavas') || lower.contains('8-final')) return 100;
    if (lower.contains('quarter') || lower.contains('quartas')) return 110;
    if (lower.contains('play off') || lower.contains('playoff')) return 115;
    if (lower.contains('semi')) return 120;
    if (lower.contains('3rd') || lower.contains('terceiro')) return 130;
    if (lower.contains('final')) return 140;
    return 75;
  }

  int getNumber(String s) {
    final match = RegExp(r'\d+').firstMatch(s);
    return match != null ? int.tryParse(match.group(0)!) ?? 0 : 0;
  }

  final weightA = getPhaseWeight(a);
  final weightB = getPhaseWeight(b);

  if (weightA != weightB) {
    return weightA.compareTo(weightB);
  }

  final numA = getNumber(a);
  final numB = getNumber(b);

  if (numA != numB) {
    return numA.compareTo(numB);
  }

  return a.compareTo(b);
}

bool matchesNewsCategory(News news, String category) {
  if (category == 'Todos' || category.isEmpty) return true;

  final catLower = category.toLowerCase().trim();
  final title = news.title.toLowerCase();
  final desc = (news.description).toLowerCase();
  final leagueName = (news.leagueName ?? '').toLowerCase();
  final country = (news.leagueCountry ?? '').toLowerCase();
  final leagueType = (news.leagueType ?? '').toLowerCase();
  final combinedText = '$title $desc $leagueName';

  if (catLower == 'brasil') {
    if (country == 'brazil' || country == 'brasil') return true;
    const brKeywords = [
      'brasileir', 'paulista', 'carioca', 'mineiro', 'gaúcho', 'gaucho',
      'baiano', 'paranaense', 'nordeste', 'copa do brasil', 'série a', 'serie a',
      'série b', 'serie b', 'flamengo', 'palmeiras', 'corinthians', 'são paulo',
      'santos', 'grêmio', 'gremio', 'internacional', 'inter-rs', 'cruzeiro',
      'atlético-mg', 'atletico-mg', 'fluminense', 'botafogo', 'vasco', 'bahia',
      'vitória', 'vitoria', 'fortaleza', 'ceará', 'ceara', 'athletico-pr',
      'coritiba', 'sport', 'cbf', 'seleção brasileira', 'alagoano', 'pernambucano',
      'goiano', 'sergipano', 'potiguar', 'catarinense', 'paraense', 'cuiabá',
      'criciuma', 'criciúma', 'juventude', 'red bull bragantino', 'bragantino'
    ];
    for (final kw in brKeywords) {
      if (combinedText.contains(kw)) return true;
    }
    return false;
  }

  if (catLower == 'europa') {
    const euroCountries = [
      'england', 'inglaterra', 'spain', 'espanha', 'italy', 'itália',
      'germany', 'alemanha', 'france', 'frança', 'portugal', 'netherlands',
      'holanda', 'europe', 'europa'
    ];
    if (euroCountries.contains(country)) return true;
    const euroKeywords = [
      'champions league', 'premier league', 'la liga', 'laliga', 'serie a tim',
      'bundesliga', 'ligue 1', 'europa league', 'conference league', 'uefa',
      'real madrid', 'barcelona', 'manchester city', 'manchester united',
      'liverpool', 'arsenal', 'chelsea', 'tottenham', 'bayern', 'dortmund',
      'borussia', 'psg', 'paris saint-germain', 'juventus', 'inter de milão',
      'ac milan', 'milan', 'roma', 'napoli', 'benfica', 'porto', 'sporting',
      'atlético de madrid', 'atletico de madrid', 'leverkusen'
    ];
    for (final kw in euroKeywords) {
      if (combinedText.contains(kw)) return true;
    }
    return false;
  }

  if (catLower == 'copas') {
    if (leagueType == 'cup') return true;
    if (leagueName.contains('copa') ||
        leagueName.contains('cup') ||
        leagueName.contains('taça') ||
        leagueName.contains('taca')) {
      return true;
    }
    const cupKeywords = [
      'copa do brasil', 'libertadores', 'sul-americana', 'sudamericana',
      'copa do nordeste', 'copa da inglaterra', 'fa cup', 'copa del rey',
      'copa do rei', 'champions league', 'mata-mata', 'fase de grupos',
      'oitavas de final', 'quartas de final', 'semifinal', 'final da copa'
    ];
    for (final kw in cupKeywords) {
      if (combinedText.contains(kw)) return true;
    }
    return false;
  }

  if (catLower == 'mercado da bola') {
    const transferKeywords = [
      'mercado da bola', 'mercado de transferência', 'transferência', 'transferencia',
      'reforço', 'reforco', 'contratação', 'contratacao', 'contrata',
      'fechou com', 'vai e vem', 'vai-e-vem', 'acerta com', 'negociação',
      'negociacao', 'proposta por', 'interessa ao', 'na mira do', 'de saída',
      'de saida', 'anuncia contratação', 'renovação', 'rescinde', 'empréstimo',
      'emprestimo', 'compra em definitivo', 'acordo verbal', 'reforços'
    ];
    for (final kw in transferKeywords) {
      if (combinedText.contains(kw)) return true;
    }
    return false;
  }

  return false;
}

bool matchesVideoCategory(Video video, String category) {
  if (category == 'Todos' || category.isEmpty) return true;

  final catLower = category.toLowerCase().trim();
  final title = video.title.toLowerCase();
  final desc = (video.description ?? '').toLowerCase();
  final leagueName = (video.leagueName ?? '').toLowerCase();
  final country = (video.leagueCountry ?? '').toLowerCase();
  final leagueType = (video.leagueType ?? '').toLowerCase();
  final combinedText = '$title $desc $leagueName';

  if (catLower == 'brasil') {
    if (country == 'brazil' || country == 'brasil') return true;
    const brKeywords = [
      'brasileir', 'paulista', 'carioca', 'mineiro', 'gaúcho', 'gaucho',
      'baiano', 'paranaense', 'nordeste', 'copa do brasil', 'série a', 'serie a',
      'série b', 'serie b', 'flamengo', 'palmeiras', 'corinthians', 'são paulo',
      'santos', 'grêmio', 'gremio', 'internacional', 'inter-rs', 'cruzeiro',
      'atlético-mg', 'atletico-mg', 'fluminense', 'botafogo', 'vasco', 'bahia',
      'vitória', 'vitoria', 'fortaleza', 'ceará', 'ceara', 'athletico-pr',
      'coritiba', 'sport', 'cbf', 'seleção brasileira', 'alagoano', 'pernambucano',
      'goiano', 'sergipano', 'potiguar', 'catarinense', 'paraense', 'cuiabá',
      'criciuma', 'criciúma', 'juventude', 'red bull bragantino', 'bragantino',
      'ge.globo', 'globoplay'
    ];
    for (final kw in brKeywords) {
      if (combinedText.contains(kw)) return true;
    }
    return false;
  }

  if (catLower == 'europa') {
    const euroCountries = [
      'england', 'inglaterra', 'spain', 'espanha', 'italy', 'itália',
      'germany', 'alemanha', 'france', 'frança', 'portugal', 'netherlands',
      'holanda', 'europe', 'europa'
    ];
    if (euroCountries.contains(country)) return true;
    const euroKeywords = [
      'champions league', 'premier league', 'la liga', 'laliga', 'serie a tim',
      'bundesliga', 'ligue 1', 'europa league', 'conference league', 'uefa',
      'real madrid', 'barcelona', 'manchester city', 'manchester united',
      'liverpool', 'arsenal', 'chelsea', 'tottenham', 'bayern', 'dortmund',
      'borussia', 'psg', 'paris saint-germain', 'juventus', 'inter de milão',
      'ac milan', 'milan', 'roma', 'napoli', 'benfica', 'porto', 'sporting',
      'atlético de madrid', 'atletico de madrid', 'leverkusen'
    ];
    for (final kw in euroKeywords) {
      if (combinedText.contains(kw)) return true;
    }
    return false;
  }

  if (catLower == 'copas') {
    if (leagueType == 'cup') return true;
    if (leagueName.contains('copa') ||
        leagueName.contains('cup') ||
        leagueName.contains('taça') ||
        leagueName.contains('taca')) {
      return true;
    }
    const cupKeywords = [
      'copa do brasil', 'libertadores', 'sul-americana', 'sudamericana',
      'copa do nordeste', 'copa da inglaterra', 'fa cup', 'copa del rey',
      'copa do rei', 'champions league', 'mata-mata', 'fase de grupos',
      'oitavas de final', 'quartas de final', 'semifinal', 'final da copa'
    ];
    for (final kw in cupKeywords) {
      if (combinedText.contains(kw)) return true;
    }
    return false;
  }

  return false;
}
