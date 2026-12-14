enum ShopApprovalStatus {
  pending,
  approved,
  rejected,
}

abstract final class ShopCategories {
  static const List<String> all = [
    'All',
    'Electronics',
    'Fashion',
    'Home',
    'Beauty',
    'Other',
  ];

  static const List<String> selectable = [
    'Electronics',
    'Fashion',
    'Home',
    'Beauty',
    'Other',
  ];
}

class ShopModel {
  const ShopModel({
    required this.id,
    required this.ownerId,
    required this.ownerName,
    required this.name,
    required this.category,
    required this.city,
    this.address,
    required this.description,
    required this.contactNumber,
    this.logoImage = '',
    this.coverImage = '',
    this.linkedListingIds = const [],
    this.approvalStatus = ShopApprovalStatus.pending,
    this.isVerified = false,
    this.createdAtMs = 0,
  });

  final String id;
  final String ownerId;
  final String ownerName;
  final String name;
  final String category;
  final String city;
  final String? address;
  final String description;
  final String contactNumber;
  final String logoImage;
  final String coverImage;
  final List<String> linkedListingIds;
  final ShopApprovalStatus approvalStatus;
  final bool isVerified;
  final int createdAtMs;

  bool get isApproved => approvalStatus == ShopApprovalStatus.approved;
  bool get showVerifiedBadge => isApproved && isVerified;

  ShopModel copyWith({
    String? name,
    String? category,
    String? city,
    String? address,
    String? description,
    String? contactNumber,
    String? logoImage,
    String? coverImage,
    List<String>? linkedListingIds,
    ShopApprovalStatus? approvalStatus,
    bool? isVerified,
  }) {
    return ShopModel(
      id: id,
      ownerId: ownerId,
      ownerName: ownerName,
      name: name ?? this.name,
      category: category ?? this.category,
      city: city ?? this.city,
      address: address ?? this.address,
      description: description ?? this.description,
      contactNumber: contactNumber ?? this.contactNumber,
      logoImage: logoImage ?? this.logoImage,
      coverImage: coverImage ?? this.coverImage,
      linkedListingIds: linkedListingIds ?? this.linkedListingIds,
      approvalStatus: approvalStatus ?? this.approvalStatus,
      isVerified: isVerified ?? this.isVerified,
      createdAtMs: createdAtMs,
    );
  }

  Map<String, dynamic> toJson() => {
        'id': id,
        'ownerId': ownerId,
        'ownerName': ownerName,
        'name': name,
        'category': category,
        'city': city,
        if (address != null) 'address': address,
        'description': description,
        'contactNumber': contactNumber,
        'logoImage': logoImage,
        'coverImage': coverImage,
        'linkedListingIds': linkedListingIds,
        'approvalStatus': approvalStatus.name,
        'isVerified': isVerified,
        'createdAtMs': createdAtMs,
      };

  factory ShopModel.fromJson(Map<String, dynamic> json) {
    final statusName = json['approvalStatus'] as String? ?? 'pending';
    final status = ShopApprovalStatus.values.firstWhere(
      (e) => e.name == statusName,
      orElse: () => ShopApprovalStatus.pending,
    );
    return ShopModel(
      id: json['id'] as String,
      ownerId: json['ownerId'] as String? ?? '',
      ownerName: json['ownerName'] as String? ?? '',
      name: json['name'] as String,
      category: json['category'] as String? ?? 'Other',
      city: json['city'] as String? ?? '',
      address: json['address'] as String?,
      description: json['description'] as String? ?? '',
      contactNumber: json['contactNumber'] as String? ?? '',
      logoImage: json['logoImage'] as String? ?? '',
      coverImage: json['coverImage'] as String? ?? '',
      linkedListingIds: (json['linkedListingIds'] as List<dynamic>? ?? [])
          .map((e) => e.toString())
          .toList(),
      approvalStatus: status,
      isVerified: json['isVerified'] as bool? ?? false,
      createdAtMs: (json['createdAtMs'] as num?)?.toInt() ?? 0,
    );
  }
}
