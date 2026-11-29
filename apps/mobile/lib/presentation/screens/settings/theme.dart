part of '../screens.dart';

class ThemeScreen extends StatelessWidget {
  const ThemeScreen({super.key});

  @override
  Widget build(BuildContext context) {
    final themes = [
      {'id': 'default', 'name': 'Padrão (Brasil)', 'desc': 'Verde Oliva, Amarelo e Azul'},
      {'id': 'dark', 'name': 'Escuro', 'desc': 'Alta visibilidade noturna'},
      {'id': 'white', 'name': 'Branco', 'desc': 'Claro e limpo'},
    ];

    return Scaffold(
      appBar: AppBar(
        title: Text('theme'.tr(context)),
      ),
      body: ListView.builder(
        itemCount: themes.length,
        itemBuilder: (context, index) {
          final theme = themes[index];
          final isSelected = context.watch<SettingCubit>().state.theme == theme['id'];

          return ListTile(
            leading: Container(
              width: 40,
              height: 40,
              decoration: BoxDecoration(
                shape: BoxShape.circle,
                color: theme['id'] == 'dark'
                    ? const Color(0xFF2A2A2A)
                    : theme['id'] == 'white'
                        ? const Color(0xFFE8E8E8)
                        : const Color(0xFF33691E),
                border: Border.all(
                  color: isSelected ? Colors.green : Colors.transparent,
                  width: 2,
                ),
              ),
              child: Icon(
                theme['id'] == 'dark'
                    ? Icons.dark_mode
                    : theme['id'] == 'white'
                        ? Icons.light_mode
                        : Icons.palette,
                color: theme['id'] == 'dark'
                    ? Colors.white
                    : theme['id'] == 'white'
                        ? Colors.black87
                        : AppColor.primary,
                size: 20,
              ),
            ),
            title: Text(
              theme['name']!,
              style: context.textTheme.bodyMedium?.copyWith(
                fontWeight: isSelected ? FontWeight.bold : FontWeight.normal,
              ),
            ),
            subtitle: Text(
              theme['desc']!,
              style: context.textTheme.bodySmall?.copyWith(
                fontSize: 13,
                color: Theme.of(context).brightness == Brightness.light ? Colors.black54 : Colors.white60,
              ),
            ),
            trailing: isSelected ? const Icon(Icons.check_circle, color: Colors.green) : null,
            onTap: () {
              context.read<SettingCubit>().updateTheme(theme['id']!);
            },
          );
        },
      ),
    );
  }
}
