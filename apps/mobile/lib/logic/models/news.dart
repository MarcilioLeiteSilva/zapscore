class News {
  final String id;
  final String title;
  final String description;
  final String? imageUrl;
  final DateTime date;
  final String? author;
  final String? source;
  final String? content;
  final String? externalUrl;
  final String? leagueLogo;
  final String? teamLogo;
  final String? leagueName;
  final String? leagueCountry;
  final String? leagueType;
  final int? leagueExternalId;

  News({
    required this.id,
    required this.title,
    required this.description,
    this.imageUrl,
    required this.date,
    this.author,
    this.source,
    this.content,
    this.externalUrl,
    this.leagueLogo,
    this.teamLogo,
    this.leagueName,
    this.leagueCountry,
    this.leagueType,
    this.leagueExternalId,
  });

  factory News.fromJson(Map<String, dynamic> json) {
    return News(
      id: json['id']?.toString() ?? '',
      title: json['title'] ?? '',
      description: json['description'] ?? '',
      imageUrl: json['imageUrl'],
      date: json['date'] != null ? DateTime.parse(json['date']).toLocal() : DateTime.now(),
      author: json['author'],
      source: json['source'],
      content: json['content'],
      externalUrl: json['externalUrl'],
      leagueLogo: json['league']?['logo'],
      teamLogo: json['team']?['logo'],
      leagueName: json['league']?['name'],
      leagueCountry: json['league']?['country'],
      leagueType: json['league']?['type'],
      leagueExternalId: json['league']?['externalId'] is int
          ? json['league']['externalId']
          : int.tryParse(json['league']?['externalId']?.toString() ?? ''),
    );
  }
}
