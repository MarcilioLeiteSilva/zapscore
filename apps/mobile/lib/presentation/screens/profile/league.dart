part of '../screens.dart';

class LeagueProfileScreen extends StatefulWidget {
  const LeagueProfileScreen({super.key, required this.league});
  final League league;

  @override
  State<LeagueProfileScreen> createState() => _LeagueProfileScreenState();
}

class _LeagueProfileScreenState extends State<LeagueProfileScreen> {
  int indexTab = 0;

  @override
  Widget build(BuildContext context) {
    return BlocProvider(
      create: (context) => LeagueCubit(context.read<HomeCubit>().apiClient)
        ..fetchLeagueData(widget.league.externalId, season: widget.league.season),
      child: BlocConsumer<LeagueCubit, LeagueState>(
        listener: (context, state) {
          if (state is LeagueError) {
            ScaffoldMessenger.of(context).showSnackBar(
              SnackBar(content: Text('Error: ${state.message}')),
            );
          }
        },
        builder: (context, state) {
          final hasStandings = state is LeagueLoaded ? state.standings.isNotEmpty : true;
          final listLeague = [
            if (hasStandings) "Classificação",
            "Rodadas",
            "Jogos",
            "Artilharia",
          ];
          final pages = [
            if (hasStandings) const TableLeaguePage(),
            const RoundLeaguePage(),
            const MatchLeaguePage(),
            const TopScoreLeaguePage(),
          ];
          final currentTab = indexTab >= listLeague.length ? 0 : indexTab;

          return Scaffold(
            appBar: AppBar(
              title: Text(widget.league.name),
              actions: [
                BlocBuilder<FavoriteCubit, FavoriteState>(
                  builder: (context, favState) {
                    final isFav = context
                        .read<FavoriteCubit>()
                        .isLeagueFavorite(widget.league.externalId.toString());
                    return IconButton(
                      onPressed: () {
                        context
                            .read<FavoriteCubit>()
                            .toggleLeague(widget.league.externalId.toString());
                      },
                      icon: Icon(
                        isFav ? Icons.star : Icons.star_border,
                        color: isFav ? Colors.amber : (Theme.of(context).appBarTheme.iconTheme?.color ?? Theme.of(context).iconTheme.color),
                      ),
                    );
                  },
                ),
              ],
            ),
            body: Column(
              children: [
                Container(
                  width: context.width,
                  height: 60,
                  color: Theme.of(context).scaffoldBackgroundColor,
                  padding: const EdgeInsets.symmetric(vertical: 12),
                  child: Material(
                    color: Colors.transparent,
                    child: ListView.separated(
                      scrollDirection: Axis.horizontal,
                      padding: const EdgeInsets.symmetric(horizontal: 10),
                      itemBuilder: (_, i) {
                        return CardCheepTabSearch(
                          select: currentTab == i,
                          label: listLeague[i],
                          onTap: () {
                            setState(() {
                              indexTab = i;
                            });
                          },
                        );
                      },
                      separatorBuilder: (_, i) => const Gap(10),
                      itemCount: listLeague.length,
                    ),
                  ),
                ),
                Expanded(
                  child: pages[currentTab],
                ),
              ],
            ),
          );
        },
      ),
    );
  }
}
