import 'dart:convert';
import 'package:flutter/material.dart';
import 'package:shared_preferences/shared_preferences.dart';

import '../data/pakistan_locations.dart';
import '../models/banner_models.dart';
import '../models/marketplace_models.dart';
import '../models/shop_models.dart';

class AuthSession {
  const AuthSession({
    required this.token,
    required this.userId,
    required this.userName,
    required this.userPhone,
    required this.userEmail,
    required this.expiresAtMs,
    this.revoked = false,
  });

  final String token;
  final String userId;
  final String userName;
  final String userPhone;
  final String userEmail;
  final int expiresAtMs;
  final bool revoked;

  bool get isValid =>
      token.isNotEmpty &&
      userId.isNotEmpty &&
      !revoked &&
      DateTime.now().millisecondsSinceEpoch < expiresAtMs;

  Map<String, dynamic> toJson() => {
        'token': token,
        'userId': userId,
        'userName': userName,
        'userPhone': userPhone,
        'userEmail': userEmail,
        'expiresAtMs': expiresAtMs,
        'revoked': revoked,
      };

  factory AuthSession.fromJson(Map<String, dynamic> json) => AuthSession(
        token: json['token'] as String? ?? '',
        userId: json['userId'] as String? ?? '',
        userName: json['userName'] as String? ?? '',
        userPhone: json['userPhone'] as String? ?? '',
        userEmail: json['userEmail'] as String? ?? '',
        expiresAtMs: json['expiresAtMs'] as int? ?? 0,
        revoked: json['revoked'] as bool? ?? false,
      );
}

class BackendActionResult {
  const BackendActionResult({required this.success, this.errorKey});

  final bool success;
  final String? errorKey;
}

/// Persistent local backend & security service backed by SharedPreferences.
///
/// Never stores plain-text passwords; persists only opaque session tokens,
/// user profile metadata, settings, location preferences, search history,
/// blocked users, and moderation reports.
class BackendService {
  static const _kSessionKey = 'lakki_auth_session_v1';
  static const _kOnboardingKey = 'lakki_has_seen_onboarding_v1';
  static const _kIsUrduKey = 'lakki_is_urdu_v1';
  static const _kThemeModeKey = 'lakki_theme_mode_v1';
  static const _kLocationKey = 'lakki_selected_location_v1';
  static const _kSearchHistoryKey = 'lakki_search_history_v1';
  static const _kBlockedUsersKey = 'lakki_blocked_users_v1';
  static const _kReportsKey = 'lakki_user_reports_v1';
  static const _kNotificationsEnabledKey = 'lakki_notifications_enabled_v1';
  static const _kPrivacySettingsKey = 'lakki_privacy_settings_v1';
  static const _kCustomListingsKey = 'lakki_custom_listings_v1';
  static const _kUserPhotoPathKey = 'lakki_user_photo_path_v1';
  static const _kShopsKey = 'lakki_shops_v1';
  static const _kUserQuotaPrefix = 'lakki_user_free_ads_used_v1_';
  static const _kUserSavedPrefix = 'lakki_user_saved_ids_v1_';
  static const _kPaymentsKey = 'lakki_payment_transactions_v1';
  static const _kShopReviewsKey = 'lakki_shop_reviews_v1';
  static const _kBannersKey = 'lakki_promo_banners_v1';

  static const int maxImagesPerPost = 15;
  static const Duration maxVideoDuration = Duration(minutes: 5);
  static const List<String> allowedImageExtensions = [
    '.jpg',
    '.jpeg',
    '.png',
    '.webp',
    '.heic',
  ];
  static const List<String> allowedVideoExtensions = [
    '.mp4',
    '.mov',
    '.m4v',
    '.webm',
    '.3gp',
  ];

  SharedPreferences? _prefs;

  Future<SharedPreferences> _getPrefs() async {
    return _prefs ??= await SharedPreferences.getInstance();
  }

  Future<AuthSession?> loadSession() async {
    final prefs = await _getPrefs();
    final raw = prefs.getString(_kSessionKey);
    if (raw == null || raw.isEmpty) return null;
    try {
      final decoded = jsonDecode(raw) as Map<String, dynamic>;
      return AuthSession.fromJson(decoded);
    } catch (_) {
      return null;
    }
  }

  Future<AuthSession> createSession({
    required String userId,
    required String userName,
    required String userPhone,
    required String userEmail,
    Duration ttl = const Duration(days: 30),
  }) async {
    final now = DateTime.now().millisecondsSinceEpoch;
    final token = 'lkm_${now}_${userId.hashCode.abs()}';
    final session = AuthSession(
      token: token,
      userId: userId,
      userName: userName,
      userPhone: userPhone,
      userEmail: userEmail,
      expiresAtMs: now + ttl.inMilliseconds,
    );
    final prefs = await _getPrefs();
    await prefs.setString(_kSessionKey, jsonEncode(session.toJson()));
    await prefs.setBool(_kOnboardingKey, true);
    return session;
  }

  Future<void> clearSession() async {
    final prefs = await _getPrefs();
    await prefs.remove(_kSessionKey);
  }

  Future<bool> loadHasSeenOnboarding() async {
    final prefs = await _getPrefs();
    return prefs.getBool(_kOnboardingKey) ?? false;
  }

  Future<void> saveHasSeenOnboarding(bool seen) async {
    final prefs = await _getPrefs();
    await prefs.setBool(_kOnboardingKey, seen);
  }

  Future<bool> loadIsUrdu() async {
    final prefs = await _getPrefs();
    return prefs.getBool(_kIsUrduKey) ?? false;
  }

  Future<void> saveIsUrdu(bool isUrdu) async {
    final prefs = await _getPrefs();
    await prefs.setBool(_kIsUrduKey, isUrdu);
  }

  Future<ThemeMode> loadThemeMode() async {
    final prefs = await _getPrefs();
    final raw = prefs.getString(_kThemeModeKey);
    return ThemeMode.values.firstWhere(
      (m) => m.name == raw,
      orElse: () => ThemeMode.light,
    );
  }

  Future<void> saveThemeMode(ThemeMode mode) async {
    final prefs = await _getPrefs();
    await prefs.setString(_kThemeModeKey, mode.name);
  }

  Future<SelectedLocation?> loadSelectedLocation() async {
    final prefs = await _getPrefs();
    final raw = prefs.getString(_kLocationKey);
    if (raw == null || raw.isEmpty) return null;
    try {
      return SelectedLocation.fromJson(jsonDecode(raw) as Map<String, dynamic>);
    } catch (_) {
      return null;
    }
  }

  Future<void> saveSelectedLocation(SelectedLocation location) async {
    final prefs = await _getPrefs();
    await prefs.setString(_kLocationKey, jsonEncode(location.toJson()));
  }

  Future<List<String>> loadSearchHistory() async {
    final prefs = await _getPrefs();
    return prefs.getStringList(_kSearchHistoryKey) ?? <String>[];
  }

  Future<void> saveSearchHistory(List<String> history) async {
    final prefs = await _getPrefs();
    await prefs.setStringList(_kSearchHistoryKey, history);
  }

  Future<Map<String, String>> loadBlockedUsers() async {
    final prefs = await _getPrefs();
    final raw = prefs.getString(_kBlockedUsersKey);
    if (raw == null || raw.isEmpty) return <String, String>{};
    try {
      final decoded = jsonDecode(raw) as Map<String, dynamic>;
      return decoded.map((k, v) => MapEntry(k, v.toString()));
    } catch (_) {
      return <String, String>{};
    }
  }

  Future<void> saveBlockedUsers(Map<String, String> blocked) async {
    final prefs = await _getPrefs();
    await prefs.setString(_kBlockedUsersKey, jsonEncode(blocked));
  }

  Future<List<UserReport>> loadReports() async {
    final prefs = await _getPrefs();
    final raw = prefs.getString(_kReportsKey);
    if (raw == null || raw.isEmpty) return <UserReport>[];
    try {
      final decoded = jsonDecode(raw) as List<dynamic>;
      return decoded
          .whereType<Map<String, dynamic>>()
          .map(UserReport.fromJson)
          .toList();
    } catch (_) {
      return <UserReport>[];
    }
  }

  Future<void> saveReports(List<UserReport> reports) async {
    final prefs = await _getPrefs();
    await prefs.setString(
      _kReportsKey,
      jsonEncode(reports.map((r) => r.toJson()).toList()),
    );
  }

  Future<bool> loadNotificationsEnabled() async {
    final prefs = await _getPrefs();
    return prefs.getBool(_kNotificationsEnabledKey) ?? true;
  }

  Future<void> saveNotificationsEnabled(bool enabled) async {
    final prefs = await _getPrefs();
    await prefs.setBool(_kNotificationsEnabledKey, enabled);
  }

  Future<Map<String, bool>> loadPrivacySettings() async {
    final prefs = await _getPrefs();
    final raw = prefs.getString(_kPrivacySettingsKey);
    if (raw == null || raw.isEmpty) {
      return const {
        'showCallNumber': true,
        'showWhatsappNumber': true,
        'showEmail': false,
        'showPersonalInfo': true,
      };
    }
    try {
      final decoded = jsonDecode(raw) as Map<String, dynamic>;
      return {
        'showCallNumber': decoded['showCallNumber'] as bool? ?? true,
        'showWhatsappNumber': decoded['showWhatsappNumber'] as bool? ?? true,
        'showEmail': decoded['showEmail'] as bool? ?? false,
        'showPersonalInfo': decoded['showPersonalInfo'] as bool? ?? true,
      };
    } catch (_) {
      return const {
        'showCallNumber': true,
        'showWhatsappNumber': true,
        'showEmail': false,
        'showPersonalInfo': true,
      };
    }
  }

  Future<void> savePrivacySettings(Map<String, bool> settings) async {
    final prefs = await _getPrefs();
    await prefs.setString(_kPrivacySettingsKey, jsonEncode(settings));
  }

  Future<List<ListingItem>> loadCustomListings() async {
    final prefs = await _getPrefs();
    final raw = prefs.getString(_kCustomListingsKey);
    if (raw == null || raw.isEmpty) return <ListingItem>[];
    try {
      final decoded = jsonDecode(raw) as List<dynamic>;
      return decoded
          .whereType<Map<String, dynamic>>()
          .map(ListingItem.fromJson)
          .toList();
    } catch (_) {
      return <ListingItem>[];
    }
  }

  Future<void> saveCustomListings(List<ListingItem> listings) async {
    final prefs = await _getPrefs();
    await prefs.setString(
      _kCustomListingsKey,
      jsonEncode(listings.map((l) => l.toJson()).toList()),
    );
  }

  Future<String?> loadUserPhotoPath() async {
    final prefs = await _getPrefs();
    return prefs.getString(_kUserPhotoPathKey);
  }

  Future<void> saveUserPhotoPath(String path) async {
    final prefs = await _getPrefs();
    await prefs.setString(_kUserPhotoPathKey, path);
  }

  Future<List<ShopModel>> loadShops() async {
    final prefs = await _getPrefs();
    final raw = prefs.getString(_kShopsKey);
    if (raw == null || raw.isEmpty) return [];
    try {
      final decoded = jsonDecode(raw) as List<dynamic>;
      return decoded
          .map((e) => ShopModel.fromJson(e as Map<String, dynamic>))
          .toList();
    } catch (_) {
      return [];
    }
  }

  Future<void> saveShops(List<ShopModel> shops) async {
    final prefs = await _getPrefs();
    await prefs.setString(
      _kShopsKey,
      jsonEncode(shops.map((s) => s.toJson()).toList()),
    );
  }

  Future<int?> loadUserFreeAdsUsed(String userId) async {
    if (userId.isEmpty) return null;
    final prefs = await _getPrefs();
    return prefs.getInt('$_kUserQuotaPrefix$userId');
  }

  Future<void> saveUserFreeAdsUsed(String userId, int count) async {
    if (userId.isEmpty) return;
    final prefs = await _getPrefs();
    await prefs.setInt('$_kUserQuotaPrefix$userId', count);
  }

  Future<List<String>?> loadUserSavedIds(String userId) async {
    if (userId.isEmpty) return null;
    final prefs = await _getPrefs();
    return prefs.getStringList('$_kUserSavedPrefix$userId');
  }

  Future<void> saveUserSavedIds(String userId, List<String> ids) async {
    if (userId.isEmpty) return;
    final prefs = await _getPrefs();
    await prefs.setStringList(
      '$_kUserSavedPrefix$userId',
      ids.toSet().toList(),
    );
  }

  Future<List<PaymentTransactionRecord>> loadPayments() async {
    final prefs = await _getPrefs();
    final raw = prefs.getString(_kPaymentsKey);
    if (raw == null || raw.isEmpty) return [];
    try {
      final decoded = jsonDecode(raw) as List<dynamic>;
      return decoded
          .whereType<Map<String, dynamic>>()
          .map(PaymentTransactionRecord.fromJson)
          .toList();
    } catch (_) {
      return [];
    }
  }

  Future<void> savePayments(List<PaymentTransactionRecord> payments) async {
    final prefs = await _getPrefs();
    await prefs.setString(
      _kPaymentsKey,
      jsonEncode(payments.map((p) => p.toJson()).toList()),
    );
  }

  Future<List<ShopReview>> loadShopReviews() async {
    final prefs = await _getPrefs();
    final raw = prefs.getString(_kShopReviewsKey);
    if (raw == null || raw.isEmpty) return [];
    try {
      final decoded = jsonDecode(raw) as List<dynamic>;
      return decoded
          .whereType<Map<String, dynamic>>()
          .map(ShopReview.fromJson)
          .toList();
    } catch (_) {
      return [];
    }
  }

  Future<void> saveShopReviews(List<ShopReview> reviews) async {
    final prefs = await _getPrefs();
    await prefs.setString(
      _kShopReviewsKey,
      jsonEncode(reviews.map((r) => r.toJson()).toList()),
    );
  }

  Future<List<PromotionalBanner>> loadBanners() async {
    final prefs = await _getPrefs();
    final raw = prefs.getString(_kBannersKey);
    if (raw == null || raw.isEmpty) return [];
    try {
      final decoded = jsonDecode(raw) as List<dynamic>;
      return decoded
          .map((e) => PromotionalBanner.fromJson(e as Map<String, dynamic>))
          .toList();
    } catch (_) {
      return [];
    }
  }

  Future<void> saveBanners(List<PromotionalBanner> banners) async {
    final prefs = await _getPrefs();
    await prefs.setString(
      _kBannersKey,
      jsonEncode(banners.map((b) => b.toJson()).toList()),
    );
  }

  /// Verifies that the active user owns the listing before mutating it.
  BackendActionResult verifyOwnership({
    required ListingItem item,
    required bool isLoggedIn,
    required String currentUserId,
  }) {
    if (!isLoggedIn || currentUserId.isEmpty) {
      return const BackendActionResult(
        success: false,
        errorKey: 'login_required',
      );
    }
    if (item.effectiveOwnerId != currentUserId) {
      return const BackendActionResult(
        success: false,
        errorKey: 'unauthorized_listing_action',
      );
    }
    return const BackendActionResult(success: true);
  }

  /// Validates image paths/extensions and post fields before publishing.
  static bool isSupportedImagePath(String path) {
    final lower = path.trim().toLowerCase();
    if (lower.isEmpty) return false;
    if (lower.startsWith('assets/')) return true;
    return allowedImageExtensions.any(lower.endsWith);
  }

  /// Validates video paths/extensions before attaching to a listing.
  static bool isSupportedVideoPath(String path) {
    final lower = path.trim().toLowerCase();
    if (lower.isEmpty) return false;
    return allowedVideoExtensions.any(lower.endsWith);
  }
}
