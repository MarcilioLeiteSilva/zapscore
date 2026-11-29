import 'package:flutter_bloc/flutter_bloc.dart';
import '../../../helpers/helpers.dart';
import '../../../repository/api/api_client.dart';
import '../../models/fixture.dart';

import '../../models/standing.dart';
import '../../models/scorer.dart';

part 'league_state.dart';

class LeagueCubit extends Cubit<LeagueState> {
  final ApiClient apiClient;

  LeagueCubit(this.apiClient) : super(LeagueInitial());

  Future<void> fetchLeagueData(int leagueId, {int? season, bool forceSeason = false}) async {
    emit(LeagueLoading());
    try {
      int targetSeason = season ?? 2027;
      List<Fixture> fixtures = [];

      if (forceSeason && season != null) {
        // Explicitly forced season
        try {
          fixtures = await apiClient.getRecentFixtures(leagueId, limit: 400, season: targetSeason);
        } catch (e) {
          print('Error loading forced league fixtures: $e');
        }
      } else {
        // Auto-detect latest available season: check 2027 first
        targetSeason = 2027;
        try {
          fixtures = await apiClient.getRecentFixtures(leagueId, limit: 400, season: targetSeason);
        } catch (e) {
          print('Error checking 2027 fixtures: $e');
        }

        // If no fixtures found for 2027, fallback to 2026 or the preferred season
        if (fixtures.isEmpty) {
          targetSeason = (season != null && season != 2027 && season > 2000) ? season : 2026;
          try {
            fixtures = await apiClient.getRecentFixtures(leagueId, limit: 400, season: targetSeason);
          } catch (e) {
            print('Error loading fallback fixtures ($targetSeason): $e');
          }
        }

        // If still empty and targetSeason was 2026, attempt 2025 as fallback
        if (fixtures.isEmpty && targetSeason != 2025) {
          try {
            final fix2025 = await apiClient.getRecentFixtures(leagueId, limit: 400, season: 2025);
            if (fix2025.isNotEmpty) {
              fixtures = fix2025;
              targetSeason = 2025;
            }
          } catch (_) {}
        }
      }

      // Fetch standings and scorers in parallel for the resolved targetSeason
      List<Standing> standings = [];
      List<Scorer> scorers = [];
      try {
        final results = await Future.wait<dynamic>([
          apiClient.getStandings(leagueId, season: targetSeason).catchError((e) {
            print('Error loading league standings: $e');
            return <Standing>[];
          }),
          apiClient.getScorers(leagueId, season: targetSeason).catchError((e) {
            print('Error loading league scorers: $e');
            return <Scorer>[];
          }),
        ]);
        standings = results[0] as List<Standing>;
        scorers = results[1] as List<Scorer>;
      } catch (e) {
        print('Error fetching standings/scorers: $e');
      }

      if (fixtures.isEmpty && standings.isEmpty && scorers.isEmpty) {
        emit(LeagueError('Não foi possível carregar os dados desta competição.'));
        return;
      }

      // Extract unique rounds and sort them using intelligent numeric & phase ordering
      final rounds = fixtures.map((f) => f.round ?? 'N/A').toSet().toList();
      rounds.sort(compareRounds);

      // Find "current" round: first round that has a match today or in the future
      final now = DateTime.now();
      final futureFixture = fixtures.firstWhere(
        (f) => f.date.isAfter(now.subtract(const Duration(hours: 4))),
        orElse: () => fixtures.isNotEmpty ? fixtures.last : Fixture.dummy(),
      );
      final currentRound = futureFixture.round ?? (rounds.isNotEmpty ? rounds.first : 'N/A');

      emit(LeagueLoaded(
        fixtures: fixtures,
        standings: standings,
        scorers: scorers,
        rounds: rounds,
        selectedRound: currentRound,
        season: targetSeason,
      ));
    } catch (e) {
      emit(LeagueError(e.toString()));
    }
  }

  void changeRound(String round) {
    if (state is LeagueLoaded) {
      final currentState = state as LeagueLoaded;
      emit(currentState.copyWith(selectedRound: round));
    }
  }

  void nextRound() {
    if (state is LeagueLoaded) {
      final currentState = state as LeagueLoaded;
      final index = currentState.rounds.indexOf(currentState.selectedRound);
      if (index != -1 && index < currentState.rounds.length - 1) {
        changeRound(currentState.rounds[index + 1]);
      }
    }
  }

  void prevRound() {
    if (state is LeagueLoaded) {
      final currentState = state as LeagueLoaded;
      final index = currentState.rounds.indexOf(currentState.selectedRound);
      if (index > 0) {
        changeRound(currentState.rounds[index - 1]);
      }
    }
  }
}
