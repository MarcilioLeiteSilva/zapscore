part of '../screens.dart';

class WatchPage extends StatefulWidget {
  const WatchPage({super.key});

  @override
  State<WatchPage> createState() => _WatchPageState();
}

class _WatchPageState extends State<WatchPage> {
  static const List<String> _categories = [
    'Todos',
    'Brasil',
    'Europa',
    'Copas',
  ];
  String _selectedCategory = 'Todos';

  Widget _buildCategoryFilters() {
    return Container(
      width: context.width,
      height: 45,
      color: Theme.of(context).scaffoldBackgroundColor,
      padding: const EdgeInsets.symmetric(vertical: 10),
      child: Material(
        color: Colors.transparent,
        child: ListView.separated(
          scrollDirection: Axis.horizontal,
          padding: const EdgeInsets.symmetric(horizontal: 12),
          itemBuilder: (_, i) {
            final cat = _categories[i];
            final isSelected = _selectedCategory == cat;
            return CardCheepTabSearch(
              select: isSelected,
              label: cat,
              onTap: () {
                setState(() {
                  _selectedCategory = cat;
                });
              },
            );
          },
          separatorBuilder: (_, i) => const Gap(10),
          itemCount: _categories.length,
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      drawer: AppDrawer(),
      appBar: AppBar(
        title: Text("watch".tr(context)),
        centerTitle: false,
        actions: [
          IconButton(
            onPressed: () => context.pushNamed(screenSearch),
            icon: SvgPicture.asset(
              Assets.searchLine,
              color: Theme.of(context).appBarTheme.iconTheme?.color ?? Theme.of(context).iconTheme.color,
              height: 25,
            ),
          ),
        ],
      ),
      body: RefreshIndicator(
        onRefresh: () => context.read<VideoCubit>().fetchVideos(limit: 100),
        child: BlocBuilder<VideoCubit, VideoState>(
          builder: (context, state) {
            if (state is VideoLoading) {
              return const Center(child: CircularProgressIndicator());
            }
            if (state is VideoError) {
              return Center(child: Text(state.message));
            }
            if (state is VideoLoaded) {
              final filteredVideos = state.videos
                  .where((item) => matchesVideoCategory(item, _selectedCategory))
                  .toList();
              final carouselVideos = filteredVideos.take(5).toList();
              final trendingVideos = filteredVideos.skip(5).toList();

              return ListView(
                children: [
                  _buildCategoryFilters(),
                  if (filteredVideos.isEmpty)
                    SizedBox(
                      height: 300,
                      child: Center(child: Text('no_videos_found'.tr(context))),
                    )
                  else ...[
                    const Gap(10),
                    if (carouselVideos.isNotEmpty)
                      SizedBox(
                        width: context.width,
                        height: context.height * .35,
                        child: ListView.separated(
                          scrollDirection: Axis.horizontal,
                          padding: const EdgeInsets.symmetric(horizontal: 10),
                          itemBuilder: (_, i) {
                            return CardNewsCarouselItem(
                              isVideo: true,
                              video: carouselVideos[i],
                            );
                          },
                          separatorBuilder: (_, i) => const Gap(10),
                          itemCount: carouselVideos.length,
                        ),
                      ),
                    const Gap(20),
                    Padding(
                      padding: const EdgeInsets.symmetric(horizontal: 10),
                      child: Text(
                        'highlights'.tr(context),
                        style: context.textTheme.bodyMedium,
                      ),
                    ),
                    const Gap(20),
                    ListView.separated(
                      shrinkWrap: true,
                      physics: const ScrollPhysics(),
                      padding: const EdgeInsets.symmetric(horizontal: 10),
                      itemBuilder: (_, i) {
                        return Column(
                          mainAxisSize: MainAxisSize.min,
                          children: [
                            CardNewsItem(
                              isVideo: true,
                              video: trendingVideos[i],
                            ),
                            if (i == 3 && trendingVideos.length > 4)
                              const AdBannerWidget(margin: EdgeInsets.symmetric(vertical: 14)),
                          ],
                        );
                      },
                      separatorBuilder: (_, i) => const Gap(15),
                      itemCount: trendingVideos.length,
                    ),
                  ],
                  const Gap(90),
                ],
              );
            }
            return const SizedBox();
          },
        ),
      ),
    );
  }
}
