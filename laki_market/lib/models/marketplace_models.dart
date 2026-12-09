import 'package:flutter/material.dart';

enum PostStatus {
  active,
  pendingApproval,
  pendingPayment,
  draft,
  rejected,
  sold,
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
    this.announcementColor,
    this.ownerId = '',
    this.keywords = const [],
    this.createdAtMs = 0,
    this.isFeatured = false,
    this.isNegotiable = true,
    this.status = PostStatus.active,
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
  final int? announcementColor;
  final String ownerId;
  final List<String> keywords;
  final int createdAtMs;
  final bool isFeatured;
  final bool isNegotiable;
  final PostStatus status;

  String get effectiveOwnerId =>
      ownerId.isNotEmpty ? ownerId : _normalizeId(sellerName);

  static String _normalizeId(String name) =>
      name.trim().toLowerCase().replaceAll(RegExp(r'\s+'), '_');

  String get primaryImage => images.isNotEmpty ? images.first : '';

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
        if (announcementColor != null) 'announcementColor': announcementColor,
        'ownerId': ownerId,
        'keywords': keywords,
        'createdAtMs': createdAtMs,
        'isFeatured': isFeatured,
        'isNegotiable': isNegotiable,
        'status': status.name,
      };

  factory ListingItem.fromJson(Map<String, dynamic> json) {
    final statusName = json['status'] as String? ?? 'active';
    final status = PostStatus.values.firstWhere(
      (s) => s.name == statusName,
      orElse: () => PostStatus.active,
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
    bool clearVideo = false,
    int? announcementColor,
    bool? isNegotiable,
    String? sellerPhone,
    PostStatus? status,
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
      announcementColor: announcementColor ?? this.announcementColor,
      ownerId: ownerId,
      keywords: keywords,
      createdAtMs: createdAtMs,
      isFeatured: isFeatured,
      isNegotiable: isNegotiable ?? this.isNegotiable,
      status: status ?? this.status,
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
