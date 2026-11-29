import 'package:flutter_bloc/flutter_bloc.dart';
import '../../../repository/api/api_client.dart';
import '../../models/home_competition.dart';
import '../../models/fixture.dart';
import '../../models/league.dart';

part 'home_state.dart';

class HomeCubit extends Cubit<HomeState> {
  final ApiClient apiClient;

  HomeCubit(this.apiClient) : super(HomeInitial());

  Future<void> fetchHomeData({DateTime? date}) async {
    emit(HomeLoading());
    try {
      final targetDate = date ?? DateTime.now();
      final formattedDate = "${targetDate.year}-${targetDate.month.toString().padLeft(2, '0')}-${targetDate.day.toString().padLeft(2, '0')}";

      // Executa a busca de ligas e de todos os jogos do dia em paralelo de forma ultra-rápida (1 requisição)
      final results = await Future.wait([
        apiClient.getStoredLeagues().catchError((e) {
          print('Error loading stored leagues: $e');
          return <League>[];
        }),
        apiClient.getAllFixturesByDate(formattedDate),
      ]);

      final leagues = results[0] as List<League>;
      final allMatches = results[1] as List<Fixture>;

      // Agrupa os jogos do dia por externalId da liga
      final Map<int, List<Fixture>> matchesByLeague = {};
      final Map<int, League> matchLeagues = {};

      for (var match in allMatches) {
        final extId = match.league?.externalId ?? 0;
        matchesByLeague.putIfAbsent(extId, () => []).add(match);
        if (match.league != null && !matchLeagues.containsKey(extId)) {
          matchLeagues[extId] = match.league!;
        }
      }

      final List<HomeCompetition> competitions = [];
      final Set<int> addedLeagueIds = {};

      // 1. Preserva as ligas cadastradas para alimentar a barra superior de ligas (pílulas)
      for (var league in leagues) {
        final matches = matchesByLeague[league.externalId] ?? [];
        competitions.add(HomeCompetition(league: league, matches: matches));
        addedLeagueIds.add(league.externalId);
      }

      // 2. Adiciona quaisquer outras ligas que possuam partidas no dia
      for (var entry in matchesByLeague.entries) {
        if (!addedLeagueIds.contains(entry.key) && matchLeagues.containsKey(entry.key)) {
          competitions.add(HomeCompetition(league: matchLeagues[entry.key]!, matches: entry.value));
        }
      }

      emit(HomeLoaded(competitions));
    } catch (e) {
      emit(HomeError(e.toString()));
    }
  }
}
