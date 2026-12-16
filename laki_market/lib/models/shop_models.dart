enum ShopApprovalStatus {
  pending,
  approved,
  rejected,
}

enum ShopSubscriptionStatus {
  pending,
  active,
  expired,
  suspended,
  rejected,
}

enum PaymentPurposeType {
  shopApplication,
  shopRenewal,
  paidAd,
}

enum PaymentVerificationStatus {
  pending,
  verified,
  rejected,
}

enum ShopVerificationStatus {
  notSubmitted,
  pending,
  verified,
  rejected,
}

class ShopReview {
  const ShopReview({
    required this.id,
    required this.shopId,
    required this.reviewerId,
    required this.reviewerName,
    required this.rating,
    required this.comment,
    this.productTitle,
    this.ownerReply,
    this.ownerRepliedAtMs,
    required this.createdAtMs,
  });

  final String id;
  final String shopId;
  final String reviewerId;
  final String reviewerName;
  final int rating;
  final String comment;
  final String? productTitle;
  final String? ownerReply;
  final int? ownerRepliedAtMs;
  final int createdAtMs;

  ShopReview copyWith({
    String? ownerReply,
    int? ownerRepliedAtMs,
  }) =>
      ShopReview(
        id: id,
        shopId: shopId,
        reviewerId: reviewerId,
        reviewerName: reviewerName,
        rating: rating,
        comment: comment,
        productTitle: productTitle,
        ownerReply: ownerReply ?? this.ownerReply,
        ownerRepliedAtMs: ownerRepliedAtMs ?? this.ownerRepliedAtMs,
        createdAtMs: createdAtMs,
      );

  Map<String, dynamic> toJson() => {
        'id': id,
        'shopId': shopId,
        'reviewerId': reviewerId,
        'reviewerName': reviewerName,
        'rating': rating,
        'comment': comment,
        if (productTitle != null) 'productTitle': productTitle,
        if (ownerReply != null) 'ownerReply': ownerReply,
        if (ownerRepliedAtMs != null) 'ownerRepliedAtMs': ownerRepliedAtMs,
        'createdAtMs': createdAtMs,
      };

  factory ShopReview.fromJson(Map<String, dynamic> json) => ShopReview(
        id: json['id'] as String? ?? '',
        shopId: json['shopId'] as String? ?? '',
        reviewerId: json['reviewerId'] as String? ?? '',
        reviewerName: json['reviewerName'] as String? ?? 'User',
        rating: ((json['rating'] as num?)?.toInt() ?? 5).clamp(1, 5),
        comment: json['comment'] as String? ?? '',
        productTitle: json['productTitle'] as String?,
        ownerReply: json['ownerReply'] as String?,
        ownerRepliedAtMs: (json['ownerRepliedAtMs'] as num?)?.toInt(),
        createdAtMs: (json['createdAtMs'] as num?)?.toInt() ?? 0,
      );
}

class PromotionPackage {
  const PromotionPackage({
    required this.id,
    required this.name,
    required this.pricePkr,
    required this.durationDays,
  });

  final String id;
  final String name;
  final int pricePkr;
  final int durationDays;
}

class ListingPromotionRecord {
  const ListingPromotionRecord({
    required this.id,
    required this.listingId,
    required this.packageId,
    required this.amountPkr,
    required this.durationDays,
    required this.status,
    required this.referenceCode,
    required this.proofPath,
    this.startsAtMs,
    this.expiresAtMs,
    required this.createdAtMs,
  });

  final String id;
  final String listingId;
  final String packageId;
  final int amountPkr;
  final int durationDays;
  final String status; // 'pending' | 'active' | 'expired' | 'rejected'
  final String referenceCode;
  final String proofPath;
  final int? startsAtMs;
  final int? expiresAtMs;
  final int createdAtMs;
}

class ReferralRecord {
  const ReferralRecord({
    required this.id,
    required this.referredName,
    required this.rewarded,
    required this.createdAtMs,
  });

  final String id;
  final String referredName;
  final bool rewarded;
  final int createdAtMs;
}

class ShopSubscriptionRecord {
  const ShopSubscriptionRecord({
    required this.id,
    required this.shopId,
    this.amountPkr = 300,
    this.durationDays = 30,
    required this.status,
    this.isRenewal = false,
    this.startsAtMs,
    this.expiresAtMs,
    required this.referenceCode,
    required this.receiptPath,
    required this.createdAtMs,
    this.rejectionReason,
  });

  final String id;
  final String shopId;
  final int amountPkr;
  final int durationDays;
  final ShopSubscriptionStatus status;
  final bool isRenewal;
  final int? startsAtMs;
  final int? expiresAtMs;
  final String referenceCode;
  final String receiptPath;
  final int createdAtMs;
  final String? rejectionReason;

  ShopSubscriptionRecord copyWith({
    ShopSubscriptionStatus? status,
    int? startsAtMs,
    int? expiresAtMs,
    String? rejectionReason,
  }) {
    return ShopSubscriptionRecord(
      id: id,
      shopId: shopId,
      amountPkr: amountPkr,
      durationDays: durationDays,
      status: status ?? this.status,
      isRenewal: isRenewal,
      startsAtMs: startsAtMs ?? this.startsAtMs,
      expiresAtMs: expiresAtMs ?? this.expiresAtMs,
      referenceCode: referenceCode,
      receiptPath: receiptPath,
      createdAtMs: createdAtMs,
      rejectionReason: rejectionReason ?? this.rejectionReason,
    );
  }

  Map<String, dynamic> toJson() => {
        'id': id,
        'shopId': shopId,
        'amountPkr': amountPkr,
        'durationDays': durationDays,
        'status': status.name,
        'isRenewal': isRenewal,
        if (startsAtMs != null) 'startsAtMs': startsAtMs,
        if (expiresAtMs != null) 'expiresAtMs': expiresAtMs,
        'referenceCode': referenceCode,
        'receiptPath': receiptPath,
        'createdAtMs': createdAtMs,
        if (rejectionReason != null) 'rejectionReason': rejectionReason,
      };

  factory ShopSubscriptionRecord.fromJson(Map<String, dynamic> json) {
    final statusName = json['status'] as String? ?? 'pending';
    return ShopSubscriptionRecord(
      id: json['id'] as String? ?? '',
      shopId: json['shopId'] as String? ?? '',
      amountPkr: (json['amountPkr'] as num?)?.toInt() ?? 300,
      durationDays: (json['durationDays'] as num?)?.toInt() ?? 30,
      status: ShopSubscriptionStatus.values.firstWhere(
        (e) => e.name == statusName,
        orElse: () => ShopSubscriptionStatus.pending,
      ),
      isRenewal: json['isRenewal'] as bool? ?? false,
      startsAtMs: (json['startsAtMs'] as num?)?.toInt(),
      expiresAtMs: (json['expiresAtMs'] as num?)?.toInt(),
      referenceCode: json['referenceCode'] as String? ?? '',
      receiptPath: json['receiptPath'] as String? ?? '',
      createdAtMs: (json['createdAtMs'] as num?)?.toInt() ?? 0,
      rejectionReason: json['rejectionReason'] as String?,
    );
  }
}

class PaymentTransactionRecord {
  const PaymentTransactionRecord({
    required this.id,
    required this.userId,
    required this.purpose,
    required this.targetId,
    required this.targetTitle,
    required this.amountPkr,
    required this.referenceCode,
    required this.receiptPath,
    required this.status,
    required this.createdAtMs,
    this.rejectionReason,
  });

  final String id;
  final String userId;
  final PaymentPurposeType purpose;
  final String targetId;
  final String targetTitle;
  final int amountPkr;
  final String referenceCode;
  final String receiptPath;
  final PaymentVerificationStatus status;
  final int createdAtMs;
  final String? rejectionReason;

  PaymentTransactionRecord copyWith({
    PaymentVerificationStatus? status,
    String? rejectionReason,
  }) {
    return PaymentTransactionRecord(
      id: id,
      userId: userId,
      purpose: purpose,
      targetId: targetId,
      targetTitle: targetTitle,
      amountPkr: amountPkr,
      referenceCode: referenceCode,
      receiptPath: receiptPath,
      status: status ?? this.status,
      createdAtMs: createdAtMs,
      rejectionReason: rejectionReason ?? this.rejectionReason,
    );
  }

  Map<String, dynamic> toJson() => {
        'id': id,
        'userId': userId,
        'purpose': purpose.name,
        'targetId': targetId,
        'targetTitle': targetTitle,
        'amountPkr': amountPkr,
        'referenceCode': referenceCode,
        'receiptPath': receiptPath,
        'status': status.name,
        'createdAtMs': createdAtMs,
        if (rejectionReason != null) 'rejectionReason': rejectionReason,
      };

  factory PaymentTransactionRecord.fromJson(Map<String, dynamic> json) {
    final purposeName = json['purpose'] as String? ?? 'paidAd';
    final statusName = json['status'] as String? ?? 'pending';
    return PaymentTransactionRecord(
      id: json['id'] as String? ?? '',
      userId: json['userId'] as String? ?? '',
      purpose: PaymentPurposeType.values.firstWhere(
        (e) => e.name == purposeName,
        orElse: () => PaymentPurposeType.paidAd,
      ),
      targetId: json['targetId'] as String? ?? '',
      targetTitle: json['targetTitle'] as String? ?? '',
      amountPkr: (json['amountPkr'] as num?)?.toInt() ?? 0,
      referenceCode: json['referenceCode'] as String? ?? '',
      receiptPath: json['receiptPath'] as String? ?? '',
      status: PaymentVerificationStatus.values.firstWhere(
        (e) => e.name == statusName,
        orElse: () => PaymentVerificationStatus.pending,
      ),
      createdAtMs: (json['createdAtMs'] as num?)?.toInt() ?? 0,
      rejectionReason: json['rejectionReason'] as String?,
    );
  }
}

abstract final class ShopCategories {
  static const List<String> all = [
    'All',
    'Mobiles',
    'Property',
    'Electronics & Home Appliances',
    'Business, Industrial & Agriculture',
    'Services',
    'Jobs',
    'Animals',
    'Furniture & Home Decor',
    'Fashion & Beauty',
    'Books, Sports & Hobbies',
    'Kids',
    'Other',
  ];

  static const List<String> selectable = [
    'Mobiles',
    'Property',
    'Electronics & Home Appliances',
    'Business, Industrial & Agriculture',
    'Services',
    'Jobs',
    'Animals',
    'Furniture & Home Decor',
    'Fashion & Beauty',
    'Books, Sports & Hobbies',
    'Kids',
    'Other',
  ];

  static String imageFor(String category) {
    switch (category) {
      case 'Mobiles':
        return 'assets/images/categories/cat_mobiles.jpg';
      case 'Electronics':
      case 'Electronics & Home Appliances':
        return 'assets/images/categories/cat_electronics.jpg';
      case 'Property':
      case 'Property for Sale':
        return 'assets/images/categories/cat_property.jpg';
      case 'Property for Rent':
        return 'assets/images/products/property_house.jpg';
      case 'Clothing':
      case 'Fashion':
      case 'Shoes':
      case 'Beauty':
      case 'Fashion & Beauty':
        return 'assets/images/categories/cat_clothing.jpg';
      case 'Furniture':
      case 'Home':
      case 'Furniture & Home Decor':
        return 'assets/images/categories/cat_furniture.png';
      case 'Grocery':
      case 'Agriculture':
      case 'Business, Industrial & Agriculture':
        return 'assets/images/categories/cat_agriculture.jpg';
      case 'Services':
        return 'assets/images/categories/cat_services.jpg';
      case 'Jobs':
        return 'assets/images/categories/cat_jobs.png';
      case 'Animals':
        return 'assets/images/categories/cat_animals.png';
      case 'Books & Sports':
      case 'Books, Sports & Hobbies':
        return 'assets/images/categories/cat_books_sports.jpg';
      case 'Kids':
        return 'assets/images/categories/cat_kids.jpg';
      case 'Other':
      default:
        return 'assets/images/categories/cat_other.jpg';
    }
  }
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
    this.verificationStatus = ShopVerificationStatus.notSubmitted,
    this.verificationRejectionReason,
    this.createdAtMs = 0,
    this.subscriptionStatus = ShopSubscriptionStatus.pending,
    this.subscriptionStartedAtMs,
    this.subscriptionExpiresAtMs,
    this.isTemporarilyDeactivated = false,
    this.paymentReferenceCode,
    this.paymentReceiptPath,
    this.rejectionReason,
    this.subscriptionHistory = const [],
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
  final ShopVerificationStatus verificationStatus;
  final String? verificationRejectionReason;
  final int createdAtMs;
  final ShopSubscriptionStatus subscriptionStatus;
  final int? subscriptionStartedAtMs;
  final int? subscriptionExpiresAtMs;
  final bool isTemporarilyDeactivated;
  final String? paymentReferenceCode;
  final String? paymentReceiptPath;
  final String? rejectionReason;
  final List<ShopSubscriptionRecord> subscriptionHistory;

  bool get isApproved => approvalStatus == ShopApprovalStatus.approved;
  bool get showVerifiedBadge => isApproved && isVerified;

  bool get isSubscriptionActive {
    if (!isApproved || isTemporarilyDeactivated) return false;
    if (subscriptionStatus != ShopSubscriptionStatus.active) return false;
    if (subscriptionExpiresAtMs == null) return false;
    return subscriptionExpiresAtMs! > DateTime.now().millisecondsSinceEpoch;
  }

  int get daysRemaining {
    if (subscriptionExpiresAtMs == null) return 0;
    final diff = subscriptionExpiresAtMs! - DateTime.now().millisecondsSinceEpoch;
    if (diff <= 0) return 0;
    return (diff / Duration.millisecondsPerDay).ceil();
  }

  bool get isExpiringSoon => isSubscriptionActive && daysRemaining <= 7;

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
    ShopVerificationStatus? verificationStatus,
    String? verificationRejectionReason,
    bool clearVerificationRejectionReason = false,
    ShopSubscriptionStatus? subscriptionStatus,
    int? subscriptionStartedAtMs,
    int? subscriptionExpiresAtMs,
    bool? isTemporarilyDeactivated,
    String? paymentReferenceCode,
    String? paymentReceiptPath,
    String? rejectionReason,
    List<ShopSubscriptionRecord>? subscriptionHistory,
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
      verificationStatus: verificationStatus ?? this.verificationStatus,
      verificationRejectionReason: clearVerificationRejectionReason
          ? null
          : (verificationRejectionReason ?? this.verificationRejectionReason),
      createdAtMs: createdAtMs,
      subscriptionStatus: subscriptionStatus ?? this.subscriptionStatus,
      subscriptionStartedAtMs:
          subscriptionStartedAtMs ?? this.subscriptionStartedAtMs,
      subscriptionExpiresAtMs:
          subscriptionExpiresAtMs ?? this.subscriptionExpiresAtMs,
      isTemporarilyDeactivated:
          isTemporarilyDeactivated ?? this.isTemporarilyDeactivated,
      paymentReferenceCode: paymentReferenceCode ?? this.paymentReferenceCode,
      paymentReceiptPath: paymentReceiptPath ?? this.paymentReceiptPath,
      rejectionReason: rejectionReason ?? this.rejectionReason,
      subscriptionHistory: subscriptionHistory ?? this.subscriptionHistory,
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
        'verificationStatus': verificationStatus.name,
        if (verificationRejectionReason != null)
          'verificationRejectionReason': verificationRejectionReason,
        'createdAtMs': createdAtMs,
        'subscriptionStatus': subscriptionStatus.name,
        if (subscriptionStartedAtMs != null)
          'subscriptionStartedAtMs': subscriptionStartedAtMs,
        if (subscriptionExpiresAtMs != null)
          'subscriptionExpiresAtMs': subscriptionExpiresAtMs,
        'isTemporarilyDeactivated': isTemporarilyDeactivated,
        if (paymentReferenceCode != null)
          'paymentReferenceCode': paymentReferenceCode,
        if (paymentReceiptPath != null)
          'paymentReceiptPath': paymentReceiptPath,
        if (rejectionReason != null) 'rejectionReason': rejectionReason,
        'subscriptionHistory':
            subscriptionHistory.map((e) => e.toJson()).toList(),
      };

  factory ShopModel.fromJson(Map<String, dynamic> json) {
    final statusName = json['approvalStatus'] as String? ?? 'pending';
    final status = ShopApprovalStatus.values.firstWhere(
      (e) => e.name == statusName,
      orElse: () => ShopApprovalStatus.pending,
    );
    final subStatusName = json['subscriptionStatus'] as String?;
    final subStatus = subStatusName != null
        ? ShopSubscriptionStatus.values.firstWhere(
            (e) => e.name == subStatusName,
            orElse: () => ShopSubscriptionStatus.pending,
          )
        : (status == ShopApprovalStatus.approved
            ? ShopSubscriptionStatus.active
            : ShopSubscriptionStatus.pending);
    final rawExpiresAt = (json['subscriptionExpiresAtMs'] as num?)?.toInt();
    final expiresAtMs = rawExpiresAt ??
        (subStatus == ShopSubscriptionStatus.active
            ? DateTime.now()
                .add(const Duration(days: 30))
                .millisecondsSinceEpoch
            : null);
    final verStatusName = json['verificationStatus'] as String?;
    final isVer = json['isVerified'] as bool? ?? false;
    final verStatus = verStatusName != null
        ? ShopVerificationStatus.values.firstWhere(
            (e) => e.name == verStatusName,
            orElse: () => isVer
                ? ShopVerificationStatus.verified
                : ShopVerificationStatus.notSubmitted,
          )
        : (isVer
            ? ShopVerificationStatus.verified
            : ShopVerificationStatus.notSubmitted);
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
      isVerified: isVer,
      verificationStatus: verStatus,
      verificationRejectionReason:
          json['verificationRejectionReason'] as String?,
      createdAtMs: (json['createdAtMs'] as num?)?.toInt() ?? 0,
      subscriptionStatus: subStatus,
      subscriptionStartedAtMs:
          (json['subscriptionStartedAtMs'] as num?)?.toInt(),
      subscriptionExpiresAtMs: expiresAtMs,
      isTemporarilyDeactivated:
          json['isTemporarilyDeactivated'] as bool? ?? false,
      paymentReferenceCode: json['paymentReferenceCode'] as String?,
      paymentReceiptPath: json['paymentReceiptPath'] as String?,
      rejectionReason: json['rejectionReason'] as String?,
      subscriptionHistory: (json['subscriptionHistory'] as List<dynamic>? ?? [])
          .whereType<Map<String, dynamic>>()
          .map(ShopSubscriptionRecord.fromJson)
          .toList(),
    );
  }
}
