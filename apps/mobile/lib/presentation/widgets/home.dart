part of 'widgets.dart';

class HomeNavBottom extends StatelessWidget {
  const HomeNavBottom({super.key, required this.index});
  final int index;

  @override
  Widget build(BuildContext context) {
    return ClipRRect(
      child: BackdropFilter(
        filter: ImageFilter.blur(sigmaX: 5, sigmaY: 5),
        child: Container(
          height: 80,
          padding: const EdgeInsets.symmetric(horizontal: 15),
          decoration: BoxDecoration(
            color: Theme.of(context).scaffoldBackgroundColor.withOpacity(.8),
            borderRadius: BorderRadius.circular(15),
          ),
          child: Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              Expanded(
                child: HomeTabBottomNavItem(
                  onTap: () {
                    context.read<SettingCubit>().updateHomeIndex(0);
                    if (GoRouter.of(context).canPop()) {
                      context.pop();
                    }
                  },
                  selected: index == 0,
                  label: 'home'.tr(context),
                  icon: Assets.homeLine,
                  solidIcon: Assets.homeSolid,
                ),
              ),
              Expanded(
                child: HomeTabBottomNavItem(
                  onTap: () {
                    context.read<SettingCubit>().updateHomeIndex(1);
                    if (GoRouter.of(context).canPop()) {
                      context.pop();
                    }
                  },
                  selected: index == 1,
                  label: 'favourite'.tr(context),
                  icon: Assets.star,
                  solidIcon: Assets.starSolid,
                ),
              ),
              Expanded(
                child: HomeTabBottomNavItem(
                  onTap: () {
                    context.read<SettingCubit>().updateHomeIndex(2);
                    if (GoRouter.of(context).canPop()) {
                      context.pop();
                    }
                  },
                  selected: index == 2,
                  label: 'news'.tr(context),
                  icon: Assets.newsLine,
                  solidIcon: Assets.newsSolid,
                ),
              ),
              Expanded(
                child: HomeTabBottomNavItem(
                  onTap: () {
                    context.read<SettingCubit>().updateHomeIndex(3);
                    if (GoRouter.of(context).canPop()) {
                      context.pop();
                    }
                  },
                  selected: index == 3,
                  label: 'watch'.tr(context),
                  icon: Assets.watchLine,
                  solidIcon: Assets.watchSolid,
                ),
              ),
              Expanded(
                child: HomeTabBottomNavItem(
                  onTap: () {
                    context.read<SettingCubit>().updateHomeIndex(4);
                    if (GoRouter.of(context).canPop()) {
                      context.pop();
                    }
                  },
                  selected: index == 4,
                  label: 'account'.tr(context),
                  icon: Assets.accountLine,
                  solidIcon: Assets.accountSolid,
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class HomeTabBottomNavItem extends StatelessWidget {
  const HomeTabBottomNavItem(
      {super.key,
      required this.selected,
      required this.label,
      required this.icon,
      required this.onTap,
      required this.solidIcon});
  final bool selected;
  final String label, icon, solidIcon;
  final Function() onTap;

  @override
  Widget build(BuildContext context) {
    return InkWell(
      onTap: onTap,
      borderRadius: BorderRadius.circular(10),
      child: Column(
        mainAxisAlignment: MainAxisAlignment.center,
        children: [
          SvgPicture.asset(
            selected ? solidIcon : icon,
            height: 22, // Fixado tamanho para evitar variações
            color: selected ? Theme.of(context).primaryColor : context.appColors.hint,
          ),
          const Gap(4),
          Text(
            label,
            maxLines: 1,
            overflow: TextOverflow.ellipsis,
            style: context.textTheme.labelSmall!.copyWith(
              fontSize: 10, // Levemente menor para caber melhor
              color: selected ? Theme.of(context).primaryColor : context.appColors.hint,
            ),
          ),
        ],
      ),
    );
  }
}

class AppDrawer extends StatelessWidget {
  const AppDrawer({super.key});

  @override
  Widget build(BuildContext context) {
    final isLight = Theme.of(context).brightness == Brightness.light;
    final itemColor = isLight ? Colors.black87 : Colors.white;
    final headerTextColor = isLight ? Colors.black87 : Colors.white;
    final versionColor = isLight ? Colors.black38 : Colors.white38;

    return Drawer(
      backgroundColor: context.appColors.drawerBackground,
      child: Column(
        children: [
          DrawerHeader(
            decoration: BoxDecoration(
              color: context.appColors.drawerHeader,
            ),
            child: Center(
              child: Column(
                mainAxisAlignment: MainAxisAlignment.center,
                children: [
                  Image.asset(Assets.transparentIcon, width: 80),
                  const Gap(10),
                  Text(
                    AppText.appName,
                    style: context.textTheme.headlineSmall!.copyWith(
                      color: headerTextColor,
                      fontWeight: FontWeight.bold,
                    ),
                  ),
                ],
              ),
            ),
          ),
          ListTile(
            leading:
                Icon(Icons.emoji_events_outlined, color: itemColor),
            title: Text('Competições',
                style: TextStyle(color: itemColor)),
            onTap: () {
              context.read<SettingCubit>().updateHomeIndex(0);
              Navigator.pop(context);
            },
          ),
          ListTile(
            leading: Icon(Icons.newspaper_outlined, color: itemColor),
            title: Text('Notícias', style: TextStyle(color: itemColor)),
            onTap: () {
              context.read<SettingCubit>().updateHomeIndex(2);
              Navigator.pop(context);
            },
          ),
          ListTile(
            leading: Icon(Icons.play_circle_outline_rounded, color: itemColor),
            title: Text('Vídeos', style: TextStyle(color: itemColor)),
            onTap: () {
              context.read<SettingCubit>().updateHomeIndex(3);
              Navigator.pop(context);
            },
          ),
          ListTile(
            leading: Icon(Icons.settings_outlined, color: itemColor),
            title: Text('Configurações',
                style: TextStyle(color: itemColor)),
            onTap: () {
              context.read<SettingCubit>().updateHomeIndex(4);
              Navigator.pop(context);
            },
          ),
          const Spacer(),
          Padding(
            padding: const EdgeInsets.all(20),
            child: Text(
              '${'version'.tr(context)} 1.0.0',
              style: TextStyle(color: versionColor, fontSize: 10),
            ),
          ),
        ],
      ),
    );
  }
}

class HomeAiPerformanceBanner extends StatefulWidget {
  const HomeAiPerformanceBanner({super.key});

  @override
  State<HomeAiPerformanceBanner> createState() => _HomeAiPerformanceBannerState();
}

class _HomeAiPerformanceBannerState extends State<HomeAiPerformanceBanner> {
  final ApiClient _apiClient = ApiClient();
  bool _loading = true;
  double? _accuracy;

  @override
  void initState() {
    super.initState();
    _loadStats();
  }

  Future<void> _loadStats() async {
    try {
      final stats = await _apiClient.getAiPerformanceStats(days: 7);
      if (mounted) {
        setState(() {
          _accuracy = stats.accuracyPercentage;
          _loading = false;
        });
      }
    } catch (e) {
      print('Error loading home AI banner stats: $e');
      if (mounted) {
        setState(() {
          _accuracy = null;
          _loading = false;
        });
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    if (_loading) {
      return const SizedBox(height: 10);
    }
    
    if (_accuracy == null || _accuracy == 0) {
      return const SizedBox.shrink();
    }

    final theme = Theme.of(context);
    final isLight = theme.brightness == Brightness.light;
    final accentColor = isLight ? Colors.blueAccent : theme.primaryColor;
    final infoColor = context.appColors.info ?? Colors.blue;

    return Container(
      margin: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
      child: Material(
        color: Colors.transparent,
        child: InkWell(
          onTap: () {
            context.push('/$screenAiPerformance');
          },
          borderRadius: BorderRadius.circular(15),
          child: Ink(
            padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 12),
            decoration: BoxDecoration(
              gradient: LinearGradient(
                colors: [
                  infoColor.withOpacity(0.15),
                  accentColor.withOpacity(0.08),
                ],
                begin: Alignment.topLeft,
                end: Alignment.bottomRight,
              ),
              borderRadius: BorderRadius.circular(15),
              border: Border.all(
                color: infoColor.withOpacity(0.2),
                width: 1.5,
              ),
            ),
            child: Row(
              children: [
                Container(
                  padding: const EdgeInsets.all(8),
                  decoration: BoxDecoration(
                    color: infoColor.withOpacity(0.15),
                    shape: BoxShape.circle,
                  ),
                  child: Icon(
                    Icons.auto_awesome,
                    color: accentColor,
                    size: 20,
                  ),
                ),
                const Gap(12),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      Text(
                        'Desempenho da IA',
                        style: context.textTheme.bodySmall!.copyWith(
                          fontWeight: FontWeight.bold,
                          color: isLight ? Colors.black87 : Colors.white,
                          fontSize: 13,
                        ),
                      ),
                      const Gap(2),
                      Text(
                        'IA com ${_accuracy!.toStringAsFixed(1)}% de acertos nos últimos 7 dias!',
                        style: context.textTheme.labelSmall!.copyWith(
                          color: isLight ? Colors.black54 : Colors.white70,
                          fontSize: 11,
                        ),
                      ),
                    ],
                  ),
                ),
                const Gap(8),
                Icon(
                  Icons.arrow_forward_ios,
                  color: isLight ? Colors.black38 : Colors.white30,
                  size: 12,
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}
