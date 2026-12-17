import 'package:flutter/material.dart';

enum PostStatus {
  active,
  pendingApproval,
  pendingPayment,
  draft,
  deactivated,
  rejected,
  sold,
}

enum ListingVisibility {
  marketplace,
  shopOnly,
}

class ListingItem {
  const ListingItem({
    required this.id,
    required this.title,
    required this.pricePkr,
    required this.category,
    this.subcategory,
    required this.province,
    required this.district,
    required this.area,
    required this.timeAgo,
    required this.postedLabel,
    required this.description,
    required this.sellerName,
    required this.sellerPhone,
    required this.sellerSince,
    required this.images,
    this.videoUrl,
    this.videoThumbnailPath,
    this.announcementColor,
    this.ownerId = '',
    this.keywords = const [],
    this.createdAtMs = 0,
    this.isFeatured = false,
    this.isNegotiable = true,
    this.status = PostStatus.active,
    this.visibility = ListingVisibility.marketplace,
    this.shopId,
    this.condition = 'New',
    this.brand,
    this.whatsappPhone,
    this.sameAsContactWhatsapp = true,
    this.latitude,
    this.longitude,
    this.listingLanguage = 'en',
    this.titleUr,
    this.descriptionUr,
    this.videoDurationSeconds,
    this.viewsCount = 0,
    this.chatOnly = false,
    this.hidePhone = false,
    this.attributes = const {},
  });

  final String id;
  final String title;
  final int pricePkr;
  final String category;
  final String? subcategory;
  final String province;
  final String district;
  final String area;
  final String timeAgo;
  final String postedLabel;
  final String description;
  final String sellerName;
  final String sellerPhone;
  final String sellerSince;
  final List<String> images;
  final String? videoUrl;
  final String? videoThumbnailPath;
  final int? announcementColor;
  final String ownerId;
  final List<String> keywords;
  final int createdAtMs;
  final bool isFeatured;
  final bool isNegotiable;
  final PostStatus status;
  final ListingVisibility visibility;
  final String? shopId;
  final String condition;
  final String? brand;
  final String? whatsappPhone;
  final bool sameAsContactWhatsapp;
  final int viewsCount;
  final double? latitude;
  final double? longitude;
  final String listingLanguage;
  final String? titleUr;
  final String? descriptionUr;
  final int? videoDurationSeconds;
  final bool chatOnly;
  final bool hidePhone;
  final Map<String, String> attributes;

  bool get isShopOnly => visibility == ListingVisibility.shopOnly;

  String get effectiveWhatsappPhone =>
      (sameAsContactWhatsapp || (whatsappPhone ?? '').trim().isEmpty)
          ? sellerPhone
          : whatsappPhone!.trim();

  String displayTitle(bool isUrdu) =>
      (isUrdu && (titleUr ?? '').trim().isNotEmpty) ? titleUr! : title;

  String displayDescription(bool isUrdu) =>
      (isUrdu && (descriptionUr ?? '').trim().isNotEmpty)
          ? descriptionUr!
          : description;

  String get effectiveOwnerId =>
      ownerId.isNotEmpty ? ownerId : _normalizeId(sellerName);

  static String _normalizeId(String name) =>
      name.trim().toLowerCase().replaceAll(RegExp(r'\s+'), '_');

  String get primaryImage => images.isNotEmpty ? images.first : '';

  String get formattedPostDate {
    if (createdAtMs > 0) {
      final dt = DateTime.fromMillisecondsSinceEpoch(createdAtMs);
      const months = [
        'Jan',
        'Feb',
        'Mar',
        'Apr',
        'May',
        'Jun',
        'Jul',
        'Aug',
        'Sep',
        'Oct',
        'Nov',
        'Dec',
      ];
      return '${dt.day} ${months[dt.month - 1]}';
    }
    return timeAgo;
  }

  String get locationText => '$area, $district';

  String get formattedPrice {
    if (category == 'Announcement' && pricePkr <= 0) {
      return 'Announcement';
    }
    final s = pricePkr.toString();
    if (s.length <= 3) return 'Rs. $s';
    final lastThree = s.substring(s.length - 3);
    var rest = s.substring(0, s.length - 3);
    final parts = <String>[];
    while (rest.length > 2) {
      parts.insert(0, rest.substring(rest.length - 2));
      rest = rest.substring(0, rest.length - 2);
    }
    if (rest.isNotEmpty) parts.insert(0, rest);
    return 'Rs. ${parts.join(',')},$lastThree';
  }

  Map<String, dynamic> toJson() => {
        'id': id,
        'title': title,
        'pricePkr': pricePkr,
        'category': category,
        if (subcategory != null) 'subcategory': subcategory,
        'province': province,
        'district': district,
        'area': area,
        'timeAgo': timeAgo,
        'postedLabel': postedLabel,
        'description': description,
        'sellerName': sellerName,
        'sellerPhone': sellerPhone,
        'sellerSince': sellerSince,
        'images': images,
        if (videoUrl != null) 'videoUrl': videoUrl,
        if (videoThumbnailPath != null)
          'videoThumbnailPath': videoThumbnailPath,
        if (announcementColor != null) 'announcementColor': announcementColor,
        'ownerId': ownerId,
        'keywords': keywords,
        'createdAtMs': createdAtMs,
        'isFeatured': isFeatured,
        'isNegotiable': isNegotiable,
        'status': status.name,
        'visibility': visibility.name,
        if (shopId != null) 'shopId': shopId,
        'condition': condition,
        if (brand != null) 'brand': brand,
        if (whatsappPhone != null) 'whatsappPhone': whatsappPhone,
        'sameAsContactWhatsapp': sameAsContactWhatsapp,
        if (latitude != null) 'latitude': latitude,
        if (longitude != null) 'longitude': longitude,
        'listingLanguage': listingLanguage,
        if (titleUr != null) 'titleUr': titleUr,
        if (descriptionUr != null) 'descriptionUr': descriptionUr,
        if (videoDurationSeconds != null)
          'videoDurationSeconds': videoDurationSeconds,
        'viewsCount': viewsCount,
        'chatOnly': chatOnly,
        'hidePhone': hidePhone,
        if (attributes.isNotEmpty) 'attributes': attributes,
      };

  factory ListingItem.fromJson(Map<String, dynamic> json) {
    final statusName = json['status'] as String? ?? 'active';
    final status = PostStatus.values.firstWhere(
      (s) => s.name == statusName,
      orElse: () => PostStatus.active,
    );
    final visibilityName = json['visibility'] as String? ?? 'marketplace';
    final visibility = ListingVisibility.values.firstWhere(
      (v) => v.name == visibilityName,
      orElse: () => ListingVisibility.marketplace,
    );
    return ListingItem(
      id: json['id'] as String? ?? '',
      title: json['title'] as String? ?? '',
      pricePkr: (json['pricePkr'] as num?)?.toInt() ?? 0,
      category: json['category'] as String? ?? 'Other',
      subcategory: json['subcategory'] as String?,
      province: json['province'] as String? ?? 'KPK',
      district: json['district'] as String? ?? 'Lakki Marwat',
      area: json['area'] as String? ?? 'Lakki City',
      timeAgo: json['timeAgo'] as String? ?? 'Just now',
      postedLabel: json['postedLabel'] as String? ?? 'Posted Just now',
      description: json['description'] as String? ?? '',
      sellerName: json['sellerName'] as String? ?? 'User',
      sellerPhone: json['sellerPhone'] as String? ?? '',
      sellerSince: json['sellerSince'] as String? ?? 'Member since 2024',
      images: (json['images'] as List<dynamic>?)
              ?.map((e) => e.toString())
              .toList() ??
          const ['assets/images/onboarding_bike.jpg'],
      videoUrl: json['videoUrl'] as String?,
      videoThumbnailPath: json['videoThumbnailPath'] as String?,
      announcementColor: (json['announcementColor'] as num?)?.toInt(),
      ownerId: json['ownerId'] as String? ?? '',
      keywords: (json['keywords'] as List<dynamic>?)
              ?.map((e) => e.toString())
              .toList() ??
          const [],
      createdAtMs: (json['createdAtMs'] as num?)?.toInt() ?? 0,
      isFeatured: json['isFeatured'] as bool? ?? false,
      isNegotiable: json['isNegotiable'] as bool? ?? true,
      status: status,
      visibility: visibility,
      shopId: json['shopId'] as String?,
      condition: json['condition'] as String? ?? 'New',
      brand: json['brand'] as String?,
      whatsappPhone: json['whatsappPhone'] as String?,
      sameAsContactWhatsapp: json['sameAsContactWhatsapp'] as bool? ?? true,
      latitude: (json['latitude'] as num?)?.toDouble(),
      longitude: (json['longitude'] as num?)?.toDouble(),
      listingLanguage: json['listingLanguage'] as String? ?? 'en',
      titleUr: json['titleUr'] as String?,
      descriptionUr: json['descriptionUr'] as String?,
      videoDurationSeconds:
          (json['videoDurationSeconds'] as num?)?.toInt(),
      chatOnly: json['chatOnly'] as bool? ?? false,
      hidePhone: json['hidePhone'] as bool? ?? false,
      viewsCount: (json['viewsCount'] as num?)?.toInt() ?? 0,
      attributes: (json['attributes'] as Map<String, dynamic>?)?.map(
            (k, v) => MapEntry(k, v.toString()),
          ) ??
          const {},
    );
  }

  ListingItem copyWith({
    String? title,
    int? pricePkr,
    String? category,
    String? subcategory,
    String? province,
    String? district,
    String? area,
    String? description,
    List<String>? images,
    String? videoUrl,
    String? videoThumbnailPath,
    bool clearVideo = false,
    int? announcementColor,
    bool? isNegotiable,
    String? sellerPhone,
    PostStatus? status,
    ListingVisibility? visibility,
    String? shopId,
    String? condition,
    String? brand,
    String? whatsappPhone,
    bool? sameAsContactWhatsapp,
    double? latitude,
    double? longitude,
    String? listingLanguage,
    String? titleUr,
    String? descriptionUr,
    int? videoDurationSeconds,
    int? viewsCount,
    bool? chatOnly,
    bool? hidePhone,
    Map<String, String>? attributes,
  }) {
    return ListingItem(
      id: id,
      title: title ?? this.title,
      pricePkr: pricePkr ?? this.pricePkr,
      category: category ?? this.category,
      subcategory: subcategory ?? this.subcategory,
      province: province ?? this.province,
      district: district ?? this.district,
      area: area ?? this.area,
      timeAgo: timeAgo,
      postedLabel: postedLabel,
      description: description ?? this.description,
      sellerName: sellerName,
      sellerPhone: sellerPhone ?? this.sellerPhone,
      sellerSince: sellerSince,
      images: images ?? this.images,
      videoUrl: clearVideo ? null : (videoUrl ?? this.videoUrl),
      videoThumbnailPath:
          clearVideo ? null : (videoThumbnailPath ?? this.videoThumbnailPath),
      announcementColor: announcementColor ?? this.announcementColor,
      ownerId: ownerId,
      keywords: keywords,
      createdAtMs: createdAtMs,
      isFeatured: isFeatured,
      isNegotiable: isNegotiable ?? this.isNegotiable,
      status: status ?? this.status,
      visibility: visibility ?? this.visibility,
      shopId: shopId ?? this.shopId,
      condition: condition ?? this.condition,
      brand: brand ?? this.brand,
      whatsappPhone: whatsappPhone ?? this.whatsappPhone,
      sameAsContactWhatsapp:
          sameAsContactWhatsapp ?? this.sameAsContactWhatsapp,
      latitude: latitude ?? this.latitude,
      longitude: longitude ?? this.longitude,
      listingLanguage: listingLanguage ?? this.listingLanguage,
      titleUr: titleUr ?? this.titleUr,
      descriptionUr: descriptionUr ?? this.descriptionUr,
      videoDurationSeconds:
          videoDurationSeconds ?? this.videoDurationSeconds,
      viewsCount: viewsCount ?? this.viewsCount,
      chatOnly: chatOnly ?? this.chatOnly,
      hidePhone: hidePhone ?? this.hidePhone,
      attributes: attributes ?? this.attributes,
    );
  }
}

class ChatMessage {
  const ChatMessage({
    required this.text,
    required this.time,
    required this.isMe,
  });

  final String text;
  final String time;
  final bool isMe;
}

class ChatThread {
  const ChatThread({
    required this.id,
    required this.peerName,
    required this.lastMessage,
    required this.time,
    required this.unreadCount,
    required this.listing,
    required this.messages,
    this.peerId = '',
  });

  final String id;
  final String peerName;
  final String lastMessage;
  final String time;
  final int unreadCount;
  final ListingItem listing;
  final List<ChatMessage> messages;
  final String peerId;

  String get effectivePeerId =>
      peerId.isNotEmpty ? peerId : ListingItem._normalizeId(peerName);

  ChatThread copyWith({
    String? lastMessage,
    String? time,
    int? unreadCount,
    List<ChatMessage>? messages,
  }) {
    return ChatThread(
      id: id,
      peerName: peerName,
      lastMessage: lastMessage ?? this.lastMessage,
      time: time ?? this.time,
      unreadCount: unreadCount ?? this.unreadCount,
      listing: listing,
      messages: messages ?? this.messages,
      peerId: peerId,
    );
  }
}

enum ReportReason {
  fraud,
  fakeListing,
  harassment,
  spam,
  inappropriateContent,
  other,
}

class UserReport {
  const UserReport({
    required this.id,
    required this.reporterId,
    required this.reportedUserId,
    required this.reportedUserName,
    required this.reason,
    required this.details,
    required this.threadId,
    required this.createdAtIso,
  });

  final String id;
  final String reporterId;
  final String reportedUserId;
  final String reportedUserName;
  final ReportReason reason;
  final String details;
  final String threadId;
  final String createdAtIso;

  Map<String, dynamic> toJson() => {
        'id': id,
        'reporterId': reporterId,
        'reportedUserId': reportedUserId,
        'reportedUserName': reportedUserName,
        'reason': reason.name,
        'details': details,
        'threadId': threadId,
        'createdAtIso': createdAtIso,
      };

  factory UserReport.fromJson(Map<String, dynamic> json) {
    final reasonName = json['reason'] as String? ?? 'other';
    final reason = ReportReason.values.firstWhere(
      (r) => r.name == reasonName,
      orElse: () => ReportReason.other,
    );
    return UserReport(
      id: json['id'] as String? ?? '',
      reporterId: json['reporterId'] as String? ?? '',
      reportedUserId: json['reportedUserId'] as String? ?? '',
      reportedUserName: json['reportedUserName'] as String? ?? '',
      reason: reason,
      details: json['details'] as String? ?? '',
      threadId: json['threadId'] as String? ?? '',
      createdAtIso: json['createdAtIso'] as String? ?? '',
    );
  }
}

enum NotificationKind { message, approved, payment, rejected, account }

class AppNotification {
  const AppNotification({
    required this.id,
    required this.title,
    required this.body,
    required this.time,
    required this.kind,
    this.isUnread = false,
  });

  final String id;
  final String title;
  final String body;
  final String time;
  final NotificationKind kind;
  final bool isUnread;

  AppNotification copyWith({bool? isUnread}) {
    return AppNotification(
      id: id,
      title: title,
      body: body,
      time: time,
      kind: kind,
      isUnread: isUnread ?? this.isUnread,
    );
  }
}

class CategoryItem {
  const CategoryItem({required this.label, required this.icon});

  final String label;
  final IconData icon;
}
