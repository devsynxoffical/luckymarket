enum BannerActionType { none, category, listing, shop, url }

class PromotionalBanner {
  const PromotionalBanner({
    required this.id,
    required this.title,
    this.titleUr,
    this.subtitle,
    this.subtitleUr,
    this.badgeText,
    required this.imageUrl,
    this.actionType = BannerActionType.none,
    this.actionTarget,
    this.targetUrl,
    this.backgroundColorHex = '#176B45',
    this.sortOrder = 0,
    int? displayOrder,
    this.isActive = true,
    this.startsAt,
    DateTime? startDate,
    this.endsAt,
    DateTime? endDate,
  })  : _displayOrder = displayOrder,
        _startDate = startDate,
        _endDate = endDate;

  final String id;
  final String title;
  final String? titleUr;
  final String? subtitle;
  final String? subtitleUr;
  final String? badgeText;
  final String imageUrl;
  final BannerActionType actionType;
  final String? actionTarget;
  final String? targetUrl;
  final String backgroundColorHex;
  final int sortOrder;
  final int? _displayOrder;
  final bool isActive;
  final DateTime? startsAt;
  final DateTime? _startDate;
  final DateTime? endsAt;
  final DateTime? _endDate;

  int get displayOrder => _displayOrder ?? sortOrder;
  DateTime? get startDate => _startDate ?? startsAt;
  DateTime? get endDate => _endDate ?? endsAt;
  String? get effectiveTarget => targetUrl ?? actionTarget;

  bool get isCurrentlyActive {
    if (!isActive) return false;
    final now = DateTime.now();
    if (startDate != null && now.isBefore(startDate!)) return false;
    if (endDate != null && now.isAfter(endDate!)) return false;
    return true;
  }

  PromotionalBanner copyWith({
    String? title,
    String? subtitle,
    String? badgeText,
    String? imageUrl,
    BannerActionType? actionType,
    String? actionTarget,
    String? backgroundColorHex,
    int? sortOrder,
    bool? isActive,
    DateTime? startsAt,
    DateTime? endsAt,
  }) {
    return PromotionalBanner(
      id: id,
      title: title ?? this.title,
      subtitle: subtitle ?? this.subtitle,
      badgeText: badgeText ?? this.badgeText,
      imageUrl: imageUrl ?? this.imageUrl,
      actionType: actionType ?? this.actionType,
      actionTarget: actionTarget ?? this.actionTarget,
      backgroundColorHex: backgroundColorHex ?? this.backgroundColorHex,
      sortOrder: sortOrder ?? this.sortOrder,
      isActive: isActive ?? this.isActive,
      startsAt: startsAt ?? this.startsAt,
      endsAt: endsAt ?? this.endsAt,
    );
  }

  Map<String, dynamic> toJson() => {
        'id': id,
        'title': title,
        if (subtitle != null) 'subtitle': subtitle,
        if (badgeText != null) 'badgeText': badgeText,
        'imageUrl': imageUrl,
        'actionType': actionType.name,
        if (actionTarget != null) 'actionTarget': actionTarget,
        'backgroundColorHex': backgroundColorHex,
        'sortOrder': sortOrder,
        'isActive': isActive,
        if (startsAt != null) 'startsAt': startsAt!.toIso8601String(),
        if (endsAt != null) 'endsAt': endsAt!.toIso8601String(),
      };

  factory PromotionalBanner.fromJson(Map<String, dynamic> json) {
    final actionName =
        (json['actionType'] as String? ?? 'none').toLowerCase();
    final actionType = BannerActionType.values.firstWhere(
      (e) => e.name == actionName,
      orElse: () => BannerActionType.none,
    );
    return PromotionalBanner(
      id: json['id'] as String? ?? '',
      title: json['title'] as String? ?? '',
      subtitle: json['subtitle'] as String?,
      badgeText: json['badgeText'] as String?,
      imageUrl: json['imageUrl'] as String? ?? '',
      actionType: actionType,
      actionTarget: json['actionTarget'] as String?,
      backgroundColorHex:
          json['backgroundColorHex'] as String? ?? '#176B45',
      sortOrder: (json['sortOrder'] as num?)?.toInt() ?? 0,
      isActive: json['isActive'] as bool? ?? true,
      startsAt: json['startsAt'] != null
          ? DateTime.tryParse(json['startsAt'] as String)
          : null,
      endsAt: json['endsAt'] != null
          ? DateTime.tryParse(json['endsAt'] as String)
          : null,
    );
  }
}
