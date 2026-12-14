import 'dart:async';
import 'package:flutter/material.dart';

import '../config/owner_config.dart';
import '../data/dummy_catalog.dart';
import '../data/pakistan_locations.dart';
import '../models/banner_models.dart';
import '../models/marketplace_models.dart';
import '../models/shop_models.dart';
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
  final ContactService _contactService;
  final ShareService _shareService;
  final AuthService _authService;
  final OwnerConfig _ownerConfig;

  bool _initialized = false;
  bool _isLoggedIn = false;
  bool _sessionExpired = false;
  bool _hasSeenOnboarding = false;
  ThemeMode _themeMode = ThemeMode.light;
  bool _isUrdu = false;
  bool _notificationsEnabled = true;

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
  final Set<String> _savedIds = {'cg125'};
  final List<String> _recentlyViewedIds = ['a54', 'alto'];
  List<String> _searchHistory = [];
  Map<String, String> _blockedUsers = {};
  List<UserReport> _reports = [];
  bool _isSearching = false;
  bool _guestScrollPromptShown = false;
  String? _searchErrorKey;

  late List<ListingItem> _listings = _initialListings();
  late List<ChatThread> _chats = _initialChats();
  late List<AppNotification> _notifications = _initialNotifications();
  late List<ShopModel> _shops = _initialShops();
  List<PromotionalBanner> _banners = [];

  bool get isInitialized => _initialized;
  bool get isLoggedIn => _isLoggedIn;
  bool get sessionExpired => _sessionExpired;
  bool get hasSeenOnboarding => _hasSeenOnboarding;
  ThemeMode get themeMode => _themeMode;
  bool get isUrdu => _isUrdu;

  String get userId => _userId;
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

  int get freePostsRemaining => (5 - _freePostsUsed).clamp(0, 5);
  int get freePostsUsed => _freePostsUsed;

  List<String> get searchHistory => List.unmodifiable(_searchHistory);
  Map<String, String> get blockedUsers => Map.unmodifiable(_blockedUsers);
  List<UserReport> get reports => List.unmodifiable(_reports);
  bool get isSearching => _isSearching;
  bool get guestScrollPromptShown => _guestScrollPromptShown;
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

  List<ChatThread> get chats => List.unmodifiable(
        _chats.where((c) => !_blockedUsers.containsKey(c.effectivePeerId)),
      );
  List<AppNotification> get notifications => List.unmodifiable(_notifications);

  List<ShopModel> get publicShops => List.unmodifiable(
        _shops.where(
          (s) =>
              s.approvalStatus == ShopApprovalStatus.approved &&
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
    _userPhotoPath = await _backend.loadUserPhotoPath();

    final customListings = await _backend.loadCustomListings();
    if (customListings.isNotEmpty) {
      final existingIds = _listings.map((e) => e.id).toSet();
      final merged = [
        ...customListings,
        ..._listings.where((e) => !existingIds.contains(e.id) &&
            !customListings.any((c) => c.id == e.id)),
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

    _banners = await _backend.loadBanners();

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
        } else {
          _isLoggedIn = false;
          _sessionExpired = true;
          await _backend.clearSession();
        }
      }
    }

    _initialized = true;
    notifyListeners();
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
    await _backend.createSession(
      userId: _userId,
      userName: _userName,
      userPhone: _userPhone,
      userEmail: _userEmail,
    );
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

  Future<void> signIn({String? name, String? phone, String? email}) async {
    _isLoggedIn = true;
    _sessionExpired = false;
    _hasSeenOnboarding = true;
    if (name != null && name.trim().isNotEmpty) _userName = name.trim();
    if (phone != null && phone.trim().isNotEmpty) _userPhone = phone.trim();
    if (email != null && email.trim().isNotEmpty) _userEmail = email.trim();
    _userId = _userName.trim().toLowerCase().replaceAll(RegExp(r'\s+'), '_');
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
    }
    notifyListeners();
  }

  void toggleSaved(String id) {
    if (_savedIds.contains(id)) {
      _savedIds.remove(id);
    } else {
      _savedIds.add(id);
    }
    notifyListeners();
  }

  void recordView(String id) {
    _recentlyViewedIds.remove(id);
    _recentlyViewedIds.insert(0, id);
    if (_recentlyViewedIds.length > 10) {
      _recentlyViewedIds.removeLast();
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
      if (category != 'All' && item.category != category) return false;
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
          item.area != area) {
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
    int? videoDurationSeconds,
    int? announcementColor,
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
        (!isAnnouncement && pricePkr <= 0) ||
        description.trim().isEmpty ||
        phone.trim().isEmpty) {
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

    // Auto-approve posts immediately so they appear on Home & Explore for all accounts during testing.
    const status = PostStatus.active;
    _freePostsUsed++;
    final nowMs = DateTime.now().millisecondsSinceEpoch;
    final item = ListingItem(
      id: 'post_$nowMs',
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
      announcementColor: announcementColor,
      ownerId: _userId,
      createdAtMs: nowMs,
      isNegotiable: isNegotiable,
      status: status,
    );
    _listings = [item, ..._listings];
    _persistCustomListings();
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

  // ---------------------------------------------------------------------------
  // Admin-managed Promotional Banners (no hardcoded Flutter banners)
  // ---------------------------------------------------------------------------

  List<PromotionalBanner> get activeBanners {
    final list = _banners.where((b) => b.isCurrentlyActive).toList()
      ..sort((a, b) => a.sortOrder.compareTo(b.sortOrder));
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
    int? videoDurationSeconds,
    bool clearVideo = false,
    int? announcementColor,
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
                  clearVideo: clearVideo,
                  announcementColor: announcementColor ?? e.announcementColor,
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
          images: ['assets/images/products/electronics_laptop.svg'],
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
          images: ['assets/images/products/clothing_kurta.svg'],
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
          images: ['assets/images/products/furniture_sofa.svg'],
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
          shop.category.toLowerCase() != category.toLowerCase()) {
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

  List<({ShopModel shop, ListingItem product})> searchShopProducts({
    String query = '',
    String category = 'All',
  }) {
    final q = query.trim().toLowerCase();
    if (q.isEmpty) return const [];

    final results = <({ShopModel shop, ListingItem product})>[];
    final seenIds = <String>{};
    for (final shop in publicShops) {
      if (category != 'All' &&
          shop.category.toLowerCase() != category.toLowerCase()) {
        continue;
      }
      for (final product in shopProducts(shop.id)) {
        final matches = product.title.toLowerCase().contains(q) ||
            product.category.toLowerCase().contains(q) ||
            product.description.toLowerCase().contains(q);
        if (matches && seenIds.add(product.id)) {
          results.add((shop: shop, product: product));
        }
      }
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

    final shop = ShopModel(
      id: 'shop_${DateTime.now().millisecondsSinceEpoch}',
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
      approvalStatus: ShopApprovalStatus.pending,
      isVerified: false,
      createdAtMs: DateTime.now().millisecondsSinceEpoch,
    );
    _shops = [shop, ..._shops];
    unawaited(_backend.saveShops(_shops));
    notifyListeners();
    return const BackendActionResult(success: true);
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
    required String condition,
    required String description,
    required String city,
    required String location,
    String? brand,
    List<String>? images,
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
    );

    _listings = [product, ..._listings];
    _shops[shopIndex] = shop.copyWith(
      linkedListingIds: [product.id, ...shop.linkedListingIds],
    );
    _persistCustomListings();
    unawaited(_backend.saveShops(_shops));
    notifyListeners();
    return const BackendActionResult(success: true);
  }

  BackendActionResult updateShopProduct({
    required String shopId,
    required String productId,
    required String title,
    required int pricePkr,
    required String category,
    required String condition,
    required String description,
    required String city,
    required String location,
    String? brand,
    List<String>? images,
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
      condition: condition.trim().isEmpty ? existing.condition : condition.trim(),
      description: description.trim(),
      district: city.trim(),
      area: location.trim(),
      brand: brand?.trim().isEmpty == true ? null : brand?.trim(),
      images: images != null && images.isNotEmpty ? images : existing.images,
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
    _shops[index] = _shops[index].copyWith(
      approvalStatus: status,
      isVerified: status == ShopApprovalStatus.approved ? verified : false,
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
    return const [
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
        coverImage: 'assets/images/products/electronics_laptop.svg',
        linkedListingIds: ['a54', 'laptop_hp'],
        approvalStatus: ShopApprovalStatus.approved,
        isVerified: true,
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
        coverImage: 'assets/images/products/clothing_kurta.svg',
        linkedListingIds: ['shoes_nike', 'kurta_cotton'],
        approvalStatus: ShopApprovalStatus.approved,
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
        logoImage: 'assets/images/products/furniture_sofa.svg',
        coverImage: 'assets/images/products/property_house.jpg',
        linkedListingIds: ['sofa_5seater'],
        approvalStatus: ShopApprovalStatus.approved,
        isVerified: true,
        createdAtMs: 1700000020000,
      ),
    ];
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
