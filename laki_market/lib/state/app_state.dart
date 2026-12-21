import 'dart:async';
import 'package:flutter/material.dart';

import '../config/backend_config.dart';
import '../config/owner_config.dart';
import '../data/dummy_catalog.dart';
import '../data/marketplace_categories.dart';
import '../data/pakistan_locations.dart';
import '../data/promotional_banners_data.dart';
import '../models/banner_models.dart';
import '../models/marketplace_models.dart';
import '../models/shop_models.dart';
import '../services/api_client.dart';
import '../services/auth_service.dart';
import '../services/backend_service.dart';
import '../services/contact_service.dart';
import '../services/location_service.dart';
import '../services/share_service.dart';
import '../theme/app_theme.dart';

/// Central persistent state for Lakki Market navigation, auth, listings, location,
/// localization, search, moderation, and settings.
class AppState extends ChangeNotifier {
  AppState({
    BackendService? backendService,
    LocationService? locationService,
    ContactService? contactService,
    ShareService? shareService,
    AuthService? authService,
    OwnerConfig? ownerConfig,
  })  : _backend = backendService ?? BackendService(),
        _locationService = locationService ?? LocationService(),
        _contactService = contactService ?? ContactService(),
        _shareService = shareService ?? ShareService(),
        _authService = authService ?? AuthService(),
        _ownerConfig = ownerConfig ?? OwnerConfig.defaultConfig;

  final BackendService _backend;
  final LocationService _locationService;
  LocationService get locationService => _locationService;
  final ContactService _contactService;
  final ShareService _shareService;
  final AuthService _authService;
  OwnerConfig _ownerConfig;
  final ApiClient _api = const ApiClient();

  // Remote Admin Portal Controls (hydrated via GET /api/v1/settings/public)
  bool _maintenanceMode = false;
  String _maintenanceMessage =
      'Lakki Market is upgrading servers. Please check back shortly.';
  String _minAppVersion = '1.0.0';
  bool _enableGuestBrowsing = true;
  bool _enableGoogleSignIn = true;
  bool _enableVideoUploads = true;
  bool _enableAnnouncements = true;
  bool _enableShopCreation = true;
  bool _enableTranslation = true;
  int _remoteFreeAdsLimit = freeAdsLimit;
  int _remotePaidAdFeePkr = paidAdFeePkr;
  int _remoteShopSubscriptionFeePkr = shopSubscriptionFeePkr;
  int _remoteShopSubscriptionDurationDays = shopSubscriptionDurationDays;
  int _remoteFreeShopProductsLimit = 5;
  int _remoteShopDailyPostLimit = shopDailyPostLimit;
  int _remoteReferralBonusAds = 1;
  bool _remoteReferralEnabled = true;
  bool _remoteRequireShopPaymentOnApply = false;
  int _remoteMaxImagesPerPost = 15;
  int _remoteMaxVideoDurationSeconds = 120;
  bool _remoteWatermarkEnabled = true;
  Map<String, String> _legalContent = const {};
  List<Map<String, dynamic>> _tutorialsContent = const [];

  bool get maintenanceMode => _maintenanceMode;
  String get maintenanceMessage => _maintenanceMessage;
  String get minAppVersion => _minAppVersion;
  bool get enableGuestBrowsing => _enableGuestBrowsing;
  bool get enableGoogleSignIn => _enableGoogleSignIn;
  bool get enableVideoUploads => _enableVideoUploads;
  bool get enableAnnouncements => _enableAnnouncements;
  bool get enableShopCreation => _enableShopCreation;
  bool get enableTranslation => _enableTranslation;
  int get effectiveFreeAdsLimit => _remoteFreeAdsLimit;
  int get effectivePaidAdFeePkr => _remotePaidAdFeePkr;
  int get effectiveShopSubscriptionFeePkr => _remoteShopSubscriptionFeePkr;
  int get effectiveShopSubscriptionDurationDays =>
      _remoteShopSubscriptionDurationDays;
  int get effectiveFreeShopProductsLimit => _remoteFreeShopProductsLimit;
  int get effectiveShopDailyPostLimit => _remoteShopDailyPostLimit;
  int get effectiveReferralBonusAds => _remoteReferralBonusAds;
  bool get effectiveReferralEnabled => _remoteReferralEnabled;
  bool get effectiveRequireShopPaymentOnApply => _remoteRequireShopPaymentOnApply;
  int get effectiveMaxImagesPerPost => _remoteMaxImagesPerPost;
  int get effectiveMaxVideoDurationSeconds => _remoteMaxVideoDurationSeconds;
  bool get effectiveWatermarkEnabled => _remoteWatermarkEnabled;
  Map<String, String> get legalContent => _legalContent;
  List<Map<String, dynamic>> get tutorialsContent => _tutorialsContent;

  bool _initialized = false;
  bool _isLoggedIn = false;
  bool _sessionExpired = false;
  bool _hasSeenOnboarding = false;
  ThemeMode _themeMode = ThemeMode.light;
  bool _isUrdu = false;
  bool _notificationsEnabled = true;
  bool _showCallNumber = true;
  bool _showWhatsappNumber = true;
  bool _showEmail = false;
  bool _showPersonalInfo = true;

  String _userId = 'tariq_mahmood';
  String _userName = 'Tariq Mahmood';
  String _userPhone = '0300-5551234';
  String _userEmail = 'tariq.mahmood@gmail.com';
  String? _userPhotoPath;
  SelectedLocation _currentLocation = const SelectedLocation(
    province: 'KPK',
    district: 'Lakki Marwat',
    area: 'Lakki City',
  );
  LocationFetchResult? _lastLocationResult;
  bool _isDetectingLocation = false;

  int _freePostsUsed = 2;
  static const int shopSubscriptionFeePkr = 300;
  static const int shopSubscriptionDurationDays = 30;
  static const int shopDailyPostLimit = 10;

  static const int freeAdsLimit = 5;
  static const int paidAdFeePkr = 50;
  List<PaymentTransactionRecord> _payments = [];
  final Set<String> _savedIds = {'cg125'};
  final List<String> _recentlyViewedIds = ['a54', 'alto'];
  List<String> _searchHistory = [];
  Map<String, String> _blockedUsers = {};
  List<UserReport> _reports = [];
  bool _isSearching = false;
  bool _guestScrollPromptShown = false;
  String? _searchErrorKey;
  ShopVerificationStatus _userVerificationStatus =
      ShopVerificationStatus.notSubmitted;
  String? _userVerificationRejectionReason;
  final Map<String, Map<String, String>> _privateUserVerificationDocs = {};

  late List<ListingItem> _listings = _initialListings();
  late List<ChatThread> _chats = _initialChats();
  late List<AppNotification> _notifications = _initialNotifications();
  late List<ShopModel> _shops = _initialShops();
  late List<ShopReview> _shopReviews = _initialShopReviews();
  List<PromotionalBanner> _banners = List<PromotionalBanner>.from(
    PromotionalBannersData.defaultBanners,
  );

  bool get isInitialized => _initialized;
  bool get isLoggedIn => _isLoggedIn;
  bool get sessionExpired => _sessionExpired;
  bool get hasSeenOnboarding => _hasSeenOnboarding;
  ThemeMode get themeMode => _themeMode;
  bool get isUrdu => _isUrdu;

  String get userId => _userId;
  String get numericUserId => numericUserIdFor(_userId);

  /// Deterministic 7-digit numeric User ID (1000000–9999999) for display.
  static String numericUserIdFor(String rawId) {
    final trimmed = rawId.trim();
    if (RegExp(r'^\d{7}$').hasMatch(trimmed)) return trimmed;
    var hash = 2166136261;
    for (final unit in trimmed.codeUnits) {
      hash ^= unit;
      hash = (hash * 16777619) & 0x7fffffff;
    }
    final sevenDigit = 1000000 + (hash % 9000000);
    return sevenDigit.toString();
  }
  String get userName => _userName;
  String get userPhone => _userPhone;
  String get userEmail => _userEmail;
  String? get userPhotoPath => _userPhotoPath;
  SelectedLocation get currentLocation => _currentLocation;
  String get selectedDistrict =>
      _currentLocation.isAllPakistan ? 'All' : _currentLocation.district;
  String get userArea =>
      _currentLocation.isAllPakistan ? 'All' : _currentLocation.area;
  LocationFetchResult? get lastLocationResult => _lastLocationResult;
  bool get isDetectingLocation => _isDetectingLocation;

  ContactService get contactService => _contactService;
  ShareService get shareService => _shareService;
  OwnerConfig get ownerConfig => _ownerConfig;
  bool get notificationsEnabled => _notificationsEnabled;
  bool get showCallNumber => _showCallNumber;
  bool get showWhatsappNumber => _showWhatsappNumber;
  bool get showEmail => _showEmail;
  bool get showPersonalInfo => _showPersonalInfo;

  int get freePostsRemaining => hasActiveShopSubscription
      ? freeAdsLimit
      : (freeAdsLimit - _freePostsUsed).clamp(0, freeAdsLimit);
  int get freePostsUsed => _freePostsUsed;
  bool get hasActiveShopSubscription => myShop?.isSubscriptionActive ?? false;
  bool get hasUnlimitedAds => hasActiveShopSubscription;
  int _freeAdsBonus = 0;
  int get freeAdsBonus => _freeAdsBonus;
  bool get requiresPaymentForNextAd =>
      !hasActiveShopSubscription &&
      _freePostsUsed >= (freeAdsLimit + _freeAdsBonus);
  List<PaymentTransactionRecord> get myPaymentHistory => List.unmodifiable(
        _payments
            .where((p) => p.userId == _userId)
            .toList()
          ..sort((a, b) => b.createdAtMs.compareTo(a.createdAtMs)),
      );

  List<String> get searchHistory => List.unmodifiable(_searchHistory);
  Map<String, String> get blockedUsers => Map.unmodifiable(_blockedUsers);
  List<UserReport> get reports => List.unmodifiable(_reports);
  bool get isSearching => _isSearching;
  bool get guestScrollPromptShown => _guestScrollPromptShown;
  ShopVerificationStatus get userVerificationStatus => _userVerificationStatus;
  String? get userVerificationRejectionReason =>
      _userVerificationRejectionReason;
  bool get isUserIdentityVerified =>
      _userVerificationStatus == ShopVerificationStatus.verified;
  void markGuestScrollPromptShown() => _guestScrollPromptShown = true;
  String? get searchErrorKey => _searchErrorKey;

  bool isUserBlocked(String userId) => _blockedUsers.containsKey(userId);

  List<ListingItem> get activeListings {
    final visible = _listings
        .where(
          (e) =>
              e.status == PostStatus.active &&
              e.visibility == ListingVisibility.marketplace &&
              !_blockedUsers.containsKey(e.effectiveOwnerId),
        )
        .toList();
    visible.sort((a, b) {
      final rankA = PakistanLocations.priorityRank(
        userLocation: _currentLocation,
        itemProvince: a.province,
        itemDistrict: a.district,
        itemArea: a.area,
      );
      final rankB = PakistanLocations.priorityRank(
        userLocation: _currentLocation,
        itemProvince: b.province,
        itemDistrict: b.district,
        itemArea: b.area,
      );
      if (rankA != rankB) return rankA.compareTo(rankB);
      return b.createdAtMs.compareTo(a.createdAtMs);
    });
    return visible;
  }

  List<ListingItem> get soldListings => _listings
      .where(
        (e) =>
            e.status == PostStatus.sold &&
            e.visibility == ListingVisibility.marketplace &&
            !_blockedUsers.containsKey(e.effectiveOwnerId),
      )
      .toList();

  List<ListingItem> get myPosts => _listings
      .where(
        (e) =>
            e.effectiveOwnerId == _userId &&
            e.visibility == ListingVisibility.marketplace,
      )
      .toList();

  List<ListingItem> get savedListings => _listings
      .where(
        (e) =>
            _savedIds.contains(e.id) &&
            !_blockedUsers.containsKey(e.effectiveOwnerId),
      )
      .toList();

  List<ListingItem> get recentlyViewedListings => _recentlyViewedIds
      .map((id) => _listings.where((e) => e.id == id).firstOrNull)
      .whereType<ListingItem>()
      .where((e) => !_blockedUsers.containsKey(e.effectiveOwnerId))
      .toList();

  void clearRecentlyViewed() {
    _recentlyViewedIds.clear();
    notifyListeners();
  }

  List<ChatThread> get chats => List.unmodifiable(
        _chats.where((c) => !_blockedUsers.containsKey(c.effectivePeerId)),
      );
  List<AppNotification> get notifications => List.unmodifiable(_notifications);

  List<ShopModel> get publicShops => List.unmodifiable(
        _shops.where(
          (s) =>
              s.isSubscriptionActive &&
              !_blockedUsers.containsKey(s.ownerId),
        ),
      );

  ShopModel? get myShop {
    if (!_isLoggedIn) return null;
    return _shops.where((s) => s.ownerId == _userId).firstOrNull;
  }

  int get unreadNotificationCount =>
      _notifications.where((n) => n.isUnread).length;

  bool isSaved(String id) => _savedIds.contains(id);

  /// Loads persisted configuration, session, language, theme, location,
  /// search history, blocked users, and reports on startup.
  Future<void> initialize() async {
    if (_initialized) return;
    _isUrdu = await _backend.loadIsUrdu();
    _themeMode = await _backend.loadThemeMode();
    _hasSeenOnboarding = await _backend.loadHasSeenOnboarding();

    final savedLoc = await _backend.loadSelectedLocation();
    if (savedLoc != null) {
      _currentLocation = savedLoc;
    }

    _searchHistory = await _backend.loadSearchHistory();
    _blockedUsers = await _backend.loadBlockedUsers();
    _reports = await _backend.loadReports();
    _notificationsEnabled = await _backend.loadNotificationsEnabled();
    final privacy = await _backend.loadPrivacySettings();
    _showCallNumber = privacy['showCallNumber'] ?? true;
    _showWhatsappNumber = privacy['showWhatsappNumber'] ?? true;
    _showEmail = privacy['showEmail'] ?? false;
    _showPersonalInfo = privacy['showPersonalInfo'] ?? true;
    _userPhotoPath = await _backend.loadUserPhotoPath();

    final customListings = await _backend.loadCustomListings();
    if (customListings.isNotEmpty) {
      final customIds = customListings.map((c) => c.id).toSet();
      final merged = [
        ...customListings,
        ..._listings.where((e) => !customIds.contains(e.id)),
      ];
      _listings = merged;
    }

    final savedShops = await _backend.loadShops();
    if (savedShops.isNotEmpty) {
      final existingShopIds = savedShops.map((s) => s.id).toSet();
      _shops = [
        ...savedShops,
        ..._shops.where((s) => !existingShopIds.contains(s.id)),
      ];
    }

    final loadedBanners = await _backend.loadBanners();
    if (loadedBanners.isNotEmpty) {
      _banners = loadedBanners;
    }

    _payments = await _backend.loadPayments();
    final savedReviews = await _backend.loadShopReviews();
    if (savedReviews.isNotEmpty) {
      final existingRevIds = savedReviews.map((r) => r.id).toSet();
      _shopReviews = [
        ...savedReviews,
        ..._shopReviews.where((r) => !existingRevIds.contains(r.id)),
      ];
    }
    _checkShopSubscriptionExpiryInternal();

    final fbUser = _authService.currentUser;
    if (fbUser != null) {
      await _applyAuthenticatedUser(fbUser);
    } else {
      final session = await _backend.loadSession();
      if (session != null) {
        if (session.isValid) {
          _isLoggedIn = true;
          _sessionExpired = false;
          _userId = session.userId;
          _userName = session.userName;
          _userPhone = session.userPhone;
          _userEmail = session.userEmail;
          final savedQuota = await _backend.loadUserFreeAdsUsed(_userId);
          if (savedQuota != null) {
            _freePostsUsed = savedQuota;
          }
          final savedFavs = await _backend.loadUserSavedIds(_userId);
          if (savedFavs != null) {
            _savedIds
              ..clear()
              ..addAll(savedFavs);
          }
        } else {
          _isLoggedIn = false;
          _sessionExpired = true;
          await _backend.clearSession();
        }
      }
    }

    _initialized = true;
    notifyListeners();
    if (BackendConfig.isApiEnabled) {
      unawaited(syncRemoteConfigAndData());
    }
  }

  /// Fetches live Admin Portal settings, banners, and locations from
  /// `marketplace-backend` so every Admin Panel change takes effect immediately.
  Future<void> syncRemoteConfigAndData() async {
    if (!BackendConfig.isApiEnabled) return;
    try {
      final results = await Future.wait([
        _api.get('/api/v1/settings/public'),
        _api.get('/api/v1/banners'),
        _api.get('/api/v1/locations/provinces'),
      ]);

      final settingsRes = results[0];
      if (settingsRes.ok && settingsRes.data is Map<String, dynamic>) {
        _applyRemoteSettings(settingsRes.data as Map<String, dynamic>);
      }

      final bannersRes = results[1];
      if (bannersRes.ok && bannersRes.data is Map<String, dynamic>) {
        final rawBanners =
            (bannersRes.data as Map<String, dynamic>)['banners'] as List<dynamic>? ??
                const [];
        final parsed = rawBanners
            .whereType<Map<String, dynamic>>()
            .map(PromotionalBanner.fromJson)
            .toList();
        if (parsed.isNotEmpty) {
          _banners = parsed;
        }
      }

      final locRes = results[2];
      if (locRes.ok && locRes.data is List<dynamic>) {
        PakistanLocations.mergeRemoteLocations(locRes.data as List<dynamic>);
      }

      if (_isLoggedIn) {
        final notifRes = await _api.get('/api/v1/notifications');
        if (notifRes.ok && notifRes.data is Map<String, dynamic>) {
          final items =
              (notifRes.data as Map<String, dynamic>)['items'] as List<dynamic>? ??
                  const [];
          if (items.isNotEmpty) {
            final remoteNotifs = items.whereType<Map<String, dynamic>>().map((n) {
              final typeStr = ((n['type'] as String?) ?? '').toUpperCase();
              final kind = typeStr.contains('PAYMENT')
                  ? NotificationKind.payment
                  : typeStr.contains('APPROVED')
                      ? NotificationKind.approved
                      : typeStr.contains('REJECTED')
                          ? NotificationKind.rejected
                          : typeStr.contains('MESSAGE')
                              ? NotificationKind.message
                              : NotificationKind.account;
              return AppNotification(
                id: (n['id'] as String?) ?? 'n_rem_${DateTime.now().millisecondsSinceEpoch}',
                title: (n['title'] as String?) ?? 'Notification',
                body: (n['body'] as String?) ?? '',
                time: ((n['createdAt'] as String?) ?? '').length >= 10
                    ? (n['createdAt'] as String).substring(0, 10)
                    : 'Recent',
                kind: kind,
                isUnread: n['isRead'] != true,
              );
            }).toList();
            final remoteIds = remoteNotifs.map((e) => e.id).toSet();
            _notifications = [
              ...remoteNotifs,
              ..._notifications.where((e) => !remoteIds.contains(e.id)),
            ];
          }
        }
      }

      notifyListeners();
    } catch (_) {
      // Keep local fallback seamlessly if offline.
    }
  }

  void _applyRemoteSettings(Map<String, dynamic> map) {
    final sup = map['owner_support'] as Map<String, dynamic>? ?? const {};
    final pay = map['payment_config'] as Map<String, dynamic>? ?? const {};
    if (sup.isNotEmpty || pay.isNotEmpty) {
      _ownerConfig = OwnerConfig(
        whatsappNumber: (sup['whatsappNumber'] as String?) ??
            (pay['adminWhatsapp'] as String?) ??
            _ownerConfig.whatsappNumber,
        callNumber: (sup['callNumber'] as String?) ?? _ownerConfig.callNumber,
        supportEmail:
            (sup['supportEmail'] as String?) ?? _ownerConfig.supportEmail,
        easyPaisaNumber:
            (pay['easyPaisaNumber'] as String?) ?? _ownerConfig.easyPaisaNumber,
        raastId: (pay['raastId'] as String?) ?? _ownerConfig.raastId,
        paymentAccountName: (pay['accountHolderName'] as String?) ??
            _ownerConfig.paymentAccountName,
        facebookUrl:
            (sup['facebookUrl'] as String?) ?? _ownerConfig.facebookUrl,
        whatsappChannelUrl: (sup['whatsappChannelUrl'] as String?) ??
            _ownerConfig.whatsappChannelUrl,
        youtubeUrl: (sup['youtubeUrl'] as String?) ?? _ownerConfig.youtubeUrl,
        tiktokUrl: (sup['tiktokUrl'] as String?) ?? _ownerConfig.tiktokUrl,
        instagramUrl:
            (sup['instagramUrl'] as String?) ?? _ownerConfig.instagramUrl,
      );
    }

    final mon = map['monetization_config'] as Map<String, dynamic>? ?? const {};
    if (mon.isNotEmpty) {
      _remoteFreeAdsLimit = (mon['freeAdsQuota'] as num?)?.toInt() ?? _remoteFreeAdsLimit;
      _remotePaidAdFeePkr = (mon['paidAdFeePkr'] as num?)?.toInt() ?? _remotePaidAdFeePkr;
      _remoteShopSubscriptionFeePkr =
          (mon['shopSubscriptionFeePkr'] as num?)?.toInt() ??
              _remoteShopSubscriptionFeePkr;
      _remoteShopSubscriptionDurationDays =
          (mon['shopSubscriptionDurationDays'] as num?)?.toInt() ??
              _remoteShopSubscriptionDurationDays;
      _remoteFreeShopProductsLimit =
          (mon['freeShopProductsLimit'] as num?)?.toInt() ??
              _remoteFreeShopProductsLimit;
      _remoteShopDailyPostLimit =
          (mon['shopDailyPostLimit'] as num?)?.toInt() ??
              _remoteShopDailyPostLimit;
      _remoteReferralBonusAds =
          (mon['referralBonusAds'] as num?)?.toInt() ?? _remoteReferralBonusAds;
      if (mon['referralEnabled'] is bool) {
        _remoteReferralEnabled = mon['referralEnabled'] as bool;
      }
      if (mon['requireShopPaymentOnApply'] is bool) {
        _remoteRequireShopPaymentOnApply =
            mon['requireShopPaymentOnApply'] as bool;
      }
    }

    final med = map['media_config'] as Map<String, dynamic>? ?? const {};
    if (med.isNotEmpty) {
      _remoteMaxImagesPerPost =
          (med['maxImagesPerPost'] as num?)?.toInt() ?? _remoteMaxImagesPerPost;
      _remoteMaxVideoDurationSeconds =
          (med['maxVideoDurationSeconds'] as num?)?.toInt() ??
              _remoteMaxVideoDurationSeconds;
      if (med['watermarkEnabled'] is bool) {
        _remoteWatermarkEnabled = med['watermarkEnabled'] as bool;
      }
    }

    final ctrl = map['app_control'] as Map<String, dynamic>? ?? const {};
    if (ctrl.isNotEmpty) {
      if (ctrl['maintenanceMode'] is bool) {
        _maintenanceMode = ctrl['maintenanceMode'] as bool;
      }
      if (ctrl['maintenanceMessage'] is String &&
          (ctrl['maintenanceMessage'] as String).trim().isNotEmpty) {
        _maintenanceMessage = (ctrl['maintenanceMessage'] as String).trim();
      }
      if (ctrl['minAppVersion'] is String) {
        _minAppVersion = ctrl['minAppVersion'] as String;
      }
      if (ctrl['enableGuestBrowsing'] is bool) {
        _enableGuestBrowsing = ctrl['enableGuestBrowsing'] as bool;
      }
      if (ctrl['enableGoogleSignIn'] is bool) {
        _enableGoogleSignIn = ctrl['enableGoogleSignIn'] as bool;
      }
      if (ctrl['enableVideoUploads'] is bool) {
        _enableVideoUploads = ctrl['enableVideoUploads'] as bool;
      }
      if (ctrl['enableAnnouncements'] is bool) {
        _enableAnnouncements = ctrl['enableAnnouncements'] as bool;
      }
      if (ctrl['enableShopCreation'] is bool) {
        _enableShopCreation = ctrl['enableShopCreation'] as bool;
      }
      if (ctrl['enableTranslation'] is bool) {
        _enableTranslation = ctrl['enableTranslation'] as bool;
      }
    }

    final legal = map['legal_content'] as Map<String, dynamic>? ?? const {};
    if (legal.isNotEmpty) {
      _legalContent = legal.map((k, v) => MapEntry(k, '${v ?? ''}'));
    }

    final tuts = map['tutorials_content'] as Map<String, dynamic>? ?? const {};
    if (tuts['items'] is List) {
      _tutorialsContent = (tuts['items'] as List)
          .whereType<Map<String, dynamic>>()
          .toList();
    }
  }

  void completeOnboarding() {
    _hasSeenOnboarding = true;
    unawaited(_backend.saveHasSeenOnboarding(true));
    notifyListeners();
  }

  Future<void> _applyAuthenticatedUser(AuthUserInfo user) async {
    _isLoggedIn = true;
    _sessionExpired = false;
    _hasSeenOnboarding = true;
    if (user.displayName != null && user.displayName!.trim().isNotEmpty) {
      _userName = user.displayName!.trim();
    } else if (user.email.isNotEmpty) {
      _userName = user.email.split('@').first;
    }
    if (user.phoneNumber != null && user.phoneNumber!.trim().isNotEmpty) {
      _userPhone = user.phoneNumber!.trim();
    }
    if (user.email.trim().isNotEmpty) {
      _userEmail = user.email.trim();
    }
    _userId = user.uid.isNotEmpty
        ? user.uid
        : _userName.trim().toLowerCase().replaceAll(RegExp(r'\s+'), '_');
    final savedQuota = await _backend.loadUserFreeAdsUsed(_userId);
    _freePostsUsed = savedQuota ?? (_userId == 'tariq_mahmood' ? 2 : 0);
    final savedFavs = await _backend.loadUserSavedIds(_userId);
    _savedIds
      ..clear()
      ..addAll(savedFavs ?? (_userId == 'tariq_mahmood' ? ['cg125'] : const []));
    await _backend.createSession(
      userId: _userId,
      userName: _userName,
      userPhone: _userPhone,
      userEmail: _userEmail,
    );
    if (BackendConfig.isApiEnabled) {
      unawaited(
        _api.post(
          '/api/v1/auth/sync',
          body: {
            'name': _userName,
            if (_userPhone.trim().isNotEmpty) 'phone': _userPhone.trim(),
          },
        ),
      );
    }
  }

  Future<AuthActionResult> signInWithEmail({
    required String email,
    required String password,
  }) async {
    final res = await _authService.signInWithEmail(
      email: email,
      password: password,
    );
    if (res.success && res.user != null) {
      await _applyAuthenticatedUser(res.user!);
      notifyListeners();
    }
    return res;
  }

  Future<AuthActionResult> registerWithEmail({
    required String name,
    required String phone,
    required String email,
    required String password,
  }) async {
    final res = await _authService.createAccountWithEmail(
      name: name,
      phone: phone,
      email: email,
      password: password,
    );
    if (res.success && res.user != null) {
      await _applyAuthenticatedUser(res.user!);
      notifyListeners();
    }
    return res;
  }

  Future<AuthActionResult> signInWithGoogle() async {
    final res = await _authService.signInWithGoogle();
    if (res.success && res.user != null) {
      await _applyAuthenticatedUser(res.user!);
      notifyListeners();
    }
    return res;
  }

  Future<AuthActionResult> signInWithFacebook() {
    return _authService.signInWithFacebook();
  }

  Future<AuthActionResult> sendPasswordReset(String email) {
    return _authService.sendPasswordResetEmail(email);
  }

  Future<AuthActionResult> requestEmailUpdate({
    required String newEmail,
    String? currentPassword,
  }) async {
    final res = await _authService.updateEmailWithVerification(
      newEmail: newEmail,
      currentPassword: currentPassword,
    );
    if (res.success && res.user != null && res.user!.email.isNotEmpty) {
      _userEmail = res.user!.email.trim();
      if (_isLoggedIn) {
        unawaited(
          _backend.createSession(
            userId: _userId,
            userName: _userName,
            userPhone: _userPhone,
            userEmail: _userEmail,
          ),
        );
      }
      notifyListeners();
    }
    return res;
  }

  Future<AuthActionResult> changePassword({
    required String currentPassword,
    required String newPassword,
  }) {
    return _authService.changePassword(
      currentPassword: currentPassword,
      newPassword: newPassword,
    );
  }

  Future<bool> syncVerifiedEmail() async {
    final refreshed = await _authService.reloadCurrentUser();
    if (refreshed != null &&
        refreshed.email.isNotEmpty &&
        refreshed.email.trim() != _userEmail) {
      _userEmail = refreshed.email.trim();
      if (_isLoggedIn) {
        unawaited(
          _backend.createSession(
            userId: _userId,
            userName: _userName,
            userPhone: _userPhone,
            userEmail: _userEmail,
          ),
        );
      }
      notifyListeners();
      return true;
    }
    return false;
  }

  Future<void> signIn({String? name, String? phone, String? email}) async {
    _isLoggedIn = true;
    _sessionExpired = false;
    _hasSeenOnboarding = true;
    if (name != null && name.trim().isNotEmpty) _userName = name.trim();
    if (phone != null && phone.trim().isNotEmpty) _userPhone = phone.trim();
    if (email != null && email.trim().isNotEmpty) _userEmail = email.trim();
    _userId = _userName.trim().toLowerCase().replaceAll(RegExp(r'\s+'), '_');
    final savedQuota = await _backend.loadUserFreeAdsUsed(_userId);
    _freePostsUsed = savedQuota ?? (_userId == 'tariq_mahmood' ? 2 : 0);
    final savedFavs = await _backend.loadUserSavedIds(_userId);
    _savedIds
      ..clear()
      ..addAll(savedFavs ?? (_userId == 'tariq_mahmood' ? ['cg125'] : const []));
    await _backend.createSession(
      userId: _userId,
      userName: _userName,
      userPhone: _userPhone,
      userEmail: _userEmail,
    );
    notifyListeners();
  }

  void continueAsGuest() {
    _isLoggedIn = false;
    _sessionExpired = false;
    _guestScrollPromptShown = false;
    _hasSeenOnboarding = true;
    unawaited(_backend.saveHasSeenOnboarding(true));
    notifyListeners();
  }

  Future<void> logout() async {
    _isLoggedIn = false;
    _sessionExpired = false;
    _guestScrollPromptShown = false;
    await _authService.signOut();
    await _backend.clearSession();
    notifyListeners();
  }

  Future<BackendActionResult> deleteAccount({String? currentPassword}) async {
    if (BackendConfig.isApiEnabled) {
      final resp = await const ApiClient().delete('/api/v1/users/me');
      if (!resp.ok && resp.statusCode != 404) {
        return BackendActionResult(
          success: false,
          errorKey: resp.message ?? 'Could not delete account.',
        );
      }
    }
    final authRes = await _authService.deleteAccount(
      currentPassword: currentPassword,
    );
    if (!authRes.success) {
      return BackendActionResult(
        success: false,
        errorKey: authRes.errorMessage ?? 'Could not delete account.',
      );
    }
    final uid = _userId;
    _listings.removeWhere((e) => e.effectiveOwnerId == uid);
    _shops.removeWhere((s) => s.ownerId == uid);
    _savedIds.clear();
    _recentlyViewedIds.clear();
    _persistCustomListings();
    await _backend.saveShops(_shops);
    await logout();
    return const BackendActionResult(success: true);
  }

  void setDistrict(String district) {
    if (district == 'All' || district == 'All Pakistan') {
      resetLocationToAllPakistan();
      return;
    }
    for (final p in PakistanLocations.provinces) {
      final districts = PakistanLocations.districtsFor(p);
      if (districts.contains(district)) {
        final areas = PakistanLocations.areasFor(p, district);
        setLocation(
          SelectedLocation(
            province: p,
            district: district,
            area: areas.isNotEmpty ? areas.first : district,
          ),
        );
        return;
      }
    }
  }

  void setLocation(SelectedLocation location) {
    _currentLocation = location;
    unawaited(_backend.saveSelectedLocation(location));
    notifyListeners();
  }

  void resetLocationToAllPakistan() {
    _currentLocation = const SelectedLocation.allPakistan();
    unawaited(_backend.saveSelectedLocation(_currentLocation));
    notifyListeners();
  }

  Future<bool> openLocationSettings() => _locationService.openLocationSettings();

  Future<bool> openAppSettings() => _locationService.openAppSettings();

  Future<LocationFetchResult> detectLocationViaGps() async {
    _isDetectingLocation = true;
    notifyListeners();
    final result = await _locationService.detectCurrentPakistanArea();
    _lastLocationResult = result;
    _isDetectingLocation = false;
    if (result.isSuccess && result.area != null) {
      final area = result.area!;
      _currentLocation = SelectedLocation(
        province: area.province,
        district: area.district,
        area: area.name,
      );
      await _backend.saveSelectedLocation(_currentLocation);
    }
    notifyListeners();
    return result;
  }

  void setThemeMode(ThemeMode mode) {
    _themeMode = mode;
    unawaited(_backend.saveThemeMode(mode));
    notifyListeners();
  }

  void setLanguage({required bool isUrdu}) {
    _isUrdu = isUrdu;
    unawaited(_backend.saveIsUrdu(isUrdu));
    notifyListeners();
  }

  void setNotificationsEnabled(bool enabled) {
    _notificationsEnabled = enabled;
    unawaited(_backend.saveNotificationsEnabled(enabled));
    notifyListeners();
  }

  void _saveAndSyncPrivacy() {
    final map = {
      'showCallNumber': _showCallNumber,
      'showWhatsappNumber': _showWhatsappNumber,
      'showEmail': _showEmail,
      'showPersonalInfo': _showPersonalInfo,
    };
    unawaited(_backend.savePrivacySettings(map));
    if (BackendConfig.isApiEnabled && _isLoggedIn) {
      unawaited(_api.patch('/api/v1/users/me/privacy', body: map));
    }
    notifyListeners();
  }

  void setShowCallNumber(bool value) {
    _showCallNumber = value;
    _saveAndSyncPrivacy();
  }

  void setShowWhatsappNumber(bool value) {
    _showWhatsappNumber = value;
    _saveAndSyncPrivacy();
  }

  void setShowEmail(bool value) {
    _showEmail = value;
    _saveAndSyncPrivacy();
  }

  void setShowPersonalInfo(bool value) {
    _showPersonalInfo = value;
    _saveAndSyncPrivacy();
  }

  Future<BackendActionResult> submitSupportFeedback({
    required String type,
    required String message,
  }) async {
    final trimmed = message.trim();
    if (trimmed.length < 5) {
      return const BackendActionResult(
        success: false,
        errorKey: 'Please enter at least 5 characters.',
      );
    }
    if (BackendConfig.isApiEnabled) {
      final resp = await _api.post('/api/v1/reports', body: {
        'targetType': 'SUPPORT_${type.toUpperCase()}',
        'targetId': _isLoggedIn ? _userId : 'guest',
        'reason': type,
        'details': trimmed,
      });
      if (!resp.ok) {
        return BackendActionResult(
          success: false,
          errorKey: resp.message ?? 'Unable to submit right now.',
        );
      }
    }
    return const BackendActionResult(success: true);
  }

  void setUserPhotoPath(String path) {
    _userPhotoPath = path;
    unawaited(_backend.saveUserPhotoPath(path));
    notifyListeners();
  }

  void updateProfile({
    required String name,
    required String phone,
    required String email,
    String? province,
    String? district,
    String? area,
  }) {
    _userName = name.trim();
    _userPhone = phone.trim();
    _userEmail = email.trim();
    if (district != null && district.isNotEmpty) {
      _currentLocation = SelectedLocation(
        province: province ?? _currentLocation.province,
        district: district,
        area: (area != null && area.trim().isNotEmpty)
            ? area.trim()
            : _currentLocation.area,
      );
      unawaited(_backend.saveSelectedLocation(_currentLocation));
    }
    if (_isLoggedIn) {
      unawaited(
        _backend.createSession(
          userId: _userId,
          userName: _userName,
          userPhone: _userPhone,
          userEmail: _userEmail,
        ),
      );
      if (BackendConfig.isApiEnabled) {
        unawaited(
          _api.patch(
            '/api/v1/users/me',
            body: {
              'name': _userName,
              if (_userPhone.isNotEmpty) 'phone': _userPhone,
              'settings': {
                'language': _isUrdu ? 'ur' : 'en',
                'themeMode': _themeMode == ThemeMode.dark
                    ? 'dark'
                    : _themeMode == ThemeMode.system
                        ? 'system'
                        : 'light',
                'notificationsEnabled': _notificationsEnabled,
              },
            },
          ),
        );
      }
    }
    notifyListeners();
  }

  void toggleSaved(String id) {
    if (_savedIds.contains(id)) {
      _savedIds.remove(id);
    } else {
      _savedIds.add(id);
    }
    unawaited(_backend.saveUserSavedIds(_userId, _savedIds.toList()));
    notifyListeners();
  }

  int viewsFor(String id) {
    final idx = _listings.indexWhere((e) => e.id == id);
    if (idx >= 0) return _listings[idx].viewsCount;
    return 0;
  }

  void recordView(String id) {
    _recentlyViewedIds.remove(id);
    _recentlyViewedIds.insert(0, id);
    if (_recentlyViewedIds.length > 10) {
      _recentlyViewedIds.removeLast();
    }
    final idx = _listings.indexWhere((e) => e.id == id);
    if (idx >= 0) {
      _listings[idx] = _listings[idx].copyWith(
        viewsCount: _listings[idx].viewsCount + 1,
      );
      _persistCustomListings();
    }
    notifyListeners();
  }

  void addSearchHistory(String query) {
    final trimmed = query.trim();
    if (trimmed.isEmpty) return;
    _searchHistory = [
      trimmed,
      ..._searchHistory.where((q) => q.toLowerCase() != trimmed.toLowerCase()),
    ].take(10).toList();
    unawaited(_backend.saveSearchHistory(_searchHistory));
    notifyListeners();
  }

  void removeSearchHistoryItem(String query) {
    _searchHistory = _searchHistory.where((q) => q != query).toList();
    unawaited(_backend.saveSearchHistory(_searchHistory));
    notifyListeners();
  }

  void clearSearchHistory() {
    _searchHistory = [];
    unawaited(_backend.saveSearchHistory(_searchHistory));
    notifyListeners();
  }

  List<ListingItem> searchListings({
    required String query,
    String category = 'All',
    bool showSold = false,
    String? province,
    String? district,
    String? area,
    int? minPrice,
    int? maxPrice,
    String sortBy = 'newest',
  }) {
    final normalizedQuery = query.trim().toLowerCase();
    final terms = normalizedQuery.isEmpty
        ? const <String>[]
        : normalizedQuery.split(RegExp(r'\s+')).where((t) => t.isNotEmpty).toList();

    final results = _listings.where((item) {
      if (item.visibility != ListingVisibility.marketplace) return false;
      if (_blockedUsers.containsKey(item.effectiveOwnerId)) return false;
      final matchesStatus = showSold
          ? item.status == PostStatus.sold
          : item.status == PostStatus.active;
      if (!matchesStatus) return false;
      if (category != 'All' &&
          MarketplaceCategories.normalizeCategory(item.category) !=
              MarketplaceCategories.normalizeCategory(category)) {
        return false;
      }
      if (province != null &&
          province != 'All' &&
          province != 'All Pakistan' &&
          item.province != province) {
        return false;
      }
      if (district != null &&
          district != 'All' &&
          district != 'All Districts' &&
          item.district != district) {
        return false;
      }
      if (area != null &&
          area != 'All' &&
          area != 'All Areas' &&
          item.area.trim().toLowerCase() != area.trim().toLowerCase()) {
        return false;
      }
      if (minPrice != null && item.pricePkr < minPrice) return false;
      if (maxPrice != null && item.pricePkr > maxPrice) return false;

      if (terms.isNotEmpty) {
        final haystack = [
          item.title,
          item.category,
          item.description,
          item.province,
          item.district,
          item.area,
          item.sellerName,
          ...item.keywords,
        ].join(' ').toLowerCase();
        for (final term in terms) {
          if (!haystack.contains(term)) return false;
        }
      }
      return true;
    }).toList();

    results.sort((a, b) {
      if (sortBy == 'price_asc') {
        return a.pricePkr.compareTo(b.pricePkr);
      }
      if (sortBy == 'price_desc') {
        return b.pricePkr.compareTo(a.pricePkr);
      }
      final rankA = PakistanLocations.priorityRank(
        userLocation: _currentLocation,
        itemProvince: a.province,
        itemDistrict: a.district,
        itemArea: a.area,
      );
      final rankB = PakistanLocations.priorityRank(
        userLocation: _currentLocation,
        itemProvince: b.province,
        itemDistrict: b.district,
        itemArea: b.area,
      );
      if (rankA != rankB) return rankA.compareTo(rankB);
      return b.createdAtMs.compareTo(a.createdAtMs);
    });
    return results;
  }

  BackendActionResult createPost({
    required String title,
    required int pricePkr,
    required String category,
    String? subcategory,
    required String province,
    required String district,
    required String area,
    required String description,
    required String phone,
    String? whatsappPhone,
    bool sameAsContactWhatsapp = true,
    double? latitude,
    double? longitude,
    String listingLanguage = 'en',
    String? titleUr,
    String? descriptionUr,
    required bool isNegotiable,
    List<String>? images,
    String? videoUrl,
    String? videoThumbnailPath,
    int? videoDurationSeconds,
    int? announcementColor,
    bool chatOnly = false,
    bool hidePhone = false,
    Map<String, String> attributes = const {},
  }) {
    if (!_isLoggedIn) {
      return const BackendActionResult(
        success: false,
        errorKey: 'login_required',
      );
    }
    if (videoDurationSeconds != null &&
        videoDurationSeconds > BackendService.maxVideoDuration.inSeconds) {
      return const BackendActionResult(
        success: false,
        errorKey: 'video_too_long',
      );
    }
    final isAnnouncement = category == 'Announcement';
    if (title.trim().isEmpty ||
        (!isAnnouncement && category != 'Jobs' && pricePkr <= 0) ||
        description.trim().isEmpty ||
        (!chatOnly && phone.trim().isEmpty)) {
      return const BackendActionResult(
        success: false,
        errorKey: 'invalid_post_fields',
      );
    }
    final hasValidVideo =
        videoUrl != null && BackendService.isSupportedVideoPath(videoUrl);
    final rawImages = images ??
        ((isAnnouncement || hasValidVideo)
            ? const <String>[]
            : const [AppTheme.onboardingBikeAsset]);
    final validImages = rawImages
        .where(BackendService.isSupportedImagePath)
        .take(BackendService.maxImagesPerPost)
        .toList();
    if (!isAnnouncement && validImages.isEmpty && !hasValidVideo) {
      return const BackendActionResult(
        success: false,
        errorKey: 'invalid_post_images',
      );
    }

    final requiresPayment =
        !isAnnouncement && requiresPaymentForNextAd;
    final status =
        requiresPayment ? PostStatus.pendingPayment : PostStatus.active;
    if (!isAnnouncement && !hasActiveShopSubscription && !requiresPayment) {
      _freePostsUsed++;
      unawaited(_backend.saveUserFreeAdsUsed(_userId, _freePostsUsed));
    }
    final nowMs = DateTime.now().millisecondsSinceEpoch;
    final item = ListingItem(
      id: 'post_${nowMs}_${_listings.length}',
      title: title.trim(),
      pricePkr: pricePkr,
      category: category,
      subcategory: subcategory,
      province: province,
      district: district,
      area: area,
      timeAgo: 'Just now',
      postedLabel: 'Posted Just now',
      description: description.trim(),
      sellerName: _userName,
      sellerPhone: phone.trim(),
      whatsappPhone: sameAsContactWhatsapp
          ? phone.trim()
          : (whatsappPhone?.trim().isNotEmpty == true
              ? whatsappPhone!.trim()
              : phone.trim()),
      sameAsContactWhatsapp: sameAsContactWhatsapp,
      latitude: latitude,
      longitude: longitude,
      listingLanguage: listingLanguage,
      titleUr: titleUr?.trim().isEmpty == true ? null : titleUr?.trim(),
      descriptionUr:
          descriptionUr?.trim().isEmpty == true ? null : descriptionUr?.trim(),
      videoDurationSeconds: videoDurationSeconds,
      sellerSince: 'Member since 2024',
      images: validImages,
      videoUrl: videoUrl != null && BackendService.isSupportedVideoPath(videoUrl)
          ? videoUrl.trim()
          : null,
      videoThumbnailPath: videoThumbnailPath,
      announcementColor: announcementColor,
      ownerId: _userId,
      createdAtMs: nowMs,
      isNegotiable: isNegotiable,
      status: status,
      chatOnly: chatOnly,
      hidePhone: hidePhone,
      attributes: attributes,
    );
    _listings = [item, ..._listings];
    _persistCustomListings();
    if (BackendConfig.isApiEnabled) {
      unawaited(_syncListingAndMediaToBackend(item));
    }
    if (requiresPayment) {
      final refId = adReferenceIdFor(item);
      _notifications = [
        AppNotification(
          id: 'n_pay_$nowMs',
          title: 'Payment Required (Rs. $paidAdFeePkr)',
          body:
              'Free ad quota (5/5) used. Pay Rs. $paidAdFeePkr and submit receipt for Ad Reference $refId.',
          time: 'Just now',
          kind: NotificationKind.payment,
          isUnread: true,
        ),
        ..._notifications,
      ];
    }
    notifyListeners();
    return BackendActionResult(
      success: true,
      errorKey: requiresPayment ? 'payment_required:${item.id}' : null,
    );
  }

  Future<void> _syncListingAndMediaToBackend(
    ListingItem item, {
    bool isShopProduct = false,
  }) async {
    if (!BackendConfig.isApiEnabled) return;
    try {
      // 1. Resolve backend category UUID
      String? categoryId;
      final catsRes = await _api.get('/api/v1/categories');
      if (catsRes.ok && catsRes.data is List) {
        final target = item.category.trim().toLowerCase();
        for (final c in (catsRes.data as List).whereType<Map<String, dynamic>>()) {
          final name = ((c['name'] as String?) ?? '').toLowerCase();
          final slug = ((c['slug'] as String?) ?? '').toLowerCase();
          if (name == target || slug == target || name.contains(target)) {
            categoryId = c['id'] as String?;
            break;
          }
        }
        categoryId ??= ((catsRes.data as List).firstOrNull
            as Map<String, dynamic>?)?['id'] as String?;
      }
      if (categoryId == null || categoryId.isEmpty) return;

      final condMap = {
        'new': 'NEW',
        'like new': 'LIKE_NEW',
        'used': 'USED',
        'for parts': 'FOR_PARTS',
      };
      final backendCondition =
          condMap[item.condition.trim().toLowerCase()] ?? 'USED';

      // 2. Create listing or shop product in PostgreSQL
      final endpoint = isShopProduct && item.shopId != null
          ? '/api/v1/shops/${item.shopId}/products'
          : '/api/v1/listings';

      final createRes = await _api.post(
        endpoint,
        body: {
          'categoryId': categoryId,
          'title': item.title,
          'description': item.description,
          'price': item.pricePkr,
          'condition': backendCondition,
          'province': item.province,
          'district': item.district,
          'area': item.area,
          if (!isShopProduct) 'isNegotiable': item.isNegotiable,
          if (item.brand != null && item.brand!.isNotEmpty) 'brand': item.brand,
          if (item.sellerPhone.isNotEmpty) 'contactPhone': item.sellerPhone,
          if (!isShopProduct && item.whatsappPhone != null)
            'whatsappPhone': item.whatsappPhone,
          if (!isShopProduct) 'sameAsContactWhatsapp': item.sameAsContactWhatsapp,
          if (!isShopProduct) 'chatOnly': item.chatOnly,
          if (!isShopProduct) 'hidePhone': item.hidePhone,
          if (!isShopProduct && item.latitude != null) 'latitude': item.latitude,
          if (!isShopProduct && item.longitude != null) 'longitude': item.longitude,
          if (!isShopProduct) 'listingLanguage': item.listingLanguage,
          if (!isShopProduct && item.titleUr != null) 'titleUr': item.titleUr,
          if (!isShopProduct && item.descriptionUr != null)
            'descriptionUr': item.descriptionUr,
          if (!isShopProduct && item.videoDurationSeconds != null)
            'videoDurationSeconds': item.videoDurationSeconds,
        },
      );
      if (!createRes.ok || createRes.data is! Map<String, dynamic>) return;
      final dataMap = createRes.data as Map<String, dynamic>;
      final remoteId =
          (dataMap['id'] as String?) ??
          ((dataMap['product'] as Map<String, dynamic>?)?['id'] as String?);
      if (remoteId == null || remoteId.isEmpty) return;

      // 3. Upload real local photos to Cloudinary via backend multipart route
      final localImages = item.images
          .where((p) =>
              p.isNotEmpty &&
              !p.startsWith('http://') &&
              !p.startsWith('https://') &&
              !p.startsWith('assets/'))
          .toList();
      if (localImages.isNotEmpty) {
        await _api.uploadFiles(
          '/api/v1/listings/$remoteId/images',
          fieldName: 'images',
          filePaths: localImages,
          fields: const {'mainIndex': '0'},
        );
      }

      // 4. Upload real local product video to Cloudinary via backend multipart route
      final videoPath = item.videoUrl?.trim() ?? '';
      if (videoPath.isNotEmpty &&
          !videoPath.startsWith('http://') &&
          !videoPath.startsWith('https://') &&
          !videoPath.startsWith('assets/')) {
        await _api.uploadFiles(
          '/api/v1/listings/$remoteId/video',
          fieldName: 'video',
          filePaths: [videoPath],
          fields: {
            if (item.videoDurationSeconds != null)
              'durationSeconds': '${item.videoDurationSeconds}',
          },
        );
      }
    } catch (_) {
      // Non-fatal: keep local item if offline.
    }
  }

  ListingItem? byId(String id) =>
      _listings.where((e) => e.id == id).firstOrNull;

  String adReferenceIdFor(ListingItem item) {
    final compact = item.id.replaceAll(RegExp(r'[^a-zA-Z0-9]'), '');
    final suffix = compact.length >= 8
        ? compact.substring(compact.length - 8).toUpperCase()
        : compact.toUpperCase();
    return 'LM-AD-$suffix';
  }

  String buildAdPaymentWhatsAppUrl(ListingItem item) {
    final refId = adReferenceIdFor(item);
    final digits =
        (_ownerConfig.whatsappNumber ?? '').replaceAll(RegExp(r'[^0-9]'), '');
    final msg = Uri.encodeComponent(
      'Assalam-o-Alaikum, I want to pay Rs. $paidAdFeePkr for my Laki Market advertisement.\n'
      'Ad Reference ID: $refId\n'
      'Title: ${item.title}\n'
      'User: $_userName',
    );
    return 'https://wa.me/$digits?text=$msg';
  }

  bool _isDuplicateReceipt(String referenceCode, String receiptPath) {
    final normalizedRef = referenceCode.trim().toLowerCase();
    final normalizedPath = receiptPath.trim().toLowerCase();
    return _payments.any(
      (p) =>
          (normalizedRef.isNotEmpty &&
              p.referenceCode.trim().toLowerCase() == normalizedRef) ||
          (normalizedPath.isNotEmpty &&
              p.receiptPath.trim().toLowerCase() == normalizedPath),
    );
  }

  BackendActionResult submitAdPaymentReceipt({
    required String listingId,
    String referenceCode = '',
    String receiptPath = '',
  }) {
    if (!_isLoggedIn) {
      return const BackendActionResult(
        success: false,
        errorKey: 'sign_in_required',
      );
    }
    final item = _listings.where((e) => e.id == listingId).firstOrNull;
    if (item == null) {
      return const BackendActionResult(success: false, errorKey: 'not_found');
    }
    if (item.effectiveOwnerId != _userId) {
      return const BackendActionResult(
        success: false,
        errorKey: 'unauthorized',
      );
    }
    if (item.status != PostStatus.pendingPayment) {
      return const BackendActionResult(
        success: false,
        errorKey: 'payment_not_required',
      );
    }
    final hasRef = referenceCode.trim().length >= 3;
    final hasReceipt = receiptPath.trim().isNotEmpty;
    if (!hasRef && !hasReceipt) {
      return const BackendActionResult(
        success: false,
        errorKey: 'invalid_receipt',
      );
    }
    if (_isDuplicateReceipt(referenceCode, receiptPath)) {
      return const BackendActionResult(
        success: false,
        errorKey: 'duplicate_receipt',
      );
    }
    final alreadyPending = _payments.any(
      (p) =>
          p.targetId == listingId &&
          p.purpose == PaymentPurposeType.paidAd &&
          p.status == PaymentVerificationStatus.pending,
    );
    if (alreadyPending) {
      return const BackendActionResult(
        success: false,
        errorKey: 'payment_already_pending',
      );
    }

    final nowMs = DateTime.now().millisecondsSinceEpoch;
    final tx = PaymentTransactionRecord(
      id: 'pay_$nowMs',
      userId: _userId,
      purpose: PaymentPurposeType.paidAd,
      targetId: listingId,
      targetTitle: item.title,
      amountPkr: paidAdFeePkr,
      referenceCode: referenceCode.trim(),
      receiptPath: receiptPath.trim(),
      status: PaymentVerificationStatus.pending,
      createdAtMs: nowMs,
    );
    if (BackendConfig.isApiEnabled) {
      unawaited(
        _api.post(
          '/api/v1/payments/ad-receipt',
          body: {
            'listingId': listingId,
            if (hasRef) 'referenceCode': referenceCode.trim(),
            if (hasReceipt) 'proofUrl': receiptPath.trim(),
          },
        ),
      );
    }
    _payments = [tx, ..._payments];
    unawaited(_backend.savePayments(_payments));
    if (BackendConfig.isApiEnabled) {
      unawaited(
        _api.post(
          '/api/v1/shops/me/renew',
          body: {
            'referenceCode': referenceCode.trim(),
            'proofUrl': receiptPath.trim(),
          },
        ),
      );
    }
    _notifications = [
      AppNotification(
        id: 'n_rec_$nowMs',
        title: 'Receipt Submitted',
        body:
            'Your Rs. $paidAdFeePkr receipt (${tx.referenceCode}) for "${item.title}" is pending admin approval.',
        time: 'Just now',
        kind: NotificationKind.payment,
        isUnread: true,
      ),
      ..._notifications,
    ];
    notifyListeners();
    return const BackendActionResult(success: true);
  }

  void _persistCustomListings() {
    final custom = _listings
        .where((e) => e.id.startsWith('post_') || e.id.startsWith('shop_prod_'))
        .toList();
    unawaited(_backend.saveCustomListings(custom));
  }

  BackendActionResult markPaymentSubmitted(String id) {
    final item = _listings.where((e) => e.id == id).firstOrNull;
    if (item == null) {
      return const BackendActionResult(success: false, errorKey: 'not_found');
    }
    final auth = _backend.verifyOwnership(
      item: item,
      isLoggedIn: _isLoggedIn,
      currentUserId: _userId,
    );
    if (!auth.success) return auth;
    _listings = _listings
        .map(
          (e) => e.id == id ? e.copyWith(status: PostStatus.pendingApproval) : e,
        )
        .toList();
    notifyListeners();
    return const BackendActionResult(success: true);
  }

  BackendActionResult markAsSold(String id) {
    final item = _listings.where((e) => e.id == id).firstOrNull;
    if (item == null) {
      return const BackendActionResult(success: false, errorKey: 'not_found');
    }
    final auth = _backend.verifyOwnership(
      item: item,
      isLoggedIn: _isLoggedIn,
      currentUserId: _userId,
    );
    if (!auth.success) return auth;
    _listings = _listings
        .map((e) => e.id == id ? e.copyWith(status: PostStatus.sold) : e)
        .toList();
    _persistCustomListings();
    notifyListeners();
    return const BackendActionResult(success: true);
  }

  BackendActionResult deactivatePost(String id) {
    final item = _listings.where((e) => e.id == id).firstOrNull;
    if (item == null) {
      return const BackendActionResult(success: false, errorKey: 'not_found');
    }
    final auth = _backend.verifyOwnership(
      item: item,
      isLoggedIn: _isLoggedIn,
      currentUserId: _userId,
    );
    if (!auth.success) return auth;
    _listings = _listings
        .map((e) => e.id == id ? e.copyWith(status: PostStatus.deactivated) : e)
        .toList();
    _persistCustomListings();
    notifyListeners();
    return const BackendActionResult(success: true);
  }

  BackendActionResult activatePost(String id) {
    final item = _listings.where((e) => e.id == id).firstOrNull;
    if (item == null) {
      return const BackendActionResult(success: false, errorKey: 'not_found');
    }
    final auth = _backend.verifyOwnership(
      item: item,
      isLoggedIn: _isLoggedIn,
      currentUserId: _userId,
    );
    if (!auth.success) return auth;
    _listings = _listings
        .map((e) => e.id == id ? e.copyWith(status: PostStatus.active) : e)
        .toList();
    _persistCustomListings();
    notifyListeners();
    return const BackendActionResult(success: true);
  }

  // ---------------------------------------------------------------------------
  // Admin-managed Promotional Banners (no hardcoded Flutter banners)
  // ---------------------------------------------------------------------------

  List<PromotionalBanner> get activeBanners {
    final list = _banners.where((b) => b.isCurrentlyActive).toList()
      ..sort((a, b) => a.displayOrder.compareTo(b.displayOrder));
    return List.unmodifiable(list);
  }

  List<PromotionalBanner> get allBanners => List.unmodifiable(_banners);

  void setBannersFromBackend(List<PromotionalBanner> banners) {
    _banners = List<PromotionalBanner>.from(banners);
    unawaited(_backend.saveBanners(_banners));
    notifyListeners();
  }

  BackendActionResult adminUpsertBanner({
    required PromotionalBanner banner,
    required bool isAuthorizedAdmin,
  }) {
    if (!isAuthorizedAdmin) {
      return const BackendActionResult(success: false, errorKey: 'unauthorized');
    }
    final idx = _banners.indexWhere((b) => b.id == banner.id);
    if (idx >= 0) {
      _banners[idx] = banner;
    } else {
      _banners = [..._banners, banner];
    }
    unawaited(_backend.saveBanners(_banners));
    notifyListeners();
    return const BackendActionResult(success: true);
  }

  BackendActionResult adminDeleteBanner({
    required String bannerId,
    required bool isAuthorizedAdmin,
  }) {
    if (!isAuthorizedAdmin) {
      return const BackendActionResult(success: false, errorKey: 'unauthorized');
    }
    _banners = _banners.where((b) => b.id != bannerId).toList();
    unawaited(_backend.saveBanners(_banners));
    notifyListeners();
    return const BackendActionResult(success: true);
  }

  BackendActionResult updatePost({
    required String id,
    required String title,
    required int pricePkr,
    required String description,
    String? category,
    String? subcategory,
    String? province,
    String? district,
    String? area,
    String? phone,
    String? whatsappPhone,
    bool? sameAsContactWhatsapp,
    double? latitude,
    double? longitude,
    String? listingLanguage,
    String? titleUr,
    String? descriptionUr,
    bool? isNegotiable,
    List<String>? images,
    String? videoUrl,
    String? videoThumbnailPath,
    int? videoDurationSeconds,
    bool clearVideo = false,
    int? announcementColor,
    bool? chatOnly,
    bool? hidePhone,
    Map<String, String>? attributes,
  }) {
    if (videoDurationSeconds != null &&
        videoDurationSeconds > BackendService.maxVideoDuration.inSeconds) {
      return const BackendActionResult(
        success: false,
        errorKey: 'video_too_long',
      );
    }
    final item = _listings.where((e) => e.id == id).firstOrNull;
    if (item == null) {
      return const BackendActionResult(success: false, errorKey: 'not_found');
    }
    final auth = _backend.verifyOwnership(
      item: item,
      isLoggedIn: _isLoggedIn,
      currentUserId: _userId,
    );
    if (!auth.success) return auth;
    final isAnnouncement = item.category == 'Announcement';
    if (title.trim().isEmpty ||
        (!isAnnouncement && pricePkr <= 0) ||
        description.trim().isEmpty) {
      return const BackendActionResult(
        success: false,
        errorKey: 'invalid_post_fields',
      );
    }
    final nextImages = images
        ?.where(BackendService.isSupportedImagePath)
        .take(BackendService.maxImagesPerPost)
        .toList();
    final nextVideo = clearVideo
        ? null
        : (videoUrl != null && BackendService.isSupportedVideoPath(videoUrl)
            ? videoUrl.trim()
            : item.videoUrl);
    if (!isAnnouncement &&
        nextImages != null &&
        nextImages.isEmpty &&
        nextVideo == null) {
      return const BackendActionResult(
        success: false,
        errorKey: 'invalid_post_images',
      );
    }
    _listings = _listings
        .map(
          (e) => e.id == id
              ? e.copyWith(
                  title: title.trim(),
                  pricePkr: pricePkr,
                  category: category?.trim().isNotEmpty == true
                      ? category!.trim()
                      : e.category,
                  subcategory: subcategory?.trim().isNotEmpty == true
                      ? subcategory!.trim()
                      : e.subcategory,
                  description: description.trim(),
                  province: province?.trim().isNotEmpty == true
                      ? province!.trim()
                      : e.province,
                  district: district?.trim().isNotEmpty == true
                      ? district!.trim()
                      : e.district,
                  area: area?.trim().isNotEmpty == true ? area!.trim() : e.area,
                  sellerPhone: phone?.trim().isNotEmpty == true
                      ? phone!.trim()
                      : e.sellerPhone,
                  whatsappPhone: (sameAsContactWhatsapp ?? e.sameAsContactWhatsapp)
                      ? (phone?.trim().isNotEmpty == true
                          ? phone!.trim()
                          : e.sellerPhone)
                      : (whatsappPhone?.trim().isNotEmpty == true
                          ? whatsappPhone!.trim()
                          : e.whatsappPhone),
                  sameAsContactWhatsapp:
                      sameAsContactWhatsapp ?? e.sameAsContactWhatsapp,
                  latitude: latitude ?? e.latitude,
                  longitude: longitude ?? e.longitude,
                  listingLanguage: listingLanguage ?? e.listingLanguage,
                  titleUr: titleUr?.trim().isEmpty == true
                      ? null
                      : (titleUr?.trim() ?? e.titleUr),
                  descriptionUr: descriptionUr?.trim().isEmpty == true
                      ? null
                      : (descriptionUr?.trim() ?? e.descriptionUr),
                  videoDurationSeconds:
                      videoDurationSeconds ?? e.videoDurationSeconds,
                  isNegotiable: isNegotiable ?? e.isNegotiable,
                  images: nextImages,
                  videoUrl: nextVideo,
                  videoThumbnailPath: videoThumbnailPath ?? e.videoThumbnailPath,
                  clearVideo: clearVideo,
                  announcementColor: announcementColor ?? e.announcementColor,
                  chatOnly: chatOnly ?? e.chatOnly,
                  hidePhone: hidePhone ?? e.hidePhone,
                  attributes: attributes ?? e.attributes,
                )
              : e,
        )
        .toList();
    _persistCustomListings();
    notifyListeners();
    return const BackendActionResult(success: true);
  }

  BackendActionResult deletePost(String id) {
    final item = _listings.where((e) => e.id == id).firstOrNull;
    if (item == null) {
      return const BackendActionResult(success: false, errorKey: 'not_found');
    }
    final auth = _backend.verifyOwnership(
      item: item,
      isLoggedIn: _isLoggedIn,
      currentUserId: _userId,
    );
    if (!auth.success) return auth;
    _listings = _listings.where((e) => e.id != id).toList();
    _savedIds.remove(id);
    _recentlyViewedIds.remove(id);
    _persistCustomListings();
    notifyListeners();
    return const BackendActionResult(success: true);
  }

  Future<void> blockUser({
    required String userId,
    required String userName,
  }) async {
    if (userId.isEmpty) return;
    _blockedUsers = {..._blockedUsers, userId: userName};
    await _backend.saveBlockedUsers(_blockedUsers);
    notifyListeners();
  }

  Future<void> unblockUser(String userId) async {
    final next = Map<String, String>.from(_blockedUsers);
    next.remove(userId);
    _blockedUsers = next;
    await _backend.saveBlockedUsers(_blockedUsers);
    notifyListeners();
  }

  Future<BackendActionResult> submitReport({
    required String reportedUserId,
    required String reportedUserName,
    required ReportReason reason,
    required String details,
    required String threadId,
  }) async {
    if (!_isLoggedIn) {
      return const BackendActionResult(
        success: false,
        errorKey: 'login_required',
      );
    }
    final report = UserReport(
      id: 'rep_${DateTime.now().millisecondsSinceEpoch}',
      reporterId: _userId,
      reportedUserId: reportedUserId,
      reportedUserName: reportedUserName,
      reason: reason,
      details: details.trim(),
      threadId: threadId,
      createdAtIso: DateTime.now().toIso8601String(),
    );
    _reports = [report, ..._reports];
    await _backend.saveReports(_reports);
    if (BackendConfig.isApiEnabled) {
      final mappedReason = switch (reason) {
        ReportReason.spam => 'SPAM',
        ReportReason.fraud => 'FRAUD',
        ReportReason.harassment => 'HARASSMENT',
        ReportReason.fakeListing => 'FAKE_LISTING',
        ReportReason.inappropriateContent => 'INAPPROPRIATE_CONTENT',
        ReportReason.other => 'OTHER',
      };
      if (threadId.startsWith('listing:')) {
        unawaited(
          _api.post(
            '/api/v1/reports/listings',
            body: {
              'listingId': threadId.substring('listing:'.length),
              'reason': mappedReason,
              'details': details.trim(),
            },
          ),
        );
      } else {
        unawaited(
          _api.post(
            '/api/v1/reports/users',
            body: {
              'reportedUserId': reportedUserId,
              'reason': mappedReason,
              'details': details.trim(),
            },
          ),
        );
      }
    }
    notifyListeners();
    return const BackendActionResult(success: true);
  }

  BackendActionResult sendMessage(String threadId, String text) {
    if (!_isLoggedIn) {
      return const BackendActionResult(
        success: false,
        errorKey: 'login_required',
      );
    }
    final trimmed = text.trim();
    if (trimmed.isEmpty) {
      return const BackendActionResult(success: false, errorKey: 'empty_message');
    }
    final target = _chats.where((t) => t.id == threadId).firstOrNull;
    if (target != null && _blockedUsers.containsKey(target.effectivePeerId)) {
      return const BackendActionResult(
        success: false,
        errorKey: 'user_is_blocked',
      );
    }
    _chats = _chats.map((thread) {
      if (thread.id != threadId) return thread;
      final updated = [
        ...thread.messages,
        ChatMessage(text: trimmed, time: 'Now', isMe: true),
      ];
      return thread.copyWith(
        lastMessage: trimmed,
        time: 'Now',
        unreadCount: 0,
        messages: updated,
      );
    }).toList();
    notifyListeners();
    return const BackendActionResult(success: true);
  }

  ChatThread openOrCreateChat(ListingItem listing) {
    final existing = _chats.where((c) => c.listing.id == listing.id).firstOrNull;
    if (existing != null) return existing;
    final thread = ChatThread(
      id: 'chat_${listing.id}',
      peerName: listing.sellerName,
      lastMessage: 'Assalam-o-Alaikum, is ${listing.title} still available?',
      time: 'Now',
      unreadCount: 0,
      listing: listing,
      messages: const [],
    );
    _chats = [thread, ..._chats];
    notifyListeners();
    return thread;
  }

  void markAllNotificationsRead() {
    _notifications =
        _notifications.map((n) => n.copyWith(isUnread: false)).toList();
    notifyListeners();
  }

  List<ListingItem> _initialListings() => [
        ...DummyCatalog.buildInitialListings(),
        const ListingItem(
          id: 'shop_demo_prod_1',
          title: 'iPhone 14 Pro 256GB PTA Approved',
          pricePkr: 245000,
          category: 'Mobiles',
          province: 'Khyber Pakhtunkhwa',
          district: 'Lakki Marwat',
          area: 'Main Bazar',
          timeAgo: '1h ago',
          postedLabel: 'Shop Product',
          description: 'Clean 99% battery health, box & original cable.',
          sellerName: 'Zainab Mobile & Tech',
          sellerPhone: '0301-5551122',
          sellerSince: 'Shop',
          images: ['assets/images/products/mobile_a54.jpg'],
          ownerId: 'seller_zainab_electronics',
          isNegotiable: false,
          visibility: ListingVisibility.shopOnly,
          shopId: 'shop_demo_1',
          condition: 'Used',
          brand: 'Apple',
        ),
        const ListingItem(
          id: 'shop_demo_prod_2',
          title: 'Dell Latitude 7420 Core i7 11th Gen',
          pricePkr: 118000,
          category: 'Electronics',
          province: 'Khyber Pakhtunkhwa',
          district: 'Lakki Marwat',
          area: 'Main Bazar',
          timeAgo: '2h ago',
          postedLabel: 'Shop Product',
          description: '16GB RAM, 512GB NVMe SSD, 1-month shop warranty.',
          sellerName: 'Zainab Mobile & Tech',
          sellerPhone: '0301-5551122',
          sellerSince: 'Shop',
          images: ['assets/images/banners/banner_electronics.jpg'],
          ownerId: 'seller_zainab_electronics',
          isNegotiable: false,
          visibility: ListingVisibility.shopOnly,
          shopId: 'shop_demo_1',
          condition: 'Used',
          brand: 'Dell',
        ),
        const ListingItem(
          id: 'shop_demo_prod_3',
          title: 'Air Zoom Running Sneakers — All Sizes',
          pricePkr: 6500,
          category: 'Shoes',
          province: 'Punjab',
          district: 'Lahore',
          area: 'Liberty Market',
          timeAgo: '3h ago',
          postedLabel: 'Shop Product',
          description: 'Lightweight breathable sole, fresh stock.',
          sellerName: 'Khan Style Studio',
          sellerPhone: '0321-4447788',
          sellerSince: 'Shop',
          images: ['assets/images/products/shoes_sneakers.jpg'],
          ownerId: 'seller_khan_fashion',
          isNegotiable: false,
          visibility: ListingVisibility.shopOnly,
          shopId: 'shop_demo_2',
          condition: 'New',
          brand: 'Nike',
        ),
        const ListingItem(
          id: 'shop_demo_prod_4',
          title: 'Premium Cotton Kurta — Summer Edition',
          pricePkr: 3800,
          category: 'Clothing',
          province: 'Punjab',
          district: 'Lahore',
          area: 'Liberty Market',
          timeAgo: '4h ago',
          postedLabel: 'Shop Product',
          description: 'Stitched fine cotton fabric in 4 colors.',
          sellerName: 'Khan Style Studio',
          sellerPhone: '0321-4447788',
          sellerSince: 'Shop',
          images: ['assets/images/categories/cat_clothing.jpg'],
          ownerId: 'seller_khan_fashion',
          isNegotiable: false,
          visibility: ListingVisibility.shopOnly,
          shopId: 'shop_demo_2',
          condition: 'New',
        ),
        const ListingItem(
          id: 'shop_demo_prod_5',
          title: 'L-Shape Velvet Corner Sofa Set',
          pricePkr: 95000,
          category: 'Furniture',
          province: 'Khyber Pakhtunkhwa',
          district: 'Peshawar',
          area: 'University Road',
          timeAgo: '5h ago',
          postedLabel: 'Shop Product',
          description: 'Solid sheesham frame with washable cushions.',
          sellerName: 'Marwat Home Decor',
          sellerPhone: '0333-9992211',
          sellerSince: 'Shop',
          images: ['assets/images/banners/banner_furniture.jpg'],
          ownerId: 'seller_marwat_home',
          isNegotiable: false,
          visibility: ListingVisibility.shopOnly,
          shopId: 'shop_demo_3',
          condition: 'New',
        ),
      ];

  List<ChatThread> _initialChats() {
    final listings = _initialListings();
    return [
      ChatThread(
        id: 'chat_cg125',
        peerName: 'Tariq Mahmood',
        lastMessage: 'Is the Honda CG 125 still available?',
        time: '10:42 AM',
        unreadCount: 2,
        listing: listings[0],
        messages: const [
          ChatMessage(
            text: 'Assalam-o-Alaikum, is the Honda CG 125 still available?',
            time: '10:38 AM',
            isMe: true,
          ),
          ChatMessage(
            text:
                'Wa-Alaikum-Assalam. Yes, it is available in Lakki City. You can visit after 4 PM to check it.',
            time: '10:40 AM',
            isMe: false,
          ),
          ChatMessage(
            text: 'Thank you! Is the price slightly negotiable on the spot?',
            time: '10:42 AM',
            isMe: true,
          ),
        ],
      ),
      ChatThread(
        id: 'chat_a54',
        peerName: 'Sadia Nawaz',
        lastMessage: 'Yes, box and original charger are included.',
        time: 'Yesterday',
        unreadCount: 0,
        listing: listings[2],
        messages: const [
          ChatMessage(
            text: 'Does it come with original box and charger?',
            time: 'Yesterday',
            isMe: true,
          ),
          ChatMessage(
            text: 'Yes, box and original charger are included.',
            time: 'Yesterday',
            isMe: false,
          ),
        ],
      ),
      ChatThread(
        id: 'chat_tractor',
        peerName: 'Bilal Khan',
        lastMessage: 'You can inspect the tractor in Serai Naurang.',
        time: 'Dec 4',
        unreadCount: 0,
        listing: listings[1],
        messages: const [
          ChatMessage(
            text: 'Where can I inspect the tractor?',
            time: 'Dec 4',
            isMe: true,
          ),
          ChatMessage(
            text: 'You can inspect the tractor in Serai Naurang.',
            time: 'Dec 4',
            isMe: false,
          ),
        ],
      ),
    ];
  }

  List<AppNotification> _initialNotifications() {
    return const [
      AppNotification(
        id: 'n1',
        title: 'New message from Tariq Mahmood',
        body: '"Is the Honda CG 125 still available?"',
        time: '5 mins ago',
        kind: NotificationKind.message,
        isUnread: true,
      ),
      AppNotification(
        id: 'n2',
        title: 'Post approved',
        body:
            'Your listing "Suzuki Alto VXL 2022" is now Active and visible across Pakistan.',
        time: '2 hours ago',
        kind: NotificationKind.approved,
      ),
      AppNotification(
        id: 'n3',
        title: 'Payment confirmed',
        body:
            'Admin verified your Rs. 50 WhatsApp payment for "Massey Ferguson 240 Tractor".',
        time: 'Yesterday',
        kind: NotificationKind.payment,
      ),
      AppNotification(
        id: 'n4',
        title: 'Post rejected',
        body:
            '"Used iPhone 13" needs clearer photos showing the device screen. Edit and resubmit.',
        time: 'Dec 4',
        kind: NotificationKind.rejected,
      ),
      AppNotification(
        id: 'n5',
        title: 'Account updated',
        body: 'Your WhatsApp contact number was updated successfully.',
        time: 'Dec 2',
        kind: NotificationKind.account,
      ),
    ];
  }

  // ---------------------------------------------------------------------------
  // Shop Marketplace
  // ---------------------------------------------------------------------------

  List<ShopModel> searchShops({
    String query = '',
    String category = 'All',
    String city = '',
  }) {
    final q = query.trim().toLowerCase();
    final c = city.trim().toLowerCase();
    return publicShops.where((shop) {
      if (category != 'All' &&
          MarketplaceCategories.normalizeCategory(shop.category).toLowerCase() !=
              MarketplaceCategories.normalizeCategory(category).toLowerCase()) {
        return false;
      }
      if (c.isNotEmpty &&
          c != 'all' &&
          !shop.city.toLowerCase().contains(c)) {
        return false;
      }
      if (q.isNotEmpty) {
        final matchName = shop.name.toLowerCase().contains(q);
        final matchCategory = shop.category.toLowerCase().contains(q);
        final matchCity = shop.city.toLowerCase().contains(q);
        final matchProduct = shopProducts(shop.id).any(
          (p) =>
              p.title.toLowerCase().contains(q) ||
              p.category.toLowerCase().contains(q),
        );
        if (!matchName && !matchCategory && !matchCity && !matchProduct) {
          return false;
        }
      }
      return true;
    }).toList();
  }

  List<ListingItem> activeListingsForSeller(
    String sellerId, {
    String? sellerName,
  }) {
    final trimmedId = sellerId.trim().toLowerCase();
    final trimmedName = (sellerName ?? '').trim().toLowerCase();
    return _listings.where((item) {
      if (item.status != PostStatus.active) return false;
      if (item.isShopOnly) {
        if (!publicShops.any((s) => s.id == item.shopId)) return false;
      }
      final ownerMatch = trimmedId.isNotEmpty &&
          item.effectiveOwnerId.trim().toLowerCase() == trimmedId;
      final nameMatch = trimmedName.isNotEmpty &&
          item.sellerName.trim().toLowerCase() == trimmedName;
      return ownerMatch || nameMatch;
    }).toList();
  }

  List<({ShopModel shop, ListingItem product})> searchShopProducts({
    String query = '',
    String category = 'All',
  }) {
    final q = query.trim().toLowerCase();
    final results = <({ShopModel shop, ListingItem product})>[];
    final seenIds = <String>{};
    final currentDistrict = _currentLocation.district.trim().toLowerCase();
    final currentArea = _currentLocation.area.trim().toLowerCase();

    for (final shop in publicShops) {
      if (category != 'All') {
        final targetNorm =
            MarketplaceCategories.normalizeCategory(category).toLowerCase();
        final shopNorm =
            MarketplaceCategories.normalizeCategory(shop.category).toLowerCase();
        final exactShopMatch =
            shop.category.trim().toLowerCase() == category.trim().toLowerCase();
        if (!exactShopMatch && shopNorm != targetNorm) {
          continue;
        }
      }
      for (final product in shopProducts(shop.id)) {
        final matches = q.isEmpty ||
            product.title.toLowerCase().contains(q) ||
            product.category.toLowerCase().contains(q) ||
            product.description.toLowerCase().contains(q);
        if (matches && seenIds.add(product.id)) {
          results.add((shop: shop, product: product));
        }
      }
    }

    if (!_currentLocation.isAllPakistan &&
        (currentArea.isNotEmpty || currentDistrict.isNotEmpty)) {
      int rank(({ShopModel shop, ListingItem product}) entry) {
        final pArea = entry.product.area.trim().toLowerCase();
        final sArea = (entry.shop.area ?? '').trim().toLowerCase();
        final pDist = entry.product.district.trim().toLowerCase();
        final sCity = entry.shop.city.trim().toLowerCase();
        if (currentArea.isNotEmpty &&
            (pArea.contains(currentArea) ||
                currentArea.contains(pArea) && pArea.isNotEmpty ||
                (sArea.isNotEmpty && sArea.contains(currentArea)))) {
          return 0; // 1st: Exact Area
        }
        if (currentDistrict.isNotEmpty &&
            (pDist.contains(currentDistrict) ||
                sCity.contains(currentDistrict))) {
          return 1; // 2nd: Same District / City
        }
        return 2; // 3rd: All Pakistan
      }

      results.sort((a, b) => rank(a).compareTo(rank(b)));
    }
    return results;
  }

  ShopModel? shopById(String shopId) =>
      _shops.where((s) => s.id == shopId).firstOrNull;

  List<ListingItem> shopProducts(String shopId) {
    final shop = shopById(shopId);
    if (shop == null) return const [];
    final idSet = shop.linkedListingIds.toSet();
    return _listings
        .where(
          (item) =>
              item.status == PostStatus.active &&
              !_blockedUsers.containsKey(item.effectiveOwnerId) &&
              ((item.isShopOnly && item.shopId == shopId) ||
                  idSet.contains(item.id)),
        )
        .toList();
  }

  List<ChatThread> shopEnquiries(ShopModel shop) {
    final linked = shop.linkedListingIds.toSet();
    return chats
        .where(
          (c) =>
              c.listing.id == 'shop_${shop.id}' ||
              linked.contains(c.listing.id),
        )
        .toList();
  }

  BackendActionResult createShop({
    required String name,
    required String category,
    required String city,
    String? address,
    required String description,
    required String contactNumber,
    String logoImage = '',
    String coverImage = '',
    String? paymentReferenceCode,
    String? paymentReceiptPath,
  }) {
    if (!_isLoggedIn) {
      return const BackendActionResult(
        success: false,
        errorKey: 'sign_in_required',
      );
    }
    if (myShop != null) {
      return const BackendActionResult(
        success: false,
        errorKey: 'already_has_shop',
      );
    }
    if (name.trim().isEmpty ||
        category.trim().isEmpty ||
        city.trim().isEmpty ||
        description.trim().isEmpty ||
        contactNumber.trim().isEmpty) {
      return const BackendActionResult(
        success: false,
        errorKey: 'invalid_shop_fields',
      );
    }
    if (paymentReferenceCode != null &&
        paymentReceiptPath != null &&
        _isDuplicateReceipt(paymentReferenceCode, paymentReceiptPath)) {
      return const BackendActionResult(
        success: false,
        errorKey: 'duplicate_receipt',
      );
    }

    final nowMs = DateTime.now().millisecondsSinceEpoch;
    final shopId = 'shop_$nowMs';
    final hasReceipt = paymentReferenceCode != null &&
        paymentReferenceCode.trim().isNotEmpty &&
        paymentReceiptPath != null &&
        paymentReceiptPath.trim().isNotEmpty;

    final subRecord = hasReceipt
        ? ShopSubscriptionRecord(
            id: 'sub_$nowMs',
            shopId: shopId,
            amountPkr: shopSubscriptionFeePkr,
            durationDays: shopSubscriptionDurationDays,
            status: ShopSubscriptionStatus.pending,
            isRenewal: false,
            referenceCode: paymentReferenceCode.trim(),
            receiptPath: paymentReceiptPath.trim(),
            createdAtMs: nowMs,
          )
        : null;

    final shop = ShopModel(
      id: shopId,
      ownerId: _userId,
      ownerName: _userName,
      name: name.trim(),
      category: category.trim(),
      city: city.trim(),
      address: address?.trim().isEmpty == true ? null : address?.trim(),
      description: description.trim(),
      contactNumber: contactNumber.trim(),
      logoImage: logoImage.trim(),
      coverImage: coverImage.trim(),
      approvalStatus:
          hasReceipt ? ShopApprovalStatus.pending : ShopApprovalStatus.approved,
      subscriptionStatus: hasReceipt
          ? ShopSubscriptionStatus.pending
          : ShopSubscriptionStatus.active,
      isVerified: isUserIdentityVerified,
      verificationStatus: isUserIdentityVerified
          ? ShopVerificationStatus.verified
          : ShopVerificationStatus.notSubmitted,
      createdAtMs: nowMs,
      paymentReferenceCode: paymentReferenceCode?.trim(),
      paymentReceiptPath: paymentReceiptPath?.trim(),
      subscriptionHistory: subRecord != null ? [subRecord] : const [],
    );
    _shops = [shop, ..._shops];
    unawaited(_backend.saveShops(_shops));
    if (BackendConfig.isApiEnabled) {
      unawaited(
        _api.post(
          '/api/v1/shops',
          body: {
            'name': shop.name,
            'category': shop.category,
            'city': shop.city,
            if (shop.address != null) 'address': shop.address,
            'description': shop.description,
            'contactPhone': shop.contactNumber,
            if (hasReceipt) 'referenceCode': paymentReferenceCode.trim(),
            if (hasReceipt) 'proofUrl': paymentReceiptPath.trim(),
          },
        ),
      );
    }

    if (hasReceipt) {
      final tx = PaymentTransactionRecord(
        id: 'pay_$nowMs',
        userId: _userId,
        purpose: PaymentPurposeType.shopApplication,
        targetId: shopId,
        targetTitle: shop.name,
        amountPkr: shopSubscriptionFeePkr,
        referenceCode: paymentReferenceCode.trim(),
        receiptPath: paymentReceiptPath.trim(),
        status: PaymentVerificationStatus.pending,
        createdAtMs: nowMs,
      );
      _payments = [tx, ..._payments];
      unawaited(_backend.savePayments(_payments));
      _notifications = [
        AppNotification(
          id: 'n_shop_app_$nowMs',
          title: 'Shop Application Pending',
          body:
              'Your Rs. $shopSubscriptionFeePkr receipt for "${shop.name}" is pending admin approval.',
          time: 'Just now',
          kind: NotificationKind.payment,
          isUnread: true,
        ),
        ..._notifications,
      ];
    }

    notifyListeners();
    return const BackendActionResult(success: true);
  }

  BackendActionResult renewShopSubscription({
    required String shopId,
    String referenceCode = '',
    String receiptPath = '',
  }) {
    if (!_isLoggedIn) {
      return const BackendActionResult(
        success: false,
        errorKey: 'sign_in_required',
      );
    }
    final index = _shops.indexWhere((s) => s.id == shopId);
    if (index == -1) {
      return const BackendActionResult(
        success: false,
        errorKey: 'shop_not_found',
      );
    }
    final shop = _shops[index];
    if (shop.ownerId != _userId) {
      return const BackendActionResult(
        success: false,
        errorKey: 'unauthorized',
      );
    }
    final hasRef = referenceCode.trim().length >= 3;
    final hasReceipt = receiptPath.trim().isNotEmpty;
    if (!hasRef && !hasReceipt) {
      return const BackendActionResult(
        success: false,
        errorKey: 'invalid_receipt',
      );
    }
    if (_isDuplicateReceipt(referenceCode, receiptPath)) {
      return const BackendActionResult(
        success: false,
        errorKey: 'duplicate_receipt',
      );
    }
    final alreadyPending = shop.subscriptionHistory.any(
      (s) => s.isRenewal && s.status == ShopSubscriptionStatus.pending,
    );
    if (alreadyPending) {
      return const BackendActionResult(
        success: false,
        errorKey: 'renewal_already_pending',
      );
    }

    final nowMs = DateTime.now().millisecondsSinceEpoch;
    final record = ShopSubscriptionRecord(
      id: 'sub_ren_$nowMs',
      shopId: shopId,
      amountPkr: shopSubscriptionFeePkr,
      durationDays: shopSubscriptionDurationDays,
      status: ShopSubscriptionStatus.pending,
      isRenewal: true,
      referenceCode: referenceCode.trim(),
      receiptPath: receiptPath.trim(),
      createdAtMs: nowMs,
    );
    _shops[index] = shop.copyWith(
      subscriptionHistory: [record, ...shop.subscriptionHistory],
    );
    unawaited(_backend.saveShops(_shops));

    final tx = PaymentTransactionRecord(
      id: 'pay_ren_$nowMs',
      userId: _userId,
      purpose: PaymentPurposeType.shopRenewal,
      targetId: shopId,
      targetTitle: '${shop.name} (Renewal)',
      amountPkr: shopSubscriptionFeePkr,
      referenceCode: referenceCode.trim(),
      receiptPath: receiptPath.trim(),
      status: PaymentVerificationStatus.pending,
      createdAtMs: nowMs,
    );
    _payments = [tx, ..._payments];
    unawaited(_backend.savePayments(_payments));
    if (BackendConfig.isApiEnabled) {
      unawaited(
        _api.post(
          '/api/v1/shops/me/renew',
          body: {
            'referenceCode': referenceCode.trim(),
            'proofUrl': receiptPath.trim(),
          },
        ),
      );
    }
    _notifications = [
      AppNotification(
        id: 'n_ren_$nowMs',
        title: 'Shop Renewal Submitted',
        body:
            'Your Rs. $shopSubscriptionFeePkr renewal receipt for "${shop.name}" is pending admin approval.',
        time: 'Just now',
        kind: NotificationKind.payment,
        isUnread: true,
      ),
      ..._notifications,
    ];
    notifyListeners();
    return const BackendActionResult(success: true);
  }

  void _checkShopSubscriptionExpiryInternal() {
    final nowMs = DateTime.now().millisecondsSinceEpoch;
    var changed = false;
    for (var i = 0; i < _shops.length; i++) {
      final shop = _shops[i];
      if (shop.approvalStatus == ShopApprovalStatus.approved &&
          shop.subscriptionStatus == ShopSubscriptionStatus.active &&
          shop.subscriptionExpiresAtMs != null &&
          shop.subscriptionExpiresAtMs! <= nowMs) {
        _shops[i] = shop.copyWith(
          subscriptionStatus: ShopSubscriptionStatus.expired,
          isTemporarilyDeactivated: true,
        );
        changed = true;
      }
    }
    if (changed) {
      unawaited(_backend.saveShops(_shops));
    }
  }

  @visibleForTesting
  void adminApproveShopForTesting(String shopId, {int durationDays = 30}) {
    final index = _shops.indexWhere((s) => s.id == shopId);
    if (index == -1) return;
    final nowMs = DateTime.now().millisecondsSinceEpoch;
    final expMs = nowMs + durationDays * Duration.millisecondsPerDay;
    final shop = _shops[index];
    _shops[index] = shop.copyWith(
      approvalStatus: ShopApprovalStatus.approved,
      subscriptionStatus: ShopSubscriptionStatus.active,
      subscriptionStartedAtMs: nowMs,
      subscriptionExpiresAtMs: expMs,
      isTemporarilyDeactivated: false,
      subscriptionHistory: shop.subscriptionHistory
          .map(
            (r) => r.status == ShopSubscriptionStatus.pending
                ? r.copyWith(
                    status: ShopSubscriptionStatus.active,
                    startsAtMs: nowMs,
                    expiresAtMs: expMs,
                  )
                : r,
          )
          .toList(),
    );
    _payments = _payments
        .map(
          (p) => p.targetId == shopId &&
                  p.status == PaymentVerificationStatus.pending
              ? p.copyWith(status: PaymentVerificationStatus.verified)
              : p,
        )
        .toList();
    unawaited(_backend.saveShops(_shops));
    notifyListeners();
  }

  @visibleForTesting
  void adminExpireShopForTesting(String shopId) {
    final index = _shops.indexWhere((s) => s.id == shopId);
    if (index == -1) return;
    _shops[index] = _shops[index].copyWith(
      subscriptionStatus: ShopSubscriptionStatus.expired,
      subscriptionExpiresAtMs: DateTime.now().millisecondsSinceEpoch - 1000,
      isTemporarilyDeactivated: true,
    );
    notifyListeners();
  }

  @visibleForTesting
  void adminVerifyAdPaymentForTesting(String listingId, {required bool approve}) {
    final idx = _listings.indexWhere((l) => l.id == listingId);
    if (idx != -1) {
      _listings[idx] = _listings[idx].copyWith(
        status: approve ? PostStatus.active : PostStatus.rejected,
      );
    }
    _payments = _payments
        .map(
          (p) => p.targetId == listingId &&
                  p.purpose == PaymentPurposeType.paidAd &&
                  p.status == PaymentVerificationStatus.pending
              ? p.copyWith(
                  status: approve
                      ? PaymentVerificationStatus.verified
                      : PaymentVerificationStatus.rejected,
                )
              : p,
        )
        .toList();
    notifyListeners();
  }

  final Map<String, Map<String, String>> _privateShopVerificationDocs = {};

  BackendActionResult submitShopVerification({
    required String shopId,
    required String cnicFrontPath,
    required String cnicBackPath,
    required String selfiePath,
  }) {
    if (!_isLoggedIn) {
      return const BackendActionResult(
        success: false,
        errorKey: 'sign_in_required',
      );
    }
    final index = _shops.indexWhere((s) => s.id == shopId);
    if (index == -1) {
      return const BackendActionResult(
        success: false,
        errorKey: 'shop_not_found',
      );
    }
    final shop = _shops[index];
    if (shop.ownerId != _userId) {
      return const BackendActionResult(
        success: false,
        errorKey: 'unauthorized',
      );
    }
    if (shop.verificationStatus == ShopVerificationStatus.verified) {
      return const BackendActionResult(
        success: false,
        errorKey: 'already_verified',
      );
    }
    if (shop.verificationStatus == ShopVerificationStatus.pending) {
      return const BackendActionResult(
        success: false,
        errorKey: 'verification_pending',
      );
    }
    final paths = [cnicFrontPath.trim(), cnicBackPath.trim(), selfiePath.trim()];
    if (paths.any((p) => p.isEmpty)) {
      return const BackendActionResult(
        success: false,
        errorKey: 'invalid_verification_docs',
      );
    }
    if (paths.any((p) => RegExp(r'^https?://', caseSensitive: false).hasMatch(p))) {
      return const BackendActionResult(
        success: false,
        errorKey: 'public_url_not_allowed',
      );
    }

    _privateShopVerificationDocs[shopId] = {
      'cnicFrontKey': 'private/kyc/$shopId/cnic-front/${paths[0]}',
      'cnicBackKey': 'private/kyc/$shopId/cnic-back/${paths[1]}',
      'selfieKey': 'private/kyc/$shopId/selfie/${paths[2]}',
    };
    if (BackendConfig.isApiEnabled) {
      unawaited(
        _api.post(
          '/api/v1/shops/me/verification',
          body: _privateShopVerificationDocs[shopId]!,
        ),
      );
    }

    _shops[index] = shop.copyWith(
      verificationStatus: ShopVerificationStatus.pending,
      clearVerificationRejectionReason: true,
    );
    unawaited(_backend.saveShops(_shops));

    final nowMs = DateTime.now().millisecondsSinceEpoch;
    _notifications = [
      AppNotification(
        id: 'n_ver_$nowMs',
        title: 'Identity Verification Submitted',
        body:
            'Your CNIC & selfie documents for "${shop.name}" are pending admin review.',
        time: 'Just now',
        kind: NotificationKind.account,
        isUnread: true,
      ),
      ..._notifications,
    ];
    notifyListeners();
    return const BackendActionResult(success: true);
  }

  @visibleForTesting
  void adminReviewShopVerificationForTesting(
    String shopId, {
    required bool approve,
    String? rejectionReason,
  }) {
    final index = _shops.indexWhere((s) => s.id == shopId);
    if (index == -1) return;
    final shop = _shops[index];
    _shops[index] = shop.copyWith(
      isVerified: approve,
      verificationStatus: approve
          ? ShopVerificationStatus.verified
          : ShopVerificationStatus.rejected,
      verificationRejectionReason: approve
          ? null
          : (rejectionReason ?? 'Documents could not be verified'),
      clearVerificationRejectionReason: approve,
    );
    if (approve && shop.ownerId == _userId) {
      _userVerificationStatus = ShopVerificationStatus.verified;
      _userVerificationRejectionReason = null;
    }
    notifyListeners();
  }

  BackendActionResult submitUserVerification({
    required String cnicFrontPath,
    required String cnicBackPath,
    required String selfiePath,
  }) {
    if (!_isLoggedIn) {
      return const BackendActionResult(
        success: false,
        errorKey: 'sign_in_required',
      );
    }
    if (_userVerificationStatus == ShopVerificationStatus.verified) {
      return const BackendActionResult(
        success: false,
        errorKey: 'already_verified',
      );
    }
    if (_userVerificationStatus == ShopVerificationStatus.pending) {
      return const BackendActionResult(
        success: false,
        errorKey: 'verification_pending',
      );
    }
    final paths = [cnicFrontPath.trim(), cnicBackPath.trim(), selfiePath.trim()];
    if (paths.any((p) => p.isEmpty)) {
      return const BackendActionResult(
        success: false,
        errorKey: 'invalid_verification_docs',
      );
    }
    if (paths.any((p) => RegExp(r'^https?://', caseSensitive: false).hasMatch(p))) {
      return const BackendActionResult(
        success: false,
        errorKey: 'public_url_not_allowed',
      );
    }

    _privateUserVerificationDocs[_userId] = {
      'cnicFrontKey': 'private/kyc/users/$_userId/cnic-front/${paths[0]}',
      'cnicBackKey': 'private/kyc/users/$_userId/cnic-back/${paths[1]}',
      'selfieKey': 'private/kyc/users/$_userId/selfie/${paths[2]}',
    };
    if (BackendConfig.isApiEnabled) {
      unawaited(
        _api.post(
          '/api/v1/users/me/verification',
          body: _privateUserVerificationDocs[_userId]!,
        ),
      );
    }
    _userVerificationStatus = ShopVerificationStatus.pending;
    _userVerificationRejectionReason = null;

    final nowMs = DateTime.now().millisecondsSinceEpoch;
    _notifications = [
      AppNotification(
        id: 'n_u_ver_$nowMs',
        title: 'Identity Verification Submitted',
        body: 'Your CNIC & selfie documents are pending admin review.',
        time: 'Just now',
        kind: NotificationKind.account,
        isUnread: true,
      ),
      ..._notifications,
    ];
    notifyListeners();
    return const BackendActionResult(success: true);
  }

  @visibleForTesting
  void adminReviewUserVerificationForTesting({
    required bool approve,
    String? rejectionReason,
  }) {
    _userVerificationStatus = approve
        ? ShopVerificationStatus.verified
        : ShopVerificationStatus.rejected;
    _userVerificationRejectionReason = approve
        ? null
        : (rejectionReason ?? 'Documents could not be verified');

    if (approve && myShop != null) {
      final shopIdx = _shops.indexWhere((s) => s.id == myShop!.id);
      if (shopIdx != -1) {
        _shops[shopIdx] = _shops[shopIdx].copyWith(
          isVerified: true,
          verificationStatus: ShopVerificationStatus.verified,
          clearVerificationRejectionReason: true,
        );
      }
    }
    notifyListeners();
  }

  List<ShopReview> shopReviews(String shopId) {
    final items = _shopReviews.where((r) => r.shopId == shopId).toList()
      ..sort((a, b) => b.createdAtMs.compareTo(a.createdAtMs));
    return items;
  }

  int shopReviewCount(String shopId) =>
      _shopReviews.where((r) => r.shopId == shopId).length;

  double shopAverageRating(String shopId) {
    final reviews = _shopReviews.where((r) => r.shopId == shopId).toList();
    if (reviews.isEmpty) return 0;
    final total = reviews.fold<int>(0, (sum, r) => sum + r.rating);
    return total / reviews.length;
  }

  BackendActionResult addShopReview({
    required String shopId,
    required int rating,
    required String comment,
    String? productTitle,
  }) {
    if (!_isLoggedIn) {
      return const BackendActionResult(
        success: false,
        errorKey: 'sign_in_required',
      );
    }
    final shop = shopById(shopId);
    if (shop == null) {
      return const BackendActionResult(
        success: false,
        errorKey: 'shop_not_found',
      );
    }
    if (shop.ownerId == _userId) {
      return const BackendActionResult(
        success: false,
        errorKey: 'cannot_review_own_shop',
      );
    }
    if (rating < 1 || rating > 5 || comment.trim().length < 3) {
      return const BackendActionResult(
        success: false,
        errorKey: 'invalid_review',
      );
    }
    final nowMs = DateTime.now().millisecondsSinceEpoch;
    final review = ShopReview(
      id: 'rev_${nowMs}_${_shopReviews.length}',
      shopId: shopId,
      reviewerId: _userId,
      reviewerName: _userName,
      rating: rating,
      comment: comment.trim(),
      productTitle: productTitle?.trim().isEmpty == true
          ? null
          : productTitle?.trim(),
      createdAtMs: nowMs,
    );
    _shopReviews = [review, ..._shopReviews];
    unawaited(_backend.saveShopReviews(_shopReviews));
    notifyListeners();
    return const BackendActionResult(success: true);
  }

  List<ShopReview> _initialShopReviews() {
    final nowMs = DateTime.now().millisecondsSinceEpoch;
    return [
      ShopReview(
        id: 'rev_demo_1',
        shopId: 'shop_demo_1',
        reviewerId: 'buyer_ahmad',
        reviewerName: 'Ahmad Khan',
        rating: 5,
        comment: 'Original PTA-approved phone and fast delivery. Recommended!',
        productTitle: 'Samsung Galaxy A54 5G 256GB PTA Approved',
        createdAtMs: nowMs - 2 * Duration.millisecondsPerDay,
      ),
      ShopReview(
        id: 'rev_demo_2',
        shopId: 'shop_demo_2',
        reviewerId: 'buyer_sana',
        reviewerName: 'Sana Ullah',
        rating: 4,
        comment: 'Good quality sneakers, exact same size as shown.',
        productTitle: 'Nike Running Sneakers Size 42',
        createdAtMs: nowMs - 4 * Duration.millisecondsPerDay,
      ),
    ];
  }

  BackendActionResult updateShop({
    required String shopId,
    required String name,
    required String category,
    required String city,
    String? address,
    required String description,
    required String contactNumber,
    String? logoImage,
    String? coverImage,
  }) {
    if (!_isLoggedIn) {
      return const BackendActionResult(
        success: false,
        errorKey: 'sign_in_required',
      );
    }
    final index = _shops.indexWhere((s) => s.id == shopId);
    if (index == -1) {
      return const BackendActionResult(
        success: false,
        errorKey: 'shop_not_found',
      );
    }
    final existing = _shops[index];
    if (existing.ownerId != _userId) {
      return const BackendActionResult(
        success: false,
        errorKey: 'unauthorized',
      );
    }
    if (name.trim().isEmpty ||
        category.trim().isEmpty ||
        city.trim().isEmpty ||
        description.trim().isEmpty ||
        contactNumber.trim().isEmpty) {
      return const BackendActionResult(
        success: false,
        errorKey: 'invalid_shop_fields',
      );
    }

    _shops[index] = existing.copyWith(
      name: name.trim(),
      category: category.trim(),
      city: city.trim(),
      address: address?.trim().isEmpty == true ? null : address?.trim(),
      description: description.trim(),
      contactNumber: contactNumber.trim(),
      logoImage: logoImage ?? existing.logoImage,
      coverImage: coverImage ?? existing.coverImage,
    );
    unawaited(_backend.saveShops(_shops));
    notifyListeners();
    return const BackendActionResult(success: true);
  }

  BackendActionResult linkListingToShop({
    required String shopId,
    required String listingId,
  }) {
    if (!_isLoggedIn) {
      return const BackendActionResult(
        success: false,
        errorKey: 'sign_in_required',
      );
    }
    final shopIndex = _shops.indexWhere((s) => s.id == shopId);
    if (shopIndex == -1) {
      return const BackendActionResult(
        success: false,
        errorKey: 'shop_not_found',
      );
    }
    final shop = _shops[shopIndex];
    if (shop.ownerId != _userId) {
      return const BackendActionResult(
        success: false,
        errorKey: 'unauthorized',
      );
    }
    if (!shop.isSubscriptionActive) {
      return const BackendActionResult(
        success: false,
        errorKey: 'shop_subscription_inactive',
      );
    }
    final listing = _listings.where((l) => l.id == listingId).firstOrNull;
    if (listing == null) {
      return const BackendActionResult(
        success: false,
        errorKey: 'listing_not_found',
      );
    }
    if (listing.effectiveOwnerId != _userId) {
      return const BackendActionResult(
        success: false,
        errorKey: 'unauthorized',
      );
    }
    if (shop.linkedListingIds.contains(listingId)) {
      return const BackendActionResult(success: true);
    }
    _shops[shopIndex] = shop.copyWith(
      linkedListingIds: [...shop.linkedListingIds, listingId],
    );
    unawaited(_backend.saveShops(_shops));
    notifyListeners();
    return const BackendActionResult(success: true);
  }

  BackendActionResult unlinkListingFromShop({
    required String shopId,
    required String listingId,
  }) {
    if (!_isLoggedIn) {
      return const BackendActionResult(
        success: false,
        errorKey: 'sign_in_required',
      );
    }
    final shopIndex = _shops.indexWhere((s) => s.id == shopId);
    if (shopIndex == -1) {
      return const BackendActionResult(
        success: false,
        errorKey: 'shop_not_found',
      );
    }
    final shop = _shops[shopIndex];
    if (shop.ownerId != _userId) {
      return const BackendActionResult(
        success: false,
        errorKey: 'unauthorized',
      );
    }
    if (!shop.isSubscriptionActive) {
      return const BackendActionResult(
        success: false,
        errorKey: 'shop_subscription_inactive',
      );
    }
    _shops[shopIndex] = shop.copyWith(
      linkedListingIds:
          shop.linkedListingIds.where((id) => id != listingId).toList(),
    );
    unawaited(_backend.saveShops(_shops));
    notifyListeners();
    return const BackendActionResult(success: true);
  }

  BackendActionResult createShopProduct({
    required String shopId,
    required String title,
    required int pricePkr,
    required String category,
    String? subcategory,
    required String condition,
    required String description,
    required String city,
    required String location,
    String? brand,
    List<String>? images,
    String? videoUrl,
    int? videoDurationSeconds,
    Map<String, String>? attributes,
  }) {
    if (!_isLoggedIn) {
      return const BackendActionResult(
        success: false,
        errorKey: 'sign_in_required',
      );
    }
    final shopIndex = _shops.indexWhere((s) => s.id == shopId);
    if (shopIndex == -1) {
      return const BackendActionResult(
        success: false,
        errorKey: 'shop_not_found',
      );
    }
    final shop = _shops[shopIndex];
    if (shop.ownerId != _userId) {
      return const BackendActionResult(
        success: false,
        errorKey: 'unauthorized',
      );
    }
    if (!shop.isSubscriptionActive) {
      return const BackendActionResult(
        success: false,
        errorKey: 'shop_subscription_inactive',
      );
    }
    final isFreeStarterTier = shop.subscriptionExpiresAtMs == null &&
        shop.subscriptionStatus == ShopSubscriptionStatus.active;
    if (isFreeStarterTier) {
      final existingCount =
          _listings.where((e) => e.shopId == shopId && e.isShopOnly).length;
      if (existingCount >= freeAdsLimit) {
        _shops[shopIndex] = shop.copyWith(
          subscriptionStatus: ShopSubscriptionStatus.expired,
        );
        _notifications = [
          AppNotification(
            id: 'notif_shop_quota_${DateTime.now().millisecondsSinceEpoch}',
            title: 'Shop Subscription Required',
            body:
                'Free 5-listing limit reached for "${shop.name}". Pay PKR 300/month to reactivate your shop. All your data is safe.',
            time: 'Just now',
            kind: NotificationKind.payment,
            isUnread: true,
          ),
          ..._notifications,
        ];
        unawaited(_backend.saveShops(_shops));
        notifyListeners();
        return const BackendActionResult(
          success: false,
          errorKey: 'shop_subscription_inactive',
        );
      }
    }
    if (!ShopCategories.isAllowedShopCategory(category)) {
      return const BackendActionResult(
        success: false,
        errorKey: 'shop_category_restricted',
      );
    }
    final now = DateTime.now();
    final startOfDayMs =
        DateTime(now.year, now.month, now.day).millisecondsSinceEpoch;
    final todayShopPosts = _listings
        .where((e) =>
            e.shopId == shopId &&
            e.isShopOnly &&
            e.createdAtMs >= startOfDayMs)
        .length;
    if (todayShopPosts >= shopDailyPostLimit) {
      return const BackendActionResult(
        success: false,
        errorKey: 'shop_daily_limit_reached',
      );
    }
    if (title.trim().isEmpty ||
        pricePkr <= 0 ||
        category.trim().isEmpty ||
        description.trim().isEmpty ||
        city.trim().isEmpty ||
        location.trim().isEmpty) {
      return const BackendActionResult(
        success: false,
        errorKey: 'invalid_shop_product',
      );
    }

    final validImages = (images ?? const <String>[])
        .where((p) => p.trim().isNotEmpty)
        .take(BackendService.maxImagesPerPost)
        .toList();
    final nowMs = DateTime.now().millisecondsSinceEpoch;
    final product = ListingItem(
      id: 'shop_prod_$nowMs',
      title: title.trim(),
      pricePkr: pricePkr,
      category: category.trim(),
      subcategory: subcategory?.trim().isNotEmpty == true
          ? subcategory!.trim()
          : null,
      province: 'Pakistan',
      district: city.trim(),
      area: location.trim(),
      timeAgo: 'Just now',
      postedLabel: 'Shop Product',
      description: description.trim(),
      sellerName: shop.name,
      sellerPhone: shop.contactNumber,
      sellerSince: 'Shop',
      images: validImages.isNotEmpty
          ? validImages
          : [
              if (shop.logoImage.isNotEmpty)
                shop.logoImage
              else
                'assets/images/products/electronics_laptop.svg',
            ],
      ownerId: _userId,
      createdAtMs: nowMs,
      isNegotiable: false,
      status: PostStatus.active,
      visibility: ListingVisibility.shopOnly,
      shopId: shop.id,
      condition: condition.trim().isEmpty ? 'New' : condition.trim(),
      brand: brand?.trim().isEmpty == true ? null : brand?.trim(),
      videoUrl: videoUrl != null && BackendService.isSupportedVideoPath(videoUrl)
          ? videoUrl.trim()
          : null,
      videoDurationSeconds: videoDurationSeconds,
      attributes: attributes ?? const {},
    );

    _listings = [product, ..._listings];
    _shops[shopIndex] = shop.copyWith(
      linkedListingIds: [product.id, ...shop.linkedListingIds],
    );
    _persistCustomListings();
    unawaited(_backend.saveShops(_shops));
    if (BackendConfig.isApiEnabled) {
      unawaited(_syncListingAndMediaToBackend(product, isShopProduct: true));
    }
    notifyListeners();
    return const BackendActionResult(success: true);
  }

  BackendActionResult updateShopProduct({
    required String shopId,
    required String productId,
    required String title,
    required int pricePkr,
    required String category,
    String? subcategory,
    required String condition,
    required String description,
    required String city,
    required String location,
    String? brand,
    List<String>? images,
    String? videoUrl,
    int? videoDurationSeconds,
    Map<String, String>? attributes,
  }) {
    if (!_isLoggedIn) {
      return const BackendActionResult(
        success: false,
        errorKey: 'sign_in_required',
      );
    }
    final shop = _shops.where((s) => s.id == shopId).firstOrNull;
    if (shop == null) {
      return const BackendActionResult(
        success: false,
        errorKey: 'shop_not_found',
      );
    }
    if (shop.ownerId != _userId) {
      return const BackendActionResult(
        success: false,
        errorKey: 'unauthorized',
      );
    }
    if (!shop.isSubscriptionActive) {
      return const BackendActionResult(
        success: false,
        errorKey: 'shop_subscription_inactive',
      );
    }
    final index = _listings.indexWhere(
      (e) => e.id == productId && e.isShopOnly && e.shopId == shopId,
    );
    if (index == -1) {
      return const BackendActionResult(
        success: false,
        errorKey: 'listing_not_found',
      );
    }
    final existing = _listings[index];
    if (existing.effectiveOwnerId != _userId) {
      return const BackendActionResult(
        success: false,
        errorKey: 'unauthorized',
      );
    }
    if (title.trim().isEmpty ||
        pricePkr <= 0 ||
        description.trim().isEmpty ||
        city.trim().isEmpty ||
        location.trim().isEmpty) {
      return const BackendActionResult(
        success: false,
        errorKey: 'invalid_shop_product',
      );
    }

    _listings[index] = existing.copyWith(
      title: title.trim(),
      pricePkr: pricePkr,
      category: category.trim(),
      subcategory: subcategory?.trim().isNotEmpty == true
          ? subcategory!.trim()
          : existing.subcategory,
      condition: condition.trim().isEmpty ? existing.condition : condition.trim(),
      description: description.trim(),
      district: city.trim(),
      area: location.trim(),
      brand: brand?.trim().isEmpty == true ? null : brand?.trim(),
      images: images != null && images.isNotEmpty ? images : existing.images,
      attributes: attributes ?? existing.attributes,
    );
    _persistCustomListings();
    notifyListeners();
    return const BackendActionResult(success: true);
  }

  BackendActionResult deleteShopProduct({
    required String shopId,
    required String productId,
  }) {
    if (!_isLoggedIn) {
      return const BackendActionResult(
        success: false,
        errorKey: 'sign_in_required',
      );
    }
    final shopIndex = _shops.indexWhere((s) => s.id == shopId);
    if (shopIndex == -1) {
      return const BackendActionResult(
        success: false,
        errorKey: 'shop_not_found',
      );
    }
    final shop = _shops[shopIndex];
    if (shop.ownerId != _userId) {
      return const BackendActionResult(
        success: false,
        errorKey: 'unauthorized',
      );
    }
    if (!shop.isSubscriptionActive) {
      return const BackendActionResult(
        success: false,
        errorKey: 'shop_subscription_inactive',
      );
    }
    final existing = _listings
        .where((e) => e.id == productId && e.isShopOnly && e.shopId == shopId)
        .firstOrNull;
    if (existing == null) {
      return const BackendActionResult(
        success: false,
        errorKey: 'listing_not_found',
      );
    }
    if (existing.effectiveOwnerId != _userId) {
      return const BackendActionResult(
        success: false,
        errorKey: 'unauthorized',
      );
    }

    _listings = _listings.where((e) => e.id != productId).toList();
    _shops[shopIndex] = shop.copyWith(
      linkedListingIds:
          shop.linkedListingIds.where((id) => id != productId).toList(),
    );
    _persistCustomListings();
    unawaited(_backend.saveShops(_shops));
    notifyListeners();
    return const BackendActionResult(success: true);
  }

  /// Only authorized admins can approve/reject shops or grant verification.
  BackendActionResult adminReviewShop({
    required String shopId,
    required ShopApprovalStatus status,
    bool verified = false,
    required bool isAuthorizedAdmin,
  }) {
    if (!isAuthorizedAdmin) {
      return const BackendActionResult(
        success: false,
        errorKey: 'unauthorized',
      );
    }
    final index = _shops.indexWhere((s) => s.id == shopId);
    if (index == -1) {
      return const BackendActionResult(
        success: false,
        errorKey: 'shop_not_found',
      );
    }
    final nowMs = DateTime.now().millisecondsSinceEpoch;
    final isApproved = status == ShopApprovalStatus.approved;
    final isVer = isApproved ? verified : false;
    _shops[index] = _shops[index].copyWith(
      approvalStatus: status,
      isVerified: isVer,
      verificationStatus: isVer
          ? ShopVerificationStatus.verified
          : _shops[index].verificationStatus,
      subscriptionStatus: isApproved
          ? ShopSubscriptionStatus.active
          : ShopSubscriptionStatus.rejected,
      subscriptionStartedAtMs: isApproved ? nowMs : null,
      subscriptionExpiresAtMs: isApproved
          ? nowMs + shopSubscriptionDurationDays * Duration.millisecondsPerDay
          : null,
      isTemporarilyDeactivated: false,
    );
    unawaited(_backend.saveShops(_shops));
    notifyListeners();
    return const BackendActionResult(success: true);
  }

  String? openOrCreateShopChat(ShopModel shop) {
    if (!_isLoggedIn) return null;
    if (shop.ownerId == _userId) return null;
    if (_blockedUsers.containsKey(shop.ownerId)) return null;

    final threadListingId = 'shop_${shop.id}';
    final existing = _chats
        .where(
          (c) =>
              c.listing.id == threadListingId &&
              c.effectivePeerId == shop.ownerId,
        )
        .firstOrNull;
    if (existing != null) return existing.id;

    final shopListing = ListingItem(
      id: threadListingId,
      title: shop.name,
      pricePkr: 0,
      category: shop.category,
      province: 'Pakistan',
      district: shop.city,
      area: shop.city,
      timeAgo: 'Now',
      postedLabel: 'Shop',
      description: shop.description,
      sellerName: shop.ownerName,
      sellerPhone: shop.contactNumber,
      sellerSince: 'Shop',
      images: shop.logoImage.isNotEmpty ? [shop.logoImage] : const [],
      ownerId: shop.ownerId,
    );

    final newThread = ChatThread(
      id: 'chat_shop_${DateTime.now().millisecondsSinceEpoch}',
      peerName: shop.ownerName,
      lastMessage: 'Started chat with ${shop.name}',
      time: 'Now',
      unreadCount: 0,
      listing: shopListing,
      peerId: shop.ownerId,
      messages: [
        ChatMessage(
          text: 'Started chat with ${shop.name}',
          time: 'Now',
          isMe: true,
        ),
      ],
    );
    _chats = [newThread, ..._chats];
    notifyListeners();
    return newThread.id;
  }

  List<ShopModel> _initialShops() {
    final nowMs = DateTime.now().millisecondsSinceEpoch;
    final demoExpiryMs = nowMs + 25 * Duration.millisecondsPerDay;
    return [
      ShopModel(
        id: 'shop_demo_1',
        ownerId: 'seller_zainab_electronics',
        ownerName: 'Zainab Mobile Hub',
        name: 'Zainab Mobile & Tech',
        category: 'Electronics',
        city: 'Lakki Marwat',
        address: 'Main Bazar, Lakki City',
        description:
            'PTA-approved smartphones, laptops, and original accessories.',
        contactNumber: '0301-5551122',
        logoImage: 'assets/images/products/mobile_a54.jpg',
        coverImage: 'assets/images/banners/banner_electronics.jpg',
        linkedListingIds: const ['a54', 'laptop_hp'],
        approvalStatus: ShopApprovalStatus.approved,
        subscriptionStatus: ShopSubscriptionStatus.active,
        subscriptionStartedAtMs: nowMs,
        subscriptionExpiresAtMs: demoExpiryMs,
        isVerified: true,
        verificationStatus: ShopVerificationStatus.verified,
        createdAtMs: 1700000100000,
      ),
      ShopModel(
        id: 'shop_demo_2',
        ownerId: 'seller_khan_fashion',
        ownerName: 'Khan Footwear & Style',
        name: 'Khan Style Studio',
        category: 'Fashion',
        city: 'Lahore',
        address: 'Liberty Market, Gulberg',
        description:
            'Quality sneakers, eastern wear, and everyday fashion essentials.',
        contactNumber: '0321-4447788',
        logoImage: 'assets/images/products/shoes_sneakers.jpg',
        coverImage: 'assets/images/categories/cat_clothing.jpg',
        linkedListingIds: const ['shoes_nike', 'kurta_cotton'],
        approvalStatus: ShopApprovalStatus.approved,
        subscriptionStatus: ShopSubscriptionStatus.active,
        subscriptionStartedAtMs: nowMs,
        subscriptionExpiresAtMs: demoExpiryMs,
        isVerified: false,
        createdAtMs: 1700000050000,
      ),
      ShopModel(
        id: 'shop_demo_3',
        ownerId: 'seller_marwat_home',
        ownerName: 'Marwat Home Living',
        name: 'Marwat Home Decor',
        category: 'Home',
        city: 'Peshawar',
        address: 'University Road, Peshawar',
        description: 'Modern wooden furniture and home decor items.',
        contactNumber: '0333-9992211',
        logoImage: 'assets/images/banners/banner_furniture.jpg',
        coverImage: 'assets/images/products/property_house.jpg',
        linkedListingIds: const ['sofa_5seater'],
        approvalStatus: ShopApprovalStatus.approved,
        subscriptionStatus: ShopSubscriptionStatus.active,
        subscriptionStartedAtMs: nowMs,
        subscriptionExpiresAtMs: demoExpiryMs,
        isVerified: true,
        verificationStatus: ShopVerificationStatus.verified,
        createdAtMs: 1700000020000,
      ),
    ];
  }

  // -------------------------------------------------------------------------
  // Shop Follow / Unfollow, Owner Replies, Shop Reporting
  // -------------------------------------------------------------------------

  final Map<String, Set<String>> _shopFollowers = <String, Set<String>>{};
  final List<Map<String, dynamic>> _shopReports = <Map<String, dynamic>>[];

  bool isFollowingShop(String shopId) =>
      _isLoggedIn && (_shopFollowers[shopId]?.contains(_userId) ?? false);

  int shopFollowersCount(String shopId) =>
      _shopFollowers[shopId]?.length ?? 0;

  Future<BackendActionResult> toggleFollowShop(String shopId) async {
    if (!_isLoggedIn) {
      return const BackendActionResult(
        success: false,
        errorKey: 'login_required',
      );
    }
    final set = _shopFollowers.putIfAbsent(shopId, () => <String>{});
    final wasFollowing = set.contains(_userId);
    if (wasFollowing) {
      set.remove(_userId);
    } else {
      set.add(_userId);
    }
    notifyListeners();

    if (BackendConfig.isApiEnabled) {
      if (wasFollowing) {
        await _api.delete('/api/v1/shops/$shopId/follow');
      } else {
        await _api.post('/api/v1/shops/$shopId/follow');
      }
    }
    return const BackendActionResult(success: true);
  }

  Future<BackendActionResult> replyToShopReview({
    required String shopId,
    required String reviewId,
    required String reply,
  }) async {
    if (!_isLoggedIn) {
      return const BackendActionResult(
        success: false,
        errorKey: 'login_required',
      );
    }
    final trimmed = reply.trim();
    if (trimmed.length < 2) {
      return const BackendActionResult(
        success: false,
        errorKey: 'Reply must be at least 2 characters.',
      );
    }
    final shop = shopById(shopId);
    if (shop == null || shop.ownerId != _userId) {
      return const BackendActionResult(
        success: false,
        errorKey: 'Only the shop owner can reply to reviews.',
      );
    }
    final idx = _shopReviews.indexWhere((r) => r.id == reviewId);
    if (idx < 0) {
      return const BackendActionResult(
        success: false,
        errorKey: 'Review not found.',
      );
    }
    _shopReviews[idx] = _shopReviews[idx].copyWith(
      ownerReply: trimmed,
      ownerRepliedAtMs: DateTime.now().millisecondsSinceEpoch,
    );
    notifyListeners();
    if (BackendConfig.isApiEnabled) {
      await _api.post('/api/v1/reviews/$reviewId/reply', body: {'reply': trimmed});
    }
    return const BackendActionResult(success: true);
  }

  Future<BackendActionResult> reportShop({
    required String shopId,
    required String reason,
    String? details,
  }) async {
    if (!_isLoggedIn) {
      return const BackendActionResult(
        success: false,
        errorKey: 'login_required',
      );
    }
    _shopReports.add({
      'shopId': shopId,
      'reporterId': _userId,
      'reason': reason,
      'details': details?.trim(),
      'createdAtMs': DateTime.now().millisecondsSinceEpoch,
    });
    if (BackendConfig.isApiEnabled) {
      await _api.post('/api/v1/reports/shops', body: {
        'shopId': shopId,
        'reason': reason,
        if (details != null && details.trim().isNotEmpty) 'details': details.trim(),
      });
    }
    return const BackendActionResult(success: true);
  }

  // -------------------------------------------------------------------------
  // Referral System
  // -------------------------------------------------------------------------

  final List<ReferralRecord> _referralHistory = <ReferralRecord>[];
  String? _appliedReferralCode;

  String get referralCode {
    final base = _userId.replaceAll(RegExp(r'[^a-zA-Z0-9]'), '').toUpperCase();
    final suffix = base.isEmpty ? 'USER01' : base.padRight(6, '0').substring(0, 6);
    return 'LKM-$suffix';
  }

  String get referralLink => 'https://lakkimarket.app/join?ref=$referralCode';

  List<ReferralRecord> get referralHistory => List.unmodifiable(_referralHistory);

  Future<BackendActionResult> applyReferralCode(String code) async {
    if (!_isLoggedIn) {
      return const BackendActionResult(
        success: false,
        errorKey: 'Please sign in first.',
      );
    }
    final normalized = code.trim().toUpperCase();
    if (normalized.length < 4) {
      return const BackendActionResult(
        success: false,
        errorKey: 'Enter a valid referral code.',
      );
    }
    if (normalized == referralCode) {
      return const BackendActionResult(
        success: false,
        errorKey: 'You cannot refer yourself.',
      );
    }
    if (_appliedReferralCode != null) {
      return const BackendActionResult(
        success: false,
        errorKey: 'A referral code has already been applied.',
      );
    }
    if (BackendConfig.isApiEnabled) {
      final resp = await _api.post(
        '/api/v1/referrals/apply',
        body: {'referralCode': normalized},
      );
      if (!resp.ok) {
        return BackendActionResult(
          success: false,
          errorKey: resp.message ?? 'Could not apply referral code.',
        );
      }
    }
    _appliedReferralCode = normalized;
    _referralHistory.insert(
      0,
      ReferralRecord(
        id: 'ref_${DateTime.now().millisecondsSinceEpoch}',
        referredName: _userName,
        rewarded: isUserIdentityVerified,
        createdAtMs: DateTime.now().millisecondsSinceEpoch,
      ),
    );
    if (isUserIdentityVerified) {
      _freeAdsBonus++;
    }
    notifyListeners();
    return const BackendActionResult(
      success: true,
      errorKey: 'Referral applied! Reward grants after verification.',
    );
  }

  void grantReferralRewardForVerifiedUser(String referredName) {
    final idx = _referralHistory.indexWhere(
      (r) => !r.rewarded && r.referredName == referredName,
    );
    if (idx >= 0) {
      final old = _referralHistory[idx];
      _referralHistory[idx] = ReferralRecord(
        id: old.id,
        referredName: old.referredName,
        rewarded: true,
        createdAtMs: old.createdAtMs,
      );
    } else {
      _referralHistory.insert(
        0,
        ReferralRecord(
          id: 'ref_${DateTime.now().millisecondsSinceEpoch}',
          referredName: referredName,
          rewarded: true,
          createdAtMs: DateTime.now().millisecondsSinceEpoch,
        ),
      );
    }
    _freeAdsBonus++;
    notifyListeners();
  }

  // -------------------------------------------------------------------------
  // Paid Post Promotion
  // -------------------------------------------------------------------------

  static const List<PromotionPackage> defaultPromotionPackages = [
    PromotionPackage(
      id: 'promo_7d',
      name: '7 Days Featured',
      pricePkr: 70,
      durationDays: 7,
    ),
    PromotionPackage(
      id: 'promo_15d',
      name: '15 Days Featured',
      pricePkr: 150,
      durationDays: 15,
    ),
    PromotionPackage(
      id: 'promo_30d',
      name: '30 Days Featured',
      pricePkr: 300,
      durationDays: 30,
    ),
  ];

  List<PromotionPackage> get promotionPackages => defaultPromotionPackages;

  final List<ListingPromotionRecord> _listingPromotions =
      <ListingPromotionRecord>[];

  List<ListingPromotionRecord> get listingPromotions =>
      List.unmodifiable(_listingPromotions);

  Future<BackendActionResult> submitListingPromotion({
    required String listingId,
    required String packageId,
    required String referenceCode,
    required String proofPath,
  }) async {
    if (!_isLoggedIn) {
      return const BackendActionResult(
        success: false,
        errorKey: 'Please sign in first.',
      );
    }
    final trimmedRef = referenceCode.trim();
    final trimmedProof = proofPath.trim();
    if (trimmedRef.length < 3 && trimmedProof.isEmpty) {
      return const BackendActionResult(
        success: false,
        errorKey: 'Please enter a Transaction ID or upload a payment screenshot.',
      );
    }
    if ((trimmedRef.isNotEmpty &&
            _listingPromotions.any((p) => p.referenceCode == trimmedRef)) ||
        (trimmedProof.isNotEmpty &&
            _listingPromotions.any((p) => p.proofPath == trimmedProof))) {
      return const BackendActionResult(
        success: false,
        errorKey: 'Duplicate transaction reference ID or receipt.',
      );
    }
    final pkg = promotionPackages.firstWhere(
      (p) => p.id == packageId,
      orElse: () => promotionPackages.first,
    );
    if (BackendConfig.isApiEnabled) {
      final resp = await _api.post('/api/v1/promotions/apply', body: {
        'listingId': listingId,
        'packageId': packageId,
        'referenceCode': trimmedRef,
        'proofUrl': proofPath,
      });
      if (!resp.ok) {
        return BackendActionResult(
          success: false,
          errorKey: resp.message ?? 'Could not submit promotion.',
        );
      }
    }
    final nowMs = DateTime.now().millisecondsSinceEpoch;
    _listingPromotions.insert(
      0,
      ListingPromotionRecord(
        id: 'promo_req_$nowMs',
        listingId: listingId,
        packageId: pkg.id,
        amountPkr: pkg.pricePkr,
        durationDays: pkg.durationDays,
        status: 'pending',
        referenceCode: trimmedRef,
        proofPath: proofPath,
        createdAtMs: nowMs,
      ),
    );
    notifyListeners();
    return const BackendActionResult(success: true);
  }

  void adminApproveListingPromotion(String promotionId) {
    final idx = _listingPromotions.indexWhere((p) => p.id == promotionId);
    if (idx < 0) return;
    final old = _listingPromotions[idx];
    final nowMs = DateTime.now().millisecondsSinceEpoch;
    final expiresMs = nowMs + old.durationDays * 24 * 60 * 60 * 1000;
    _listingPromotions[idx] = ListingPromotionRecord(
      id: old.id,
      listingId: old.listingId,
      packageId: old.packageId,
      amountPkr: old.amountPkr,
      durationDays: old.durationDays,
      status: 'active',
      referenceCode: old.referenceCode,
      proofPath: old.proofPath,
      startsAtMs: nowMs,
      expiresAtMs: expiresMs,
      createdAtMs: old.createdAtMs,
    );
    final lIdx = _listings.indexWhere((l) => l.id == old.listingId);
    if (lIdx >= 0) {
      final item = _listings[lIdx];
      _listings[lIdx] = ListingItem(
        id: item.id,
        title: item.title,
        pricePkr: item.pricePkr,
        category: item.category,
        subcategory: item.subcategory,
        province: item.province,
        district: item.district,
        area: item.area,
        timeAgo: item.timeAgo,
        postedLabel: item.postedLabel,
        description: item.description,
        sellerName: item.sellerName,
        sellerPhone: item.sellerPhone,
        sellerSince: item.sellerSince,
        images: item.images,
        videoUrl: item.videoUrl,
        announcementColor: item.announcementColor,
        ownerId: item.ownerId,
        keywords: item.keywords,
        createdAtMs: item.createdAtMs,
        isFeatured: true,
        isNegotiable: item.isNegotiable,
        status: item.status,
        visibility: item.visibility,
        shopId: item.shopId,
        condition: item.condition,
        brand: item.brand,
        whatsappPhone: item.whatsappPhone,
        sameAsContactWhatsapp: item.sameAsContactWhatsapp,
        latitude: item.latitude,
        longitude: item.longitude,
        listingLanguage: item.listingLanguage,
        titleUr: item.titleUr,
        descriptionUr: item.descriptionUr,
        videoDurationSeconds: item.videoDurationSeconds,
        viewsCount: item.viewsCount,
        chatOnly: item.chatOnly,
        hidePhone: item.hidePhone,
        attributes: item.attributes,
      );
    }
    notifyListeners();
  }

  // -------------------------------------------------------------------------
  // Email OTP Verification
  // -------------------------------------------------------------------------

  Future<BackendActionResult> requestEmailOtp({String? email}) async {
    if (!BackendConfig.isApiEnabled) {
      return const BackendActionResult(
        success: false,
        errorKey: 'Email OTP requires backend connection.',
      );
    }
    final resp = await _api.post('/api/v1/auth/otp/request', body: {
      if (email != null && email.trim().isNotEmpty) 'email': email.trim(),
    });
    return BackendActionResult(
      success: resp.ok,
      errorKey: resp.ok ? null : (resp.message ?? 'Could not send OTP.'),
    );
  }

  Future<BackendActionResult> verifyEmailOtp({
    required String code,
    String? email,
  }) async {
    if (!BackendConfig.isApiEnabled) {
      return const BackendActionResult(
        success: false,
        errorKey: 'Email OTP requires backend connection.',
      );
    }
    final resp = await _api.post('/api/v1/auth/otp/verify', body: {
      'code': code.trim(),
      if (email != null && email.trim().isNotEmpty) 'email': email.trim(),
    });
    return BackendActionResult(
      success: resp.ok,
      errorKey: resp.ok ? null : (resp.message ?? 'Invalid OTP code.'),
    );
  }
}

/// InheritedNotifier wrapper exposing [AppState] to the widget tree.
class AppScope extends InheritedNotifier<AppState> {
  const AppScope({
    super.key,
    required AppState state,
    required super.child,
  }) : super(notifier: state);

  static AppState of(BuildContext context) {
    final scope = context.dependOnInheritedWidgetOfExactType<AppScope>();
    assert(scope != null, 'AppScope not found in widget tree');
    return scope!.notifier!;
  }
}
